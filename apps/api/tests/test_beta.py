import secrets

from app import main
from app.bootstrap import initialize
from app.config import settings


async def test_bypass_blocked_and_guest_cookie(make_client, monkeypatch):
    key = secrets.token_hex(32)
    monkeypatch.setattr(main, "production", True)
    monkeypatch.setattr(settings(), "environment", "production")
    monkeypatch.setattr(settings(), "api_proxy_secret", key)
    client = make_client()
    assert (await client.get("/api/health")).status_code == 200
    assert (await client.get("/api/me")).status_code == 403
    headers = {"x-zara-origin": key, "x-zara-client": "192.0.2.1"}
    response = await client.post("/api/auth/guest", headers=headers)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    cookie = response.headers["set-cookie"].lower()
    assert all(item in cookie for item in ("secure", "httponly", "samesite=lax"))


def test_existing_bank_is_untouched(db):
    assert initialize(settings().database_url) == 0
    assert db.execute("select count(*) from questions").fetchone() == (14,)


async def test_proxy_rate_buckets(make_client, monkeypatch, db):
    key = secrets.token_hex(32)
    monkeypatch.setattr(main, "production", True)
    monkeypatch.setattr(settings(), "environment", "production")
    monkeypatch.setattr(settings(), "api_proxy_secret", key)
    for ip, raw in (("192.0.2.1", "a"), ("192.0.2.1", "b"), ("192.0.2.2", "c")):
        headers = {"x-zara-origin": key, "x-zara-client": ip, "x-forwarded-for": raw}
        result = await make_client().post("/api/auth/guest", headers=headers)
        assert result.status_code == 200
    rows = db.execute("select bucket, hits from rate_limits where bucket like 'guest:%'").fetchall()
    assert sorted(hits for bucket, hits in rows) == [1, 2]
    assert all("192.0.2." not in bucket for bucket, hits in rows)
