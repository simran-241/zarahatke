import hashlib
import re
import secrets
from datetime import timedelta
from functools import lru_cache

import jwt

from ..clock import now
from ..config import settings
from ..db import one
from ..engine.normalize import clean_text, exact_key
from ..errors import GameError

AVATARS = ("tv", "cassette", "rickshaw", "kulhad", "tiffin", "mango", "ticket", "gem")
_FIRST = ("Filmy", "Desi", "Jugaadu", "Mast", "Nawabi", "Bindaas", "Chatpata", "Rangeela")
_LAST = ("Samosa", "Cassette", "Rickshaw", "Kulhad", "Jalebi", "Patang", "Antenna", "Laddoo")
_BLOCKED = ("chutiya", "bhosd", "madarch", "behench", "bhench", "randi", "gandu", "lauda",
            "fuck", "bitch", "nigg", "rape", "hitler", "admin", "zarahatke")


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def clean_name(raw: str) -> str:
    name = clean_text(raw, 20)
    if len(name) < 2 or not re.fullmatch(r"[\w\u0900-\u097f .'\-]+", name):
        raise GameError("bad_name", "Naam 2 se 20 letters ka rakho, bina symbols ke.", 422)
    key = exact_key(name)
    if any(word in key for word in _BLOCKED):
        raise GameError("bad_name", "Yeh naam nahi chalega. Kuch aur socho!", 422)
    return name


async def start_session(conn, user_id) -> str:
    token = secrets.token_urlsafe(32)
    await conn.execute(
        "insert into auth_sessions (token_hash, user_id, expires_at) values (%s, %s, %s)",
        (_hash(token), user_id, now() + timedelta(days=settings().session_days)),
    )
    return token


async def create_guest(conn) -> tuple[dict, str]:
    name = f"{secrets.choice(_FIRST)} {secrets.choice(_LAST)}"
    user = await one(
        conn, "insert into users (display_name, avatar) values (%s, %s) returning *",
        name, secrets.choice(AVATARS),
    )
    return user, await start_session(conn, user["id"])


async def user_for_token(conn, token: str | None) -> dict | None:
    if not token:
        return None
    return await one(
        conn,
        "select u.* from auth_sessions s join users u on u.id = s.user_id "
        "where s.token_hash = %s and s.expires_at > now()",
        _hash(token),
    )


async def end_session(conn, token: str | None) -> None:
    if token:
        await conn.execute("delete from auth_sessions where token_hash = %s", (_hash(token),))


@lru_cache
def _jwks(url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(f"{url.rstrip('/')}/auth/v1/.well-known/jwks.json")


def verify_supabase_token(token: str) -> dict:
    cfg = settings()
    if not cfg.supabase_url:
        raise GameError("google_off", "Google sign-in abhi chalu nahi hai.", 404)
    try:
        if cfg.supabase_jwt_secret:
            key, algorithms = cfg.supabase_jwt_secret, ["HS256"]
        else:
            key = _jwks(cfg.supabase_url).get_signing_key_from_jwt(token).key
            algorithms = ["RS256", "ES256"]
        return jwt.decode(
            token, key, algorithms=algorithms, audience="authenticated",
            issuer=f"{cfg.supabase_url.rstrip('/')}/auth/v1",
            options={"require": ["exp", "sub"]},
        )
    except jwt.PyJWTError as exc:
        raise GameError("bad_token", "Sign-in nahi ho paya. Phir se try karo.", 401) from exc


async def sign_in(conn, claims: dict, guest: dict | None) -> tuple[dict, str]:
    """Attach a Google identity to the current guest, or return to the account it already owns."""
    user = await one(conn, "select * from users where auth_user_id = %s", claims["sub"])
    if not user:
        if not guest or not guest["is_guest"]:
            guest, _ = await create_guest(conn)
        user = await one(
            conn,
            "update users set auth_user_id = %s, email = %s, is_guest = false where id = %s "
            "returning *",
            claims["sub"], claims.get("email"), guest["id"],
        )
    return user, await start_session(conn, user["id"])
