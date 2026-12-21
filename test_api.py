import os, tempfile
from uuid import uuid4
from concurrent.futures import ThreadPoolExecutor

tmp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = os.getenv(
    "RETAIL_TEST_DB", "sqlite:///" + tmp.name + "/test.db"
)
from fastapi.testclient import TestClient
from api import app

client = TestClient(app)


def act(**kw):
    return dict(key=str(uuid4()), action="sale", pid=0, qty=1, channel=1, order=0) | kw


def post(a):
    return client.post("/api/action", json=a)


def stock(i=0):
    return client.get("/api/state").json()["products"][i]["stock"]


def test_sale_and_refund():
    old = stock()
    a = act()
    r = post(a).json()
    assert post(a).json() == r and stock() == old - 1
    assert post(a | {"qty": 2}).status_code == 409
    ref = act(action="return", order=r["orders"][-1]["id"])
    assert post(ref).status_code == 200 and stock() == old
    assert post(ref | {"key": str(uuid4())}).status_code == 409


def test_limits():
    assert post(act(qty=0)).status_code == 422
    assert post(act(qty=9999)).status_code == 409
    assert post(act(pid=99)).status_code == 409


def test_last_piece():
    with ThreadPoolExecutor(2) as pool:
        result = list(pool.map(post, [act(pid=3, qty=3), act(pid=3, qty=3)]))
    assert sorted(r.status_code for r in result) == [200, 409]
    assert stock(3) == 0
    assert post(act(action="supply", pid=3, qty=3)).status_code == 200 and stock(3) == 3
