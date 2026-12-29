from typing import Annotated, Literal

from fastapi import APIRouter, Cookie, Response
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field

from ..config import settings
from ..db import one, transaction
from ..deps import COOKIE, MaybeUser, User, limit
from ..services import accounts, progress

router = APIRouter()


class Preferences(BaseModel):
    language: Literal["hinglish", "en", "hi"] | None = None


class ProfileIn(BaseModel):
    display_name: str | None = Field(None, max_length=60)
    avatar: Literal[accounts.AVATARS] | None = None
    preferences: Preferences | None = None
    onboarded: bool | None = None


class TokenIn(BaseModel):
    access_token: str = Field(max_length=8000)


def profile(user: dict) -> dict:
    return {
        "id": user["id"], "name": user["display_name"], "avatar": user["avatar"],
        "is_guest": user["is_guest"], "email": user["email"],
        "language": user["preferences"].get("language", "hinglish"),
        "onboarded": user["onboarded_at"] is not None, "joined": user["created_at"],
    }


def set_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        COOKIE, token, max_age=settings().session_days * 86400, httponly=True, samesite="lax",
        secure=settings().secure_cookies, path="/",
    )


@router.post("/auth/guest", dependencies=[limit("guest", settings().guests_per_ip_hour, 3600, by="ip")])
async def guest(response: Response, user: MaybeUser):
    if user:
        return profile(user)
    async with transaction() as conn:
        user, token = await accounts.create_guest(conn)
    set_cookie(response, token)
    return profile(user)


@router.post("/auth/supabase", dependencies=[limit("signin", 20, 600, by="ip")])
async def supabase(body: TokenIn, response: Response, user: MaybeUser):
    claims = accounts.verify_supabase_token(body.access_token)
    async with transaction() as conn:
        user, token = await accounts.sign_in(conn, claims, user)
    set_cookie(response, token)
    return profile(user)


@router.post("/auth/logout")
async def logout(response: Response, zh_session: Annotated[str | None, Cookie()] = None):
    async with transaction() as conn:
        await accounts.end_session(conn, zh_session)
    response.delete_cookie(COOKIE, path="/")
    return {"ok": True}


@router.get("/me")
async def me(user: MaybeUser):
    return profile(user) if user else None


@router.patch("/me", dependencies=[limit("profile", 20)])
async def update_me(body: ProfileIn, user: User):
    name = accounts.clean_name(body.display_name) if body.display_name is not None else None
    prefs = body.preferences.model_dump(exclude_none=True) if body.preferences else {}
    async with transaction() as conn:
        user = await one(
            conn,
            "update users set display_name = coalesce(%s, display_name), "
            "avatar = coalesce(%s, avatar), preferences = preferences || %s, "
            "onboarded_at = case when %s then coalesce(onboarded_at, now()) else onboarded_at end, "
            "last_seen_at = now() where id = %s returning *",
            name, body.avatar, Jsonb(prefs), bool(body.onboarded), user["id"],
        )
    return profile(user)


@router.delete("/me")
async def delete_me(user: User, response: Response):
    async with transaction() as conn:
        await conn.execute("delete from users where id = %s", (user["id"],))
    response.delete_cookie(COOKIE, path="/")
    return {"ok": True}


@router.get("/me/stats")
async def stats(user: User):
    async with transaction() as conn:
        return await progress.stats(conn, user["id"])


@router.get("/me/achievements")
async def achievements(user: User):
    async with transaction() as conn:
        return await progress.achievements(conn, user["id"])
