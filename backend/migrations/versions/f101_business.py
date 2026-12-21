import sqlalchemy as sa
from alembic import op

from business import TABLES, read, split
from db import challenges, profiles, receipts, sections, users

revision = "f101"
down_revision = "70d4255c327f"


def upgrade():
    db = op.get_bind()
    for table in [*TABLES, profiles, challenges, receipts]:
        table.create(db, checkfirst=True)
    for name, typ in [("device", sa.String(140)), ("created", sa.Integer())]:
        if name not in {c["name"] for c in sa.inspect(db).get_columns("sessions")}:
            op.add_column("sessions", sa.Column(name, typ))
    split(db)


def downgrade():
    db = op.get_bind()
    for uid in db.scalars(sa.select(users.c.id)).all():
        data, _ = read(db, uid, 0)
        from db import sync_heads

        rev = db.scalar(
            sa.select(sync_heads.c.revision).where(sync_heads.c.user_id == uid)
        )
        for k, v in data.items():
            db.execute(
                sections.insert().values(user_id=uid, key=k, payload=v, revision=rev)
            )
    for table in reversed([*TABLES, profiles, challenges, receipts]):
        table.drop(db)
    for name in ("device", "created"):
        op.drop_column("sessions", name)
