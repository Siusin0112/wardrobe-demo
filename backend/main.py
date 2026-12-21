import hashlib
import os
import re
import secrets
import sys
import time
from collections import deque
from datetime import date
from decimal import Decimal
from threading import Lock

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from pydantic import BaseModel, ConfigDict, Field, SecretStr
from sqlalchemy import delete, insert, or_, select, update
from sqlalchemy.exc import IntegrityError
from starlette.concurrency import run_in_threadpool

import accounts
import business
import media
from db import engine, garments, items, photos, receipts, sessions, sync_heads, users
from sync_store import FIELDS, lock, save_row, version

RESERVED = {"wardrobe_" + f + "_v1" for f in FIELDS + ["del", "new"]}

app = FastAPI(title="Wardrobe API")
hasher = PasswordHasher()
TTL = 7 * 86400
COOKIE = "wardrobe_session"


@app.exception_handler(RequestValidationError)
async def invalid(request, exc):
    # Never echo submitted passwords.
    return JSONResponse(
        {"detail": [{"loc": e["loc"], "msg": e["msg"]} for e in exc.errors()]}, 422
    )


auth_requests = deque()
failures = deque(maxlen=4096)
attempt_lock = Lock()
dummy_hash = hasher.hash(secrets.token_urlsafe(32))


def check_limit(name, now):
    with attempt_lock:
        while failures and failures[0][0] < now - 300:
            failures.popleft()
        if sum(user == name for _, user in failures) >= 8:
            raise HTTPException(429, "Try later", headers={"Retry-After": "300"})


@app.middleware("http")
async def check_origin(request: Request, call_next):
    if request.method not in ("GET", "HEAD", "OPTIONS"):
        origin = request.headers.get("origin")
        if (
            origin
            and origin != os.getenv("PUBLIC_ORIGIN", str(request.base_url).rstrip("/"))
        ) or request.headers.get("sec-fetch-site") == "cross-site":
            return JSONResponse({"detail": "Forbidden origin"}, 403)
    if (
        request.url.path.startswith("/api/auth/")
        and request.url.path != "/api/auth/logout"
        and request.method == "POST"
    ):
        now = time.monotonic()
        while auth_requests and auth_requests[0][0] < now - 60:
            auth_requests.popleft()
        host = request.client.host if request.client else "unknown"
        if (
            len(auth_requests) >= 600
            or sum(client == host for _, client in auth_requests) >= 60
        ):
            return JSONResponse({"detail": "Try later"}, 429)
        auth_requests.append((now, host))
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


class Credentials(BaseModel):
    username: str = Field(pattern=r"^[a-zA-Z0-9_-]{3,40}$")
    password: SecretStr = Field(min_length=8, max_length=128)


class LoginCredentials(Credentials):
    password: SecretStr = Field(min_length=1, max_length=128)


class Item(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=100)
    category: str = Field(min_length=1, max_length=60)
    brand: str | None = Field(None, max_length=100)
    color: str | None = Field(None, max_length=60)
    price: Decimal | None = Field(None, ge=0, max_digits=12, decimal_places=2)
    purchase_date: date | None = None


class Patch(Item):
    name: str | None = Field(None, min_length=1, max_length=100)
    category: str | None = Field(None, min_length=1, max_length=60)


class SavedItem(Item):
    id: int


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def session_id(request: Request):
    bearer = request.headers.get("authorization", "")
    return digest(
        bearer[7:] if bearer.startswith("Bearer ") else request.cookies.get(COOKIE, "")
    )


@app.get("/api/health")
def health():
    with engine.connect() as db:
        db.execute(select(users.c.id).limit(1))
    return {"status": "ok"}


@app.post("/api/auth/register", status_code=201)
def register(body: Credentials):
    name = body.username.lower()
    password_hash = hasher.hash(body.password.get_secret_value())
    try:
        with engine.begin() as db:
            db.execute(insert(users).values(username=name, password_hash=password_hash))
    except IntegrityError:
        raise HTTPException(409, "Username taken") from None
    return {"username": name}


@app.post("/api/auth/mobile")
@app.post("/api/auth/login")
def login(body: LoginCredentials, request: Request, response: Response):
    name = body.username.lower()
    check_limit(name, time.monotonic())
    with engine.connect() as db:
        user = db.execute(
            select(users).where(users.c.username == body.username.lower())
        ).first()
    try:
        if (
            not hasher.verify(
                user.password_hash if user else dummy_hash,
                body.password.get_secret_value(),
            )
            or not user
        ):
            raise HTTPException(401, "Invalid credentials")
    except VerifyMismatchError:
        with attempt_lock:
            failures.append((time.monotonic(), name))
        raise HTTPException(401, "Invalid credentials") from None
    with attempt_lock:
        retained = [attempt for attempt in failures if attempt[1] != name]
        failures.clear()
        failures.extend(retained)
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    with engine.begin() as db:
        if (
            db.scalar(
                select(users.c.password_hash)
                .where(users.c.id == user.id)
                .with_for_update()
            )
            != user.password_hash
        ):
            raise HTTPException(401, "Credentials changed")
        db.execute(
            delete(sessions).where(
                or_(sessions.c.expires <= now, sessions.c.digest == session_id(request))
            )
        )
        db.execute(
            insert(sessions).values(
                digest=digest(token),
                user_id=user.id,
                expires=now + TTL,
                created=now,
                device=request.headers.get("user-agent", "")[:140],
            )
        )
    if request.url.path == "/api/auth/mobile":
        return {
            "id": user.id,
            "username": user.username,
            "access_token": token,
            "expires": now + TTL,
        }
    response.set_cookie(
        COOKIE,
        token,
        max_age=TTL,
        httponly=True,
        samesite="strict",
        secure=os.getenv("COOKIE_SECURE", "false").lower() == "true",
    )
    return {"id": user.id, "username": user.username}


@app.post("/api/auth/logout", status_code=204)
def logout(request: Request, response: Response):
    with engine.begin() as db:
        db.execute(delete(sessions).where(sessions.c.digest == session_id(request)))
    response.delete_cookie(COOKIE)


@app.get("/api/users/me")
def current(request: Request):
    with engine.connect() as db:
        user = (
            db.execute(
                select(users.c.id, users.c.username)
                .join(sessions)
                .where(
                    sessions.c.digest == session_id(request),
                    sessions.c.expires > int(time.time()),
                )
            )
            .mappings()
            .first()
        )
    if not user:
        raise HTTPException(401, "Login required")
    return dict(user)


@app.get("/api/items", response_model=list[SavedItem])
def listing(
    user=Depends(current),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
):
    with engine.connect() as db:
        return db.execute(
            select(items)
            .where(items.c.user_id == user["id"])
            .order_by(items.c.id.desc())
            .limit(limit)
            .offset(offset)
        ).all()


@app.post("/api/items", response_model=SavedItem, status_code=201)
def create(body: Item, user=Depends(current)):
    with engine.begin() as db:
        return db.execute(
            insert(items)
            .values(user_id=user["id"], **body.model_dump())
            .returning(items)
        ).one()


def owned(statement, item_id, user):
    with engine.begin() as db:
        row = db.execute(
            statement.where(items.c.id == item_id, items.c.user_id == user["id"])
        ).first()
        if not row:
            raise HTTPException(404, "Item not found")
        return row


@app.get("/api/items/{item_id}", response_model=SavedItem)
def get_item(item_id: int, user=Depends(current)):
    return owned(select(items), item_id, user)


@app.patch("/api/items/{item_id}", response_model=SavedItem)
def edit(item_id: int, body: Patch, user=Depends(current)):
    changes = body.model_dump(exclude_unset=True)
    if not changes or any(changes.get(key, "") is None for key in ("name", "category")):
        raise HTTPException(422, "Invalid fields")
    return owned(update(items).values(**changes).returning(items), item_id, user)


@app.delete("/api/items/{item_id}", status_code=204)
def remove(item_id: int, user=Depends(current)):
    owned(delete(items).returning(items.c.id), item_id, user)


class Delta(BaseModel):
    mutation: str | None = Field(None, pattern=r"^[a-zA-Z0-9_-]{16,64}$")
    uid: int
    revision: int = Field(ge=0)
    garments: dict[str, dict] = Field(default_factory=dict, max_length=500)
    records: dict[str, dict[str, dict | None]] = Field(
        default_factory=dict, max_length=5
    )
    sections: dict[str, object] = Field(default_factory=dict, max_length=80)


@app.get("/api/wardrobe")
def old_version(user=Depends(current)):
    raise HTTPException(409, "Refresh page to upgrade")


@app.put("/api/wardrobe")
def old_write(user=Depends(current)):
    raise HTTPException(409, "Refresh page to upgrade")


@app.get("/api/wardrobe/sync")
def download(
    user=Depends(current),
    since: int = Query(0, ge=0),
    uid: int | None = None,
    version_only: bool = False,
    protocol: int = Query(1, ge=1, le=2),
):
    owner = user["id"]
    with engine.connect() as db:
        if not version_only:
            lock(db, owner)
        rev = version(db, owner)
        result = dict(uid=owner, username=user["username"], revision=rev)
        if version_only:
            return result
        reset = uid != owner or since > rev or not since
        result["reset"] = reset
        result["sections"], changes = business.read(
            db, owner, 0 if reset else since, protocol == 2
        )
        if protocol == 2:
            result["records"] = changes
        rows = db.execute(
            select(garments.c.key, garments.c.payload)
            .where(
                garments.c.user_id == owner,
                garments.c.revision > (0 if reset else since),
                garments.c.revision <= rev,
            )
            .order_by(garments.c.revision, garments.c.key)
        )
        result["garments"] = {r.key: r.payload for r in rows}
        return result


@app.patch("/api/wardrobe/sync")
def upload(body: Delta, user=Depends(current)):
    uid = user["id"]
    if body.uid != uid:
        raise HTTPException(409, "Account changed")
    if not body.garments and not body.sections and not body.records:
        raise HTTPException(422, "Empty change")
    data = body.model_dump_json()
    if len(data.encode()) > 4_000_000:
        raise HTTPException(413, "Change too large")
    if "data:image/" in data:
        raise HTTPException(422, "Upload photos separately")
    with engine.begin() as db:
        lock(db, uid)
        prev = version(db, uid)
        if body.mutation:
            receipt = db.execute(
                select(receipts).where(
                    receipts.c.user_id == uid, receipts.c.key == body.mutation
                )
            ).first()
            if receipt:
                if receipt.fingerprint != digest(data):
                    raise HTTPException(409, "Mutation reused")
                return {
                    "revision": receipt.revision,
                    "behind": prev != receipt.revision
                    or body.revision + 1 != receipt.revision,
                }
        # A URL is never proof of ownership, including for thumbnails.
        refs = set(re.findall(r"/api/wardrobe/images/([a-f0-9]{64})", data))
        if refs:
            owned_keys = set(
                db.scalars(
                    select(photos.c.key).where(
                        photos.c.user_id == uid, photos.c.key.in_(refs)
                    )
                )
            )
            if owned_keys != refs:
                raise HTTPException(422, "Photo unavailable")
        if body.revision > prev:
            raise HTTPException(409, "Stale client")
        for key, record in body.garments.items():
            it = record.get("item")
            if (
                not re.fullmatch(r"[a-zA-Z0-9_-]{1,128}", key)
                or key in ("__proto__", "constructor", "prototype")
                or not isinstance(it, dict)
                or it.get("i") != key
                or not isinstance(it.get("n"), str)
                or not it["n"].strip()
                or any(
                    not isinstance(record.get(k, {}), dict) for k in ("cat", "annot")
                )
                or any(
                    not isinstance(v, str)
                    for v in (
                        it.get("k", ""),
                        record.get("annot", {}).get("n", ""),
                        record.get("annot", {}).get("k", ""),
                        record.get("cat", {}).get("k", ""),
                    )
                )
            ):
                raise HTTPException(422, "Invalid garment")
            save_row(db, uid, garments, key, record, prev + 1, body.revision)
        for key, value in body.sections.items():
            if not re.fullmatch(r"wardrobe_[a-z0-9_]{1,110}", key) or key in RESERVED:
                raise HTTPException(422, "Invalid section")
            business.apply(db, uid, key, value, prev + 1, body.revision, True)
        for name, changes in body.records.items():
            if name not in business.MODULES or name in body.sections:
                raise HTTPException(422, "Invalid module")
            business.apply(db, uid, name, changes, prev + 1, body.revision)
        if body.mutation:
            db.execute(
                insert(receipts).values(
                    user_id=uid,
                    key=body.mutation,
                    revision=prev + 1,
                    fingerprint=digest(data),
                )
            )
            db.execute(
                delete(receipts).where(
                    receipts.c.user_id == uid, receipts.c.revision <= prev - 255
                )
            )
        if prev:
            db.execute(
                update(sync_heads)
                .where(sync_heads.c.user_id == uid)
                .values(revision=prev + 1)
            )
        else:
            db.execute(insert(sync_heads).values(user_id=uid, revision=1))
    return {"revision": prev + 1, "behind": prev != body.revision}


@app.post("/api/wardrobe/images", status_code=201)
async def upload_photo(uid: int, request: Request, user=Depends(current)):
    if uid != user["id"]:
        raise HTTPException(409, "Account changed")
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > 6 * 1024**2:
            raise HTTPException(413, "Image too large")
        raw.extend(chunk)

    def persist():
        with engine.begin() as db:
            lock(db, uid)
            return {"url": media.store(db, uid, bytes(raw))}

    return await run_in_threadpool(persist)


@app.get("/api/wardrobe/images/{key}")
def photo(key: str, thumb: bool = False, user=Depends(current)):
    uid = user["id"]
    with engine.connect() as db:
        mime = db.scalar(
            select(photos.c.mime).where(photos.c.user_id == uid, photos.c.key == key)
        )
    if not mime or not re.fullmatch("[0-9a-f]{64}", key):
        raise HTTPException(404, "Photo not found")
    path = media.folder(uid) / (key + (".thumb" if thumb else ""))
    if not path.is_file():
        raise HTTPException(404, "Photo not found")
    return FileResponse(
        path,
        media_type=mime,
        headers={
            "Content-Security-Policy": "default-src 'none'; sandbox",
            "X-Content-Type-Options": "nosniff",
        },
    )


@app.get("/", include_in_schema=False)
def home():

    return FileResponse("cloud.html")


accounts.install(sys.modules[__name__])
