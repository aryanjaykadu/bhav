from fastapi import FastAPI
from fastapi.testclient import TestClient
import pytest

from app import circle


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("BHAV_STATE_DIR", str(tmp_path))
    app = FastAPI()
    app.include_router(circle.router)
    return TestClient(app)


def person(client):
    key = client.post("/api/circle/key").json()["key"]

    def act(op="list", expected=200, **fields):
        r = client.post("/api/circle", json={"key": key, "op": op, **fields})
        assert r.status_code == expected, r.text
        assert key not in r.text
        return r.json().get("items")
    return act


lot = dict(crop="Potato", district="Kannuj", qty=40, side="sell", price=815)


def test_post_reply_privacy_and_close(client):
    seller, buyer, other = (person(client) for _ in range(3))
    post = seller("post", **lot)[0]
    assert post["mine"]
    pk = post["id"]
    other("close", 403, id=pk)
    seller("reply", 403, id=pk, price=700)
    assert buyer("reply", id=pk, price=749)[0]["offered"] == 749
    buyer("reply", id=pk, price=750)
    assert other()[0]["replies"] == [] and other()[0]["offered"] is None
    bids = seller()[0]["replies"]
    assert len(bids) == 1 and bids[0]["price"] == 750
    other("select", 403, id=pk, reply=bids[0]["id"])
    seller("select", id=pk, reply=bids[0]["id"])
    assert buyer()[0]["matched"] and not other()[0]["matched"]
    other("reply", 409, id=pk, price=780)
    buyer("withdraw", id=pk)
    assert not seller()[0]["reserved"]
    seller("close", id=pk)
    assert buyer() == []


def test_expiry_and_validation(client, monkeypatch):
    post = person(client)
    for invalid in [dict(price=-1), dict(qty=0), dict(phone="123"), dict(district="???"), dict(crop="fake")]:
        post("post", 422, **{**lot, **invalid})
    now = circle.time.time()
    post("post", **lot)
    monkeypatch.setattr(circle.time, "time", lambda: now + circle.TTL + 1)
    assert post() == []
