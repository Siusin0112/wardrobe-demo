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
