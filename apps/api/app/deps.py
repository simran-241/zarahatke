import hmac
import secrets
import time
from typing import Annotated

from fastapi import Cookie, Depends, Header, Request

from .config import settings
from .db import one, transaction
from .errors import GameError
from .services import accounts

COOKIE = "zh_session"


async def maybe_user(zh_session: Annotated[str | None, Cookie()] = None) -> dict | None:
    async with transaction() as conn:
        return await accounts.user_for_token(conn, zh_session)


async def current_user(user: Annotated[dict | None, Depends(maybe_user)]) -> dict:
    if not user:
        raise GameError("signed_out", "Pehle andar aao!", 401)
    return user


MaybeUser = Annotated[dict | None, Depends(maybe_user)]
User = Annotated[dict, Depends(current_user)]


def client_ip(request: Request) -> str:
    cfg = settings()
    if cfg.environment == "production":
        # Origin authentication runs first. Avoid storing raw client IPs in rate_limits.
        source = request.headers.get("x-zara-client", "unknown")[:64]
        return hmac.digest(cfg.api_proxy_secret.encode(), source.encode(), "sha256").hex()
    forwarded = request.headers.get("x-forwarded-for")
    if settings().trust_proxy and forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


async def _hit(bucket: str, limit: int, seconds: int) -> None:
    window = int(time.time()) // seconds
    async with transaction() as conn:
        row = await one(
            conn,
            "insert into rate_limits (bucket, window_start) values (%s, %s) "
            "on conflict (bucket, window_start) do update set hits = rate_limits.hits + 1 "
            "returning hits", bucket, window,
        )
        if row["hits"] == 1 and secrets.randbelow(200) == 0:
            await conn.execute(
                "delete from rate_limits where window_start < %s and bucket = %s", (window, bucket))
    if row["hits"] > limit:
        raise GameError("slow_down", "Arey aaram se! Thoda ruk ke try karo.", 429)


def limit(name: str, times: int, seconds: int = 60, by: str = "user"):
    """Fixed-window limit shared by all API instances through Postgres."""

    async def check(request: Request, user: MaybeUser) -> None:
        who = str(user["id"]) if by == "user" and user else client_ip(request)
        await _hit(f"{name}:{who}", times, seconds)

    return Depends(check)


async def require_app_header(request: Request) -> None:
    """Forms on other sites cannot send this header, which closes the CSRF gap SameSite leaves."""
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.headers.get("x-zara") != "1":
        raise GameError("bad_client", "Request not allowed", 403)


async def require_admin(authorization: Annotated[str | None, Header()] = None) -> str:
    token = settings().admin_token
    if not token:
        raise GameError("not_found", "Not found", 404)
    if not secrets.compare_digest((authorization or "").encode(), f"Bearer {token}".encode()):
        raise GameError("forbidden", "Admin token required", 403)
    return "admin-token"
