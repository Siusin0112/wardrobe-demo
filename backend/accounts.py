"""Self-service account management. Sensitive operations require reauthentication."""

import json
import os
import secrets
import shutil
import smtplib
import ssl
import time
import zipfile
from email.message import EmailMessage
from tempfile import TemporaryFile

from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, HTTPException, Request, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, SecretStr
from sqlalchemy import delete, insert, select, update
from sqlalchemy.exc import IntegrityError

import media
from db import challenges, items, metadata, photos, profiles, sessions, users
from sync_store import lock


class Proof(BaseModel):
    password: SecretStr = Field(min_length=1, max_length=128)


class Password(Proof):
    new_password: SecretStr = Field(min_length=8, max_length=128)


class Profile(BaseModel):
    nickname: str = Field(max_length=40)
    avatar: str | None = Field(None, pattern=r"^[a-f0-9]{64}$")


class Address(Proof):
    email: str = Field(
        max_length=254, pattern=r"^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$"
    )


class Code(BaseModel):
    code: SecretStr = Field(min_length=6, max_length=100)


class Username(BaseModel):
    username: str = Field(pattern=r"^[a-zA-Z0-9_-]{3,40}$")


class Reset(Username, Code):
    new_password: SecretStr = Field(min_length=8, max_length=128)


class Removal(Proof, Username):
    pass


def mail_enabled():
    return bool(os.getenv("SMTP_HOST") and os.getenv("SMTP_FROM"))


def deliver(email, code):
    msg = EmailMessage()
    msg["From"] = os.environ["SMTP_FROM"]
    msg["To"] = email
    msg["Subject"] = "衣橱账号验证码"
    msg.set_content(f"验证码 {code}，10 分钟内有效。请勿转发。如非本人操作，请忽略。")
    with smtplib.SMTP_SSL(
        os.environ["SMTP_HOST"],
        int(os.getenv("SMTP_PORT", "465")),
        context=ssl.create_default_context(),
        timeout=10,
    ) as client:
        if os.getenv("SMTP_USER"):
            client.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
        client.send_message(msg)


def install(api):
    app = api.app
    current = Depends(api.current)

    def profile(db, uid):
        return db.execute(select(profiles).where(profiles.c.user_id == uid)).first()

    def write(db, uid, **data):
        if profile(db, uid):
            db.execute(update(profiles).where(profiles.c.user_id == uid).values(**data))
        else:
            db.execute(insert(profiles).values(user_id=uid, **data))

    def verify(db, user, body):
        uid = user["id"]
        lock(db, uid)
        value = db.scalar(select(users.c.password_hash).where(users.c.id == uid))
        try:
            api.hasher.verify(value, body.password.get_secret_value())
        except VerifyMismatchError:
            raise HTTPException(403, "Check password") from None
        return uid

    def revoke(db, uid):
        db.execute(delete(sessions).where(sessions.c.user_id == uid))
        db.execute(delete(challenges).where(challenges.c.user_id == uid))
        db.execute(
            update(profiles).where(profiles.c.user_id == uid).values(recovery=None)
        )

    def replace_password(db, uid, body):
        db.execute(
            update(users)
            .where(users.c.id == uid)
            .values(password_hash=api.hasher.hash(body.new_password.get_secret_value()))
        )
        revoke(db, uid)

    @app.get("/api/auth/account")
    def account(request: Request, user=current):
        uid = user["id"]
        with api.engine.connect() as db:
            p = profile(db, uid)
            active = db.execute(
                select(sessions)
                .where(sessions.c.user_id == uid, sessions.c.expires > int(time.time()))
                .order_by(sessions.c.expires.desc())
            )
            return dict(
                nickname=p and p.nickname,
                avatar=p and p.avatar,
                email=p and p.email,
                recovery=bool(p and p.recovery),
                mail=mail_enabled(),
                devices=[
                    dict(
                        id=api.digest(s.digest),
                        device=s.device,
                        created=s.created,
                        expires=s.expires,
                        current=s.digest == api.session_id(request),
                    )
                    for s in active
                ],
            )

    @app.post("/api/auth/profile", status_code=204)
    def edit(body: Profile, user=current):
        uid = user["id"]
        with api.engine.begin() as db:
            lock(db, uid)
            if body.avatar and not db.scalar(
                select(photos.c.key).where(
                    photos.c.user_id == uid, photos.c.key == body.avatar
                )
            ):
                raise HTTPException(422, "Unknown avatar")
            write(db, uid, nickname=body.nickname.strip(), avatar=body.avatar)

    @app.post("/api/auth/devices/{device}", status_code=204)
    def disconnect(device: str, request: Request, user=current):
        with api.engine.begin() as db:
            uid = user["id"]
            lock(db, uid)
            for key in db.scalars(
                select(sessions.c.digest).where(sessions.c.user_id == uid)
            ).all():
                if key != api.session_id(request) and device in (
                    "others",
                    api.digest(key),
                ):
                    db.execute(delete(sessions).where(sessions.c.digest == key))

    @app.post("/api/auth/password", status_code=204)
    def password(body: Password, response: Response, user=current):
        with api.engine.begin() as db:
            uid = verify(db, user, body)
            replace_password(db, uid, body)
        response.delete_cookie(api.COOKIE)

    @app.post("/api/auth/recovery")
    def recovery(body: Proof, user=current):
        code = secrets.token_urlsafe(24)
        with api.engine.begin() as db:
            uid = verify(db, user, body)
            write(db, uid, recovery=api.digest(code))
        return {"code": code}

    def issue(db, uid, email, purpose):
        now = int(time.time())
        match = (challenges.c.user_id == uid) & (challenges.c.purpose == purpose)
        if (db.scalar(select(challenges.c.expires).where(match)) or 0) > now + 540:
            return
        db.execute(delete(challenges).where(match))
        code = str(secrets.randbelow(100000000)).zfill(8)
        db.execute(
            insert(challenges).values(
                user_id=uid,
                purpose=purpose,
                email=email,
                digest=api.digest(code),
                expires=now + 600,
                attempts=0,
            )
        )
        try:
            deliver(email, code)
        except (OSError, smtplib.SMTPException):
            raise HTTPException(503, "Email unavailable") from None

    def consume(db, uid, purpose, code):
        match = (challenges.c.user_id == uid) & (challenges.c.purpose == purpose)
        row = db.execute(select(challenges).where(match)).first()
        if not row or row.expires <= time.time() or row.attempts >= 5:
            return None
        if not secrets.compare_digest(row.digest, api.digest(code)):
            db.execute(
                update(challenges).where(match).values(attempts=row.attempts + 1)
            )
            return None
        db.execute(delete(challenges).where(match))
        return row.email

    @app.post("/api/auth/email", status_code=204)
    def bind(body: Address, user=current):
        if not mail_enabled():
            raise HTTPException(503, "Email unavailable")
        with api.engine.begin() as db:
            uid = verify(db, user, body)
            issue(db, uid, body.email.lower(), "bind")

    @app.post("/api/auth/verify", status_code=204)
    def confirm(body: Code, user=current):
        uid = user["id"]
        try:
            with api.engine.begin() as db:
                lock(db, uid)
                email = consume(db, uid, "bind", body.code.get_secret_value())
                if email:
                    write(db, uid, email=email)
                    db.execute(delete(challenges).where(challenges.c.user_id == uid))
        except IntegrityError:
            raise HTTPException(409, "Address unavailable") from None
        if not email:
            raise HTTPException(400, "Invalid code")

    @app.post("/api/auth/forgot", status_code=204)
    def forgot(body: Username):
        if not mail_enabled():
            raise HTTPException(503, "Email unavailable")
        with api.engine.begin() as db:
            uid = db.scalar(
                select(users.c.id)
                .where(users.c.username == body.username.lower())
                .with_for_update()
            )
            p = uid and profile(db, uid)
            if p and p.email:
                issue(db, uid, p.email, "reset")

    @app.post("/api/auth/reset", status_code=204)
    def reset(body: Reset):
        code = body.code.get_secret_value()
        with api.engine.begin() as db:
            uid = db.scalar(
                select(users.c.id)
                .where(users.c.username == body.username.lower())
                .with_for_update()
            )
            p = uid and profile(db, uid)
            if p and (
                (p.recovery and secrets.compare_digest(p.recovery, api.digest(code)))
                or (p.email and consume(db, uid, "reset", code) == p.email)
            ):
                replace_password(db, uid, body)
                return
        raise HTTPException(400, "Invalid code")

    @app.post("/api/auth/export")
    def export(body: Proof, user=current):
        from fastapi.encoders import jsonable_encoder

        file = TemporaryFile()
        try:
            with api.engine.begin() as db, zipfile.ZipFile(file, "w") as archive:
                uid = verify(db, user, body)
                p = profile(db, uid)
                from business import read
                from db import garments

                data = dict(
                    username=user["username"],
                    nickname=p and p.nickname,
                    email=p and p.email,
                    avatar=p and p.avatar,
                    garments={
                        r.key: r.payload
                        for r in db.execute(
                            select(garments).where(garments.c.user_id == uid)
                        )
                    },
                    sections=read(db, uid, 0)[0],
                    items=[
                        dict(r)
                        for r in db.execute(
                            select(items).where(items.c.user_id == uid)
                        ).mappings()
                    ],
                )
                archive.writestr(
                    "wardrobe.json",
                    json.dumps(jsonable_encoder(data), ensure_ascii=False),
                )
                for r in db.execute(select(photos).where(photos.c.user_id == uid)):
                    archive.write(
                        media.folder(uid) / r.key,
                        "images/"
                        + r.key
                        + (".svg" if r.mime == "image/svg+xml" else ".webp"),
                    )
            file.seek(0)
        except Exception:
            file.close()
            raise

        def chunks():
            with file:
                while data := file.read(65536):
                    yield data

        return StreamingResponse(
            chunks(),
            media_type="application/zip",
            headers={"Content-Disposition": "attachment; filename=wardrobe.zip"},
        )

    @app.post("/api/auth/delete", status_code=204)
    def remove(body: Removal, response: Response, user=current):
        if body.username != user["username"]:
            raise HTTPException(400, "Incorrect username")
        with api.engine.begin() as db:
            uid = verify(db, user, body)
            for table in reversed(metadata.sorted_tables):
                if "user_id" in table.c:
                    db.execute(delete(table).where(table.c.user_id == uid))
            db.execute(delete(users).where(users.c.id == uid))
        root = media.folder(uid)
        if root.exists():
            shutil.rmtree(root)
        response.delete_cookie(api.COOKIE)
