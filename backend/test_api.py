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


def test_cloud(client):
    account(client)
    doc = client.get("/api/wardrobe").json()
    doc["state"] = {"wardrobe_new_v1": '[{"n":"白衬衫"}]'}
    put = lambda: client.put("/api/wardrobe", json=doc)
    assert put().json() == {"revision": 1}
    assert put().status_code == 409
    doc["revision"] = 1
    assert put().json() == {"revision": 2}
    assert put().status_code == 409
    assert client.get("/api/wardrobe").json()["state"] == doc["state"]
    account(client)
    assert client.get("/api/wardrobe").json()["state"] == {}
    assert put().status_code == 409
