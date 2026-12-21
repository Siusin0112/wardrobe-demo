"""Private, immutable files. Never serve the upload directory as a static root."""

import base64
import hashlib
import io
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import BoundedSemaphore
from urllib.parse import unquote_to_bytes

from fastapi import HTTPException
from PIL import Image, ImageOps
from sqlalchemy import func, insert, select

from db import photos

prefix = "/api/wardrobe/images/"
slots = BoundedSemaphore(2)


def folder(uid):
    return Path(os.getenv("MEDIA_DIR", "private-images")) / str(uid)


def encode(raw):
    with slots:
        try:
            with Image.open(io.BytesIO(raw), formats=["JPEG", "PNG", "WEBP"]) as source:
                if source.width * source.height > 16000000:
                    raise HTTPException(413, "Image too large")
                image = ImageOps.exif_transpose(source).convert("RGB")
                image.info.clear()
                result = []
                for side, quality in [(1920, 85), (320, 75)]:
                    image.thumbnail((side, side))
                    out = io.BytesIO()
                    image.save(out, "WEBP", quality=quality)
                    result.append(out.getvalue())
                return result
        except (Image.DecompressionBombError, OSError, ValueError, SyntaxError):
            raise HTTPException(422, "Invalid photo") from None


def store(db, uid, raw, svg=False):
    if len(raw) > 6 * 1024**2:
        raise HTTPException(413, "Image too large")
    key = hashlib.sha256(raw).hexdigest()
    url = prefix + key
    if db.scalar(
        select(photos.c.size).where(photos.c.user_id == uid, photos.c.key == key)
    ):
        return url
    full, thumb = (raw, raw) if svg else encode(raw)
    size = len(full) + len(thumb)
    used = (
        db.scalar(select(func.sum(photos.c.size)).where(photos.c.user_id == uid)) or 0
    )
    if used + size > 200 * 1024**2:
        raise HTTPException(413, "Photo quota exceeded")
    root = folder(uid)
    root.mkdir(parents=True, exist_ok=True)
    for suffix, data in (("", full), (".thumb", thumb)):
        with NamedTemporaryFile(dir=root, delete=False) as f:
            f.write(data)
        os.replace(f.name, root / (key + suffix))
    db.execute(
        insert(photos).values(
            user_id=uid,
            key=key,
            size=size,
            mime="image/svg+xml" if svg else "image/webp",
        )
    )
    return url


def migrate_images(db, uid, value):
    if isinstance(value, list):
        return [migrate_images(db, uid, v) for v in value]
    if isinstance(value, dict):
        return {k: migrate_images(db, uid, v) for k, v in value.items()}
    if isinstance(value, str) and value.startswith("data:image/") and "," in value:
        meta, data = value.split(",", 1)
        if meta.endswith(";base64"):
            return store(db, uid, base64.b64decode(data, validate=True))
        if meta.startswith("data:image/svg+xml"):
            return store(db, uid, unquote_to_bytes(data), svg=True)
    return value
