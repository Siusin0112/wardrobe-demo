import os
import secrets

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine

import db
from main import app


@pytest.fixture
def client(tmp_path, monkeypatch):
    engine = create_engine(
        os.getenv("TEST_DATABASE_URL", f"sqlite:///{tmp_path}/test.sqlite3")
    )
    monkeypatch.setattr("main.engine", engine)
    db.metadata.create_all(engine)
    with TestClient(app, base_url="https://testserver") as client:
        yield client
    engine.dispose()


def account(client):
    data = {"username": secrets.token_hex(8), "password": "test-only-secret"}
    assert client.post("/api/auth/register", json=data).status_code == 201
    assert client.post("/api/auth/register", json=data).status_code == 409
    assert (
        client.post(
            "/api/auth/login", json={**data, "password": "incorrect"}
        ).status_code
        == 401
    )
    assert client.post("/api/auth/login", json=data).status_code == 200
    assert client.get("/api/users/me").json()["username"] == data["username"]


def test_auth(client):
    assert client.get("/api/health").status_code == 200
    assert client.get("/api/items").status_code == 401
    assert (
        client.post(
            "/api/auth/logout", headers={"origin": "https://other.test"}
        ).status_code
        == 403
    )
    account(client)
    token = client.cookies["wardrobe_session"]
    assert client.post("/api/auth/logout").status_code == 204
    client.cookies.set("wardrobe_session", token)
    assert client.get("/api/users/me").status_code == 401


def test_items(client):
    account(client)
    data = {"name": "衬衫", "category": "上衣", "price": "89.90"}
    for bad in [{"price": -1}, {"purchase_date": "2026-02-30"}, {"user_id": 99}]:
        assert client.post("/api/items", json={**data, **bad}).status_code == 422
    result = client.post("/api/items", json=data)
    assert result.status_code == 201
    path = "/api/items/" + str(result.json()["id"])
    assert client.patch(path, json={"color": "白"}).json()["color"] == "白"
    assert client.get(path).json()["price"] == "89.90"
    assert len(client.get("/api/items").json()) == 1
    assert client.delete(path).status_code == 204
    assert client.get(path).status_code == 404
    result = client.post("/api/items", json=data)
    path = "/api/items/" + str(result.json()["id"])
    account(client)
    assert client.get("/api/items").json() == []
    assert client.get(path).status_code == 404
    assert client.patch(path, json={"name": "other"}).status_code == 404
    assert client.delete(path).status_code == 404


def test_delta(client):
    account(client)
    path = "/api/wardrobe/sync"
    uid = client.get(path).json()["uid"]

    def patch(key, rev):
        return client.patch(
            path,
            json={
                "uid": uid,
                "revision": rev,
                "garments": {key: {"item": {"i": key, "n": "白衬衫"}}},
            },
        )

    assert patch("one", 0).status_code == 200
    assert patch("two", 0).json() == {"revision": 2, "behind": True}
    assert patch("two", 1).status_code == 409
    assert patch("one", 1).status_code == 200
    assert list(client.get(f"{path}?since=2&uid={uid}").json()["garments"]) == ["one"]
    assert client.put("/api/wardrobe", json={}).status_code == 409
    account(client)
    assert client.get(f"{path}?since=2&uid={uid}").json()["garments"] == {}
    assert patch("one", 3).status_code == 409


def test_photos(client, tmp_path, monkeypatch):
    from io import BytesIO

    from PIL import Image

    monkeypatch.setenv("MEDIA_DIR", str(tmp_path))
    account(client)
    uid = client.get("/api/users/me").json()["id"]
    path = "/api/wardrobe/images?uid=" + str(uid)
    raw = BytesIO()
    Image.new("RGB", (2200, 1200), "blue").save(raw, "JPEG")
    assert client.post(path, content=b"not a photo").status_code == 422
    url = client.post(path, content=raw.getvalue()).json()["url"]
    assert client.post(path, content=raw.getvalue()).json()["url"] == url
    for suffix, width in [("", 1920), ("?thumb=true", 320)]:
        photo = Image.open(BytesIO(client.get(url + suffix).content))
        assert photo.width == width and photo.format == "WEBP"
    account(client)
    assert client.get(url).status_code == 404
    assert client.get(url + "?thumb=true").status_code == 404
    client.post("/api/auth/logout")
    assert client.get(url).status_code == 401


def test_migration_is_repeatable(client, monkeypatch):
    import json

    import sync_store

    account(client)
    uid = client.get("/api/users/me").json()["id"]
    import main

    engine = main.engine
    monkeypatch.setattr(sync_store, "engine", engine)
    state = {
        "wardrobe_new_v1": [{"i": "demo_1", "n": "旧名", "k": "外套"}],
        "wardrobe_annot_v1": {"demo_1": {"n": "新名"}},
        "wardrobe_del_v1": ["demo_1"],
        "wardrobe_checks_v2": [{"ids": ["demo_1"]}],
    }
    with engine.begin() as conn:
        conn.execute(
            db.wardrobes.insert().values(
                user_id=uid,
                revision=4,
                state={k: json.dumps(v) for k, v in state.items()},
            )
        )
    sync_store.migrate()
    sync_store.migrate()
    result = client.get("/api/wardrobe/sync").json()
    assert result["revision"] == 4
    assert result["garments"]["demo_1"]["annot"]["n"] == "新名"
    assert result["garments"]["demo_1"]["deleted"]
    assert result["sections"]["wardrobe_checks_v2"] == state["wardrobe_checks_v2"]


@pytest.fixture(autouse=True)
def clean_limits(monkeypatch):
    import main

    main.auth_requests.clear()
    main.failures.clear()
    monkeypatch.delenv("SMTP_HOST", raising=False)


def test_records(client):
    account(client)
    path = "/api/wardrobe/sync"
    uid = client.get(path).json()["uid"]
    ck = "wardrobe_checks_v2"
    plan = "wardrobe_plan_v1"
    look = "wardrobe_looks_v1"
    first = {"d": "2026-12-01", "ids": ["g1", "g2"]}

    def patch(rev, **kw):
        return client.patch(path, json=dict(uid=uid, revision=rev, **kw))

    assert (
        patch(
            0,
            sections={
                ck: [first],
                plan: {"2026-12-01": first},
                look: [first],
                "wardrobe_wish_v1": [],
                "wardrobe_insp_v1": [],
            },
        ).status_code
        == 200
    )
    a = client.get(path + "?protocol=2").json()
    key = next(iter(a["records"][ck]))
    assert patch(1, records={ck: {key: {**first, "fe": "new"}}}).status_code == 200
    assert patch(
        1, records={ck: {"new": {"d": "2026-12-02"}}, plan: {"2026-12-02": first}}
    ).json() == {"revision": 3, "behind": True}
    assert (
        patch(1, records={plan: {"2026-12-03": first}, ck: {key: None}}).status_code
        == 409
    )
    assert patch(1, sections={ck: []}).status_code == 409
    assert len(client.get(path).json()["sections"][ck]) == 2
    assert patch(3, records={ck: {key: None}}).status_code == 200
    delta = client.get(f"{path}?protocol=2&since=3&uid={uid}").json()
    assert delta["records"] == {ck: {key: None}}
    assert patch(3, records={ck: {key: first}}).status_code == 409
    assert client.get(path).json()["sections"][ck] == [{"d": "2026-12-02"}]
    import main

    with main.engine.connect() as conn:
        assert (
            len(
                conn.execute(
                    db.outfit_items.select().where(db.outfit_items.c.user_id == uid)
                ).all()
            )
            == 2
        )
        assert not conn.execute(
            db.checkin_items.select().where(db.checkin_items.c.user_id == uid)
        ).all()
        assert (
            len(conn.execute(db.plans.select().where(db.plans.c.user_id == uid)).all())
            == 2
        )
    account(client)
    assert client.get(path + "?protocol=2").json()["records"] == {}


def test_security(client, monkeypatch, tmp_path):
    import io
    import json
    import zipfile

    from PIL import Image

    monkeypatch.setenv("MEDIA_DIR", str(tmp_path / "photos"))
    account(client)
    user = client.get("/api/users/me").json()
    uid = user["id"]
    proof = {"password": "test-only-secret"}
    auth = dict(username=user["username"], **proof)

    def post(path, body):
        return client.post("/api/auth/" + path, json=body)

    with TestClient(app, base_url="https://testserver") as other:
        mobile = other.post("/api/auth/mobile", json=auth).json()
        other.headers.update({"Authorization": "Bearer " + mobile["access_token"]})
        assert other.get("/api/users/me").json() == user
        devices = client.get("/api/auth/account").json()["devices"]
        assert len(devices) == 2
        key = next(d["id"] for d in devices if not d["current"])
        assert post("devices/" + key, {}).status_code == 204
        assert other.get("/api/users/me").status_code == 401
    assert (
        post(
            "password", {"password": "wrong", "new_password": "changed-pass"}
        ).status_code
        == 403
    )
    code = post("recovery", proof).json()["code"]
    reset = dict(code=code, username=user["username"], new_password="changed-pass")
    assert post("reset", reset).status_code == 204
    assert post("reset", reset).status_code == 400
    assert client.get("/api/users/me").status_code == 401
    assert post("login", auth).status_code == 401
    assert post("login", dict(auth, password="changed-pass")).status_code == 200
    assert (
        post(
            "password", {"password": "changed-pass", "new_password": auth["password"]}
        ).status_code
        == 204
    )
    assert post("login", auth).status_code == 200
    image = io.BytesIO()
    Image.new("RGB", (10, 10)).save(image, "PNG")
    avatar = (
        client.post(f"/api/wardrobe/images?uid={uid}", content=image.getvalue())
        .json()["url"]
        .split("/")[-1]
    )
    assert post("profile", {"nickname": "测试", "avatar": avatar}).status_code == 204
    data = zipfile.ZipFile(io.BytesIO(post("export", proof).content))
    assert json.loads(data.read("wardrobe.json"))["nickname"] == "测试"
    assert data.read("images/" + avatar + ".webp")
    assert post("delete", {**auth, "password": "bad"}).status_code == 403
    assert post("delete", auth).status_code == 204
    assert not (tmp_path / "photos" / str(uid)).exists()
    assert post("login", auth).status_code == 401


def test_email(client, monkeypatch):
    sent = []
    monkeypatch.setenv("SMTP_HOST", "smtp.invalid")
    monkeypatch.setenv("SMTP_FROM", "noreply@example.org")
    monkeypatch.setattr(
        "accounts.deliver", lambda email, code: sent.append((email, code))
    )
    account(client)
    name = client.get("/api/users/me").json()["username"]
    assert (
        client.post(
            "/api/auth/email",
            json={
                "email": "user-" + name + "@example.org",
                "password": "test-only-secret",
            },
        ).status_code
        == 204
    )
    assert client.post("/api/auth/verify", json={"code": sent[0][1]}).status_code == 204
    assert client.post("/api/auth/verify", json={"code": sent[0][1]}).status_code == 400
    assert client.post("/api/auth/forgot", json={"username": name}).status_code == 204
    assert (
        client.post(
            "/api/auth/reset",
            json={"username": name, "code": sent[1][1], "new_password": "another-pass"},
        ).status_code
        == 204
    )
    assert client.get("/api/users/me").status_code == 401


def test_replay_and_rate_limit(client):
    account(client)
    path = "/api/wardrobe/sync"
    uid = client.get(path).json()["uid"]
    change = dict(
        uid=uid,
        revision=0,
        mutation=secrets.token_hex(16),
        records={"wardrobe_insp_v1": {"abc": {"t": "new"}}},
    )
    assert client.patch(path, json=change).json()["revision"] == 1
    assert client.patch(path, json=change).json()["revision"] == 1
    assert client.patch(path, json=dict(change, revision=1)).status_code == 409
    assert client.get(path).json()["sections"]["wardrobe_insp_v1"] == [{"t": "new"}]
    invalid = dict(username=secrets.token_hex(8), password="wrong")
    for _ in range(8):
        assert client.post("/api/auth/login", json=invalid).status_code == 401
    assert client.post("/api/auth/login", json=invalid).status_code == 429
    account(client)
