from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field

from ..clock import now
from ..config import settings
from ..db import many, one, transaction
from ..deps import MaybeUser, User, limit
from ..engine.normalize import clean_text
from ..errors import GameError
from ..services import accounts, play, progress

router = APIRouter()


class StartIn(BaseModel):
    lifelines: list[str] = Field(max_length=6)


class SubmitIn(BaseModel):
    position: int = Field(ge=1, le=50)
    text: str = Field(max_length=400)


class SuggestionIn(BaseModel):
    name: str = Field("Dost", max_length=60)
    text: str = Field(max_length=400)


@router.get("/config")
async def config():
    """Rules the client shows but never applies."""
    async with transaction() as conn:
        scoring = await one(conn, "select config from scoring_configs where active")
        return {
            "tiers": scoring["config"]["tiers"],
            "min_sample": scoring["config"]["min_sample"],
            "ranks": await many(
                conn, "select position, slug, name, min_score from reward_ranks order by position"),
            "lifelines": await many(
                conn, "select slug, name, tagline, description from lifelines "
                "where active order by sort"),
            "modes": await many(
                conn, "select slug, name, available, config from game_modes order by sort"),
            "google": bool(settings().supabase_url),
            "ai": settings().ai_enabled,
        }


@router.get("/home")
async def home(user: MaybeUser):
    async with transaction() as conn:
        await play.settle_abandoned(conn)
        return await play.home(conn, user)


@router.get("/leaderboard/{board}")
async def leaderboard(board: Literal["daily", "weekly", "alltime"], user: MaybeUser):
    async with transaction() as conn:
        return await progress.leaderboard(conn, board, user)


@router.get("/scorecards/{code}")
async def scorecard(code: str):
    async with transaction() as conn:
        return await progress.scorecard(conn, code)


@router.post("/sessions", dependencies=[limit("start", 20)])
async def start(body: StartIn, user: User):
    async with transaction() as conn:
        session_id = await play.start_daily(conn, user, body.lifelines)
        return await play.view(conn, await play.locked(conn, session_id, user), user)


@router.get("/sessions/{session_id}")
async def get_session(session_id: UUID, user: User):
    async with transaction() as conn:
        return await play.view(conn, await play.locked(conn, session_id, user), user)


@router.post("/sessions/{session_id}/next", dependencies=[limit("next", 60)])
async def next_question(session_id: UUID, user: User):
    async with transaction() as conn:
        session = await play.locked(conn, session_id, user)
        await play.next_question(conn, session)
        return await play.view(conn, session, user)


@router.post("/sessions/{session_id}/submit", dependencies=[limit("submit", 40)])
async def submit(session_id: UUID, body: SubmitIn, user: User, request: Request):
    return await play.submit(
        session_id, user, body.position, body.text, request.app.state.validator)


@router.post("/sessions/{session_id}/lifelines/{slug}", dependencies=[limit("lifeline", 30)])
async def lifeline(session_id: UUID, slug: str, user: User):
    async with transaction() as conn:
        session = await play.locked(conn, session_id, user)
        await play.use_lifeline(conn, session, user, slug)
        return await play.view(conn, session, user)


@router.post("/sessions/{session_id}/hang-up")
async def hang_up(session_id: UUID, user: User):
    async with transaction() as conn:
        session = await play.locked(conn, session_id, user)
        await play.hang_up(conn, session)
        return await play.view(conn, session, user)


@router.post("/sessions/{session_id}/leave")
async def leave(session_id: UUID, user: User):
    async with transaction() as conn:
        session = await play.locked(conn, session_id, user)
        await play.leave(conn, session, user)
        return await play.view(conn, session, user)


@router.get("/sessions/{session_id}/results")
async def results(session_id: UUID, user: User):
    async with transaction() as conn:
        session = await play.locked(conn, session_id, user)
        if session["status"] == "active":
            raise GameError("still_playing", "Khel abhi baaki hai!", 409)
        return await progress.results(conn, session, user)


@router.get("/sessions/{session_id}/call", dependencies=[limit("call", 90)])
async def call_replies(session_id: UUID, user: User):
    async with transaction() as conn:
        return await many(
            conn,
            "select f.id, f.friend_name as name, f.body as text from friend_suggestions f "
            "join friend_calls c on c.token = f.token "
            "join session_questions sq on sq.id = c.session_question_id "
            "join game_sessions s on s.id = sq.session_id "
            "where s.id = %s and s.user_id = %s and sq.state = 'live' order by f.id",
            session_id, user["id"],
        )


async def _call(conn, token: str) -> dict:
    call = await one(
        conn,
        "select c.token, c.expires_at, sq.state, q.prompt_hinglish, q.prompt_en, q.prompt_hi, "
        "u.display_name as player, u.avatar from friend_calls c "
        "join session_questions sq on sq.id = c.session_question_id "
        "join questions q on q.id = sq.question_id join game_sessions s on s.id = sq.session_id "
        "join users u on u.id = s.user_id where c.token = %s", token,
    )
    if not call:
        raise GameError("no_call", "Yeh call nahi mili.", 404)
    return call


@router.get("/calls/{token}", dependencies=[limit("friend-view", 60, by="ip")])
async def friend_call(token: str):
    async with transaction() as conn:
        call = await _call(conn, token)
    is_open = call.pop("state") == "live" and call["expires_at"] > now()
    if not is_open:  # the question stays secret once the line is closed
        call.update(prompt_hinglish=None, prompt_en=None, prompt_hi=None)
    return {**call, "open": is_open, "server_now": now()}


@router.post("/calls/{token}", dependencies=[limit("friend-reply", 6, by="ip")])
async def friend_reply(token: str, body: SuggestionIn):
    text = clean_text(body.text)
    if not text:
        raise GameError("empty", "Kuch toh likho!", 422)
    name = accounts.clean_name(body.name or "Dost")
    async with transaction() as conn:
        call = await _call(conn, token)
        if call["state"] != "live" or call["expires_at"] <= now():
            raise GameError("call_over", "Call kat gayi! Time khatam.", 409)
        count = await one(
            conn, "select count(*) as n from friend_suggestions where token = %s", token)
        if count["n"] >= 5:
            raise GameError("line_busy", "Line busy hai. Bahut saare dost bol rahe hain!", 409)
        await conn.execute(
            "insert into friend_suggestions (token, friend_name, body) values (%s, %s, %s)",
            (token, name, text),
        )
    return {"ok": True}
