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
