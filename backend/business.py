"""Record-level sync with an adapter for clients using whole sections."""

import re
from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import delete, insert, select, update

from db import (
    checkin_items,
    checkins,
    inspirations,
    outfit_items,
    outfits,
    plans,
    sections,
    user_settings,
    wishlist,
)

MODULES = {
    "wardrobe_checks_v2": checkins,
    "wardrobe_looks_v1": outfits,
    "wardrobe_plan_v1": plans,
    "wardrobe_wish_v1": wishlist,
    "wardrobe_insp_v1": inspirations,
}
LINKS = {checkins: checkin_items, outfits: outfit_items}
TABLES = [*MODULES.values(), user_settings, *LINKS.values()]


def rows(db, table, uid, since=0):
    return db.execute(
        select(table)
        .where(table.c.user_id == uid, table.c.revision > since)
        .order_by(table.c.position, table.c.key)
    ).all()


def assemble(table, data):
    live = [r for r in data if not r.deleted]
    if table is plans or table is user_settings:
        return {r.key: r.payload for r in live}
    return [r.payload for r in live]


def read(db, uid, since, modern=False):
    settings = assemble(user_settings, rows(db, user_settings, uid, since))
    updates = {}
    for name, table in MODULES.items():
        changed = rows(db, table, uid, since)
        if not changed:
            continue
        if modern:
            updates[name] = {
                r.key: None if r.deleted else [r.position, r.payload] for r in changed
            }
        else:
            settings[name] = assemble(table, rows(db, table, uid) if since else changed)
    return settings, updates


def upsert(db, uid, table, key, value, pos, rev, base, old):
    if old is not None and old.revision > base:
        raise HTTPException(409, "Record changed")
    if table is not user_settings and value is not None:
        if not isinstance(value, dict):
            raise HTTPException(422, "Expected record")
        ids = value.get("ids", [])
        if (
            not isinstance(ids, list)
            or len(ids) > 500
            or any(not isinstance(i, str) or len(i) > 128 for i in ids)
        ):
            raise HTTPException(422, "Invalid garment references")
    day = (
        key if table is plans else (value or {}).get("d") if table is checkins else None
    )
    if day is not None and (not isinstance(day, str) or len(day) > 10):
        raise HTTPException(422, "Invalid day")
    data = dict(
        position=pos,
        revision=rev,
        payload=value,
        day=day,
        deleted=int(value is None and table is not user_settings),
    )
    if old is None:
        db.execute(insert(table).values(user_id=uid, key=key, **data))
    else:
        db.execute(
            update(table)
            .where(table.c.user_id == uid, table.c.key == key)
            .values(**data)
        )
    if table in LINKS:
        link = LINKS[table]
        db.execute(delete(link).where(link.c.user_id == uid, link.c.key == key))
        if value and ids:
            db.execute(
                insert(link),
                [
                    dict(user_id=uid, key=key, position=j, garment=i)
                    for j, i in enumerate(ids)
                ],
            )


def apply(db, uid, name, changes, rev, base, whole=False):
    table = MODULES.get(name)
    if table is None:
        old = db.execute(
            select(user_settings).where(
                user_settings.c.user_id == uid, user_settings.c.key == name
            )
        ).first()
        upsert(db, uid, user_settings, name, changes, 0, rev, base, old)
        return
    if whole:
        prior = {r.key: r for r in rows(db, table, uid)}
        if any(r.revision > base for r in prior.values()):
            raise HTTPException(409, "Section changed")
        if table is not plans:
            if not isinstance(changes, list):
                raise HTTPException(422, "Expected list")
            changes = {uuid4().hex: v for v in changes}
        if not isinstance(changes, dict):
            raise HTTPException(422, "Expected map")
        if not changes and not prior:
            # Keep an explicitly saved empty section distinct from a missing section.
            changes = {"_empty": None}
        changes = {
            **changes,
            **{k: None for k, r in prior.items() if k not in changes and not r.deleted},
        }
    else:
        if not changes or len(changes) > 1000:
            raise HTTPException(422, "Invalid record count")
        prior = {
            r.key: r
            for r in db.execute(
                select(table).where(table.c.user_id == uid, table.c.key.in_(changes))
            )
        }
    from sqlalchemy import func

    low, high = db.execute(
        select(func.min(table.c.position), func.max(table.c.position)).where(
            table.c.user_id == uid
        )
    ).one()
    for j, (key, value) in enumerate(changes.items()):
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,128}", key) or key in (
            "__proto__",
            "constructor",
            "prototype",
        ):
            raise HTTPException(422, "Invalid key")
        old = prior.get(key)
        if whole:
            pos = j
        elif old:
            pos = old.position
        elif table is outfits:
            pos = (high or 0) + 1 + j
        else:
            pos = (low or 0) - len(changes) + j
        upsert(db, uid, table, key, value, pos, rev, base, old)


def split(db):
    for row in db.execute(select(sections)).all():
        apply(db, row.user_id, row.key, row.payload, row.revision, 0, True)
        db.execute(
            delete(sections).where(
                sections.c.user_id == row.user_id, sections.c.key == row.key
            )
        )
