"""Verify the cutover against read-only legacy snapshots before accepting writes.
Run via docker exec -i … python - < deploy/verify_migration.py.
"""

import json
import hashlib
import base64
from urllib.parse import unquote_to_bytes
from sqlalchemy import select, func
from db import engine, wardrobes, users, sections, garments, photos
from sync_store import FIELDS
from media import folder, prefix


def equivalent(value):
    if isinstance(value, list):
        return [equivalent(x) for x in value]
    if isinstance(value, dict):
        return {k: equivalent(v) for k, v in value.items()}
    if isinstance(value, str) and value.startswith("data:image/"):
        meta, data = value.split(",", 1)
        raw = (
            base64.b64decode(data)
            if meta.endswith(";base64")
            else unquote_to_bytes(data)
        )
        return prefix + hashlib.sha256(raw).hexdigest()
    return value


with engine.connect() as db:
    print("users", db.scalar(select(func.count()).select_from(users)))
    for row in db.execute(select(wardrobes)):
        uid = row.user_id
        source = {k: equivalent(json.loads(v)) for k, v in row.state.items()}
        items = source.pop("wardrobe_new_v1", [])
        deleted = set(source.pop("wardrobe_del_v1", []))
        target = {
            r.key: r.payload
            for r in db.execute(select(garments).where(garments.c.user_id == uid))
        }
        assert len(items) == len(target)
        for it in items:
            key = it["i"]
            rec = target[key]
            assert rec["item"] == it and rec["deleted"] == (key in deleted)
            for field in FIELDS:
                assert rec.get(field) == source.get(
                    "wardrobe_" + field + "_v1", {}
                ).get(key)
        for field in FIELDS:
            source.pop("wardrobe_" + field + "_v1", None)
        assert source == {
            r.key: r.payload
            for r in db.execute(select(sections).where(sections.c.user_id == uid))
        }
        print(
            "verified",
            uid,
            len(items),
            "items",
            len(source.get("wardrobe_checks_v2", [])),
            "checks",
            len(source.get("wardrobe_plan_v1", {})),
            "plans",
        )
    for p in db.execute(select(photos)):
        assert (
            sum(
                (folder(p.user_id) / (p.key + suffix)).stat().st_size
                for suffix in ("", ".thumb")
            )
            == p.size
        )
