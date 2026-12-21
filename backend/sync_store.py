import json

from fastapi import HTTPException
from sqlalchemy import insert, select, update

from db import engine, garments, sections, sync_heads, users, wardrobes
from media import migrate_images

FIELDS = "annot cat dates meta rev se second sg".split()


def lock(db, uid):
    db.execute(select(users.c.id).where(users.c.id == uid).with_for_update()).one()


def version(db, uid):
    return (
        db.scalar(select(sync_heads.c.revision).where(sync_heads.c.user_id == uid)) or 0
    )


def save_row(db, uid, table, key, payload, revision, base):
    match = (table.c.user_id == uid) & (table.c.key == key)
    old = db.scalar(select(table.c.revision).where(match))
    if old is not None and old > base:
        raise HTTPException(409, "Record changed")
    values = dict(revision=revision, payload=payload)
    if table is garments:
        item = payload["item"]
        annot = payload.get("annot", {})
        values.update(
            name=annot.get("n") or item["n"],
            category=payload.get("cat", {}).get("k")
            or annot.get("k")
            or item.get("k", ""),
            deleted=int(bool(payload.get("deleted"))),
        )
    if old is None:
        db.execute(insert(table).values(user_id=uid, key=key, **values))
    else:
        db.execute(update(table).where(match).values(**values))


def migrate():
    from business import split

    with engine.begin() as db:
        for row in db.execute(select(wardrobes)).all():
            uid = row.user_id
            lock(db, uid)
            if version(db, uid):
                continue
            data = {
                k: migrate_images(db, uid, json.loads(v)) for k, v in row.state.items()
            }
            items = data.pop("wardrobe_new_v1", [])
            deleted = set(data.pop("wardrobe_del_v1", []))
            rev = max(row.revision, 1)
            if len({it["i"] for it in items}) != len(items):
                raise ValueError("Duplicate legacy item IDs")
            for it in reversed(items):
                key = it["i"]
                payload = {"item": it, "deleted": key in deleted}
                deleted.discard(key)
                for field in FIELDS:
                    attrs = data.get("wardrobe_" + field + "_v1", {})
                    if key in attrs:
                        payload[field] = attrs.pop(key)
                save_row(db, uid, garments, key, payload, rev, 0)
            if deleted:
                raise ValueError("Unknown deleted IDs")
            for key, value in data.items():
                if any(key == "wardrobe_" + field + "_v1" for field in FIELDS):
                    if value:
                        raise ValueError("Orphan attributes")
                    continue
                save_row(db, uid, sections, key, value, rev, 0)
            db.execute(insert(sync_heads).values(user_id=uid, revision=rev))
            print("Migrated", uid, len(items), "items")

        split(db)


if __name__ == "__main__":
    migrate()
