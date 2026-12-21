import os

from sqlalchemy import (
    JSON,
    Column,
    Date,
    ForeignKey,
    Integer,
    MetaData,
    Numeric,
    String,
    Table,
    create_engine,
)

engine = create_engine(
    os.getenv("DATABASE_URL", "sqlite:///wardrobe.sqlite3"), pool_pre_ping=True
)
metadata = MetaData()
users = Table(
    "users",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("username", String(40), nullable=False, unique=True),
    Column("password_hash", String(255), nullable=False),
)
sessions = Table(
    "sessions",
    metadata,
    Column("digest", String(64), primary_key=True),
    Column("user_id", ForeignKey("users.id"), nullable=False),
    Column("expires", Integer, nullable=False, index=True),
)
items = Table(
    "items",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("user_id", ForeignKey("users.id"), nullable=False, index=True),
    Column("name", String(100), nullable=False),
    Column("category", String(60), nullable=False),
    Column("brand", String(100)),
    Column("color", String(60)),
    Column("price", Numeric(12, 2)),
    Column("purchase_date", Date),
)


wardrobes = Table(
    "wardrobes",
    metadata,
    Column("user_id", ForeignKey("users.id"), primary_key=True),
    Column("revision", Integer, nullable=False),
    Column("state", JSON, nullable=False),
)

# Independent rows keep the original browser IDs referenced by check-ins.
garments = Table(
    "garments",
    metadata,
    Column("user_id", ForeignKey("users.id"), primary_key=True),
    Column("key", String(128), primary_key=True),
    Column("name", String, nullable=False),
    Column("category", String, nullable=False),
    Column("deleted", Integer, nullable=False),
    Column("revision", Integer, nullable=False),
    Column("payload", JSON, nullable=False),
)
sections = Table(
    "sections",
    metadata,
    Column("user_id", ForeignKey("users.id"), primary_key=True),
    Column("key", String(128), primary_key=True),
    Column("revision", Integer, nullable=False),
    Column("payload", JSON, nullable=False),
)
sync_heads = Table(
    "sync_heads",
    metadata,
    Column("user_id", ForeignKey("users.id"), primary_key=True),
    Column("revision", Integer, nullable=False),
)
photos = Table(
    "photos",
    metadata,
    Column("user_id", ForeignKey("users.id"), primary_key=True),
    Column("key", String(64), primary_key=True),
    Column("size", Integer, nullable=False),
    Column("mime", String(32), nullable=False),
)


# The revision is retained on deletion so old devices cannot revive deleted rows.
def collection(name):
    return Table(
        name,
        metadata,
        Column("user_id", ForeignKey("users.id"), primary_key=True),
        Column("key", String(128), primary_key=True),
        Column("revision", Integer, nullable=False),
        Column("position", Integer, nullable=False),
        Column("payload", JSON, nullable=False),
        Column("deleted", Integer, nullable=False),
        Column("day", String(10)),
    )


checkins, outfits, plans, wishlist, inspirations, user_settings = [
    collection(name)
    for name in (
        "checkins",
        "outfits",
        "plans",
        "wishlist",
        "inspirations",
        "user_settings",
    )
]


def membership(parent):
    from sqlalchemy import ForeignKeyConstraint

    return Table(
        parent.name.rstrip("s") + "_items",
        metadata,
        Column("user_id", Integer, primary_key=True),
        Column("key", String(128), primary_key=True),
        Column("position", Integer, primary_key=True),
        Column("garment", String(128), nullable=False),
        ForeignKeyConstraint(
            ["user_id", "key"], [parent.c.user_id, parent.c.key], ondelete="CASCADE"
        ),
    )


checkin_items = membership(checkins)
outfit_items = membership(outfits)
profiles = Table(
    "profiles",
    metadata,
    Column("user_id", ForeignKey("users.id"), primary_key=True),
    Column("nickname", String(40)),
    Column("avatar", String(64)),
    Column("email", String(254), unique=True),
    Column("recovery", String(64)),
)
challenges = Table(
    "challenges",
    metadata,
    Column("user_id", ForeignKey("users.id"), primary_key=True),
    Column("purpose", String(12), primary_key=True),
    Column("email", String(254), nullable=False),
    Column("digest", String(64), nullable=False),
    Column("expires", Integer, nullable=False),
    Column("attempts", Integer, nullable=False),
)
sessions.append_column(Column("device", String(140)))
sessions.append_column(Column("created", Integer))

receipts = Table(
    "sync_receipts",
    metadata,
    Column("user_id", ForeignKey("users.id"), primary_key=True),
    Column("key", String(64), primary_key=True),
    Column("fingerprint", String(64), nullable=False),
    Column("revision", Integer, nullable=False),
)
