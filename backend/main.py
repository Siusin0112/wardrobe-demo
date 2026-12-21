import hashlib
import os
import secrets
import time
from datetime import date
from decimal import Decimal

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, SecretStr
from sqlalchemy import delete, insert, or_, select, update
from sqlalchemy.exc import IntegrityError

from db import engine, items, sessions, users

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


@app.middleware("http")
async def check_origin(request: Request, call_next):
    if request.method not in ("GET", "HEAD", "OPTIONS"):
        origin = request.headers.get("origin")
        if (
            origin and origin != str(request.base_url).rstrip("/")
        ) or request.headers.get("sec-fetch-site") == "cross-site":
            return JSONResponse({"detail": "Forbidden origin"}, 403)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


class Credentials(BaseModel):
    username: str = Field(pattern=r"^[a-zA-Z0-9_-]{3,40}$")
    password: SecretStr = Field(min_length=8, max_length=128)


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
    return digest(request.cookies.get(COOKIE, ""))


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


@app.post("/api/auth/login")
def login(body: Credentials, request: Request, response: Response):
    with engine.connect() as db:
        user = db.execute(
            select(users).where(users.c.username == body.username.lower())
        ).first()
    try:
        if not user or not hasher.verify(
            user.password_hash, body.password.get_secret_value()
        ):
            raise HTTPException(401, "Invalid credentials")
    except VerifyMismatchError:
        raise HTTPException(401, "Invalid credentials") from None
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    with engine.begin() as db:
        db.execute(
            delete(sessions).where(
                or_(sessions.c.expires <= now, sessions.c.digest == session_id(request))
            )
        )
        db.execute(
            insert(sessions).values(
                digest=digest(token), user_id=user.id, expires=now + TTL
            )
        )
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
