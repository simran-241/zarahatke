"""Private, short-lived matches. Room state is serialized by a PostgreSQL row lock."""

import secrets
from datetime import datetime, timedelta
from typing import Literal

from fastapi import APIRouter
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field

from ..clock import now
from ..db import many, one, transaction
from ..deps import User, limit
from ..engine.normalize import clean_text
from ..errors import GameError
from ..services import accounts, challenges

router = APIRouter(prefix="/rooms")
Mode = Literal["adda", "muqabla", "campus"]
ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
ROUNDS = 10


class Create(BaseModel):
    mode: Mode
    label: str = Field(default="", max_length=20)
    name: str = Field(default="", max_length=20)


class Command(BaseModel):
    action: Literal["join", "team", "start", "submit", "next", "leave"]
    mode: Mode
    name: str = Field(default="", max_length=20)
    team: Literal["A", "B"] | None = None
    position: int = Field(default=0, ge=0, le=ROUNDS)
    text: str = Field(default="", max_length=80)


def seat(user, name, number):
    return {
        "seat": number,
        "name": accounts.clean_name(name) if name.strip() else user["display_name"],
        "team": None,
        "score": 0,
        "left": False,
    }


def present(state):
    return [uid for uid, p in state["players"].items() if not p["left"]]


def balanced(state):
    teams = [p["team"] for p in state["players"].values()]
    return None not in teams and teams.count("A") == teams.count("B")


def view(code, state, uid):
    players = state["players"]
    public = []
    reveal = state["phase"] in ("reveal", "finished")
    for key, p in players.items():
        # Never serialize the private deck, identities or in-flight answers.
        public.append(
            {
                **p,
                "me": key == uid,
                "host": key == state["host"],
                "locked": key in state["locks"],
                "result": state["results"].get(key) if reveal else None,
            }
        )
    teams = {side: sum(p["score"] for p in public if p["team"] == side) for side in ("A", "B")}
    winners = []
    if state["phase"] == "finished":
        scores = teams if state["mode"] == "campus" else {str(p["seat"]): p["score"] for p in public}
        winners = sorted(k for k, v in scores.items() if v == max(scores.values()))
    return {
        **{
            k: state[k]
            for k in ("mode", "phase", "position", "label", "deadline", "question", "seconds")
        },
        "players": sorted(public, key=lambda p: (-p["score"], p["seat"])),
        "teams": teams,
        "winners": winners,
        "server_now": now(),
        "code": code,
        "ready": len(public) >= 2 and (state["mode"] != "campus" or balanced(state)),
    }


async def draw(conn, state):
    qid = state["deck"][state["position"]]
    question = await one(
        conn,
        """select q.prompt_en,q.prompt_hi,q.prompt_hinglish,
        c.name,c.name_hi from questions q join categories c on c.slug=q.category_slug where q.id=%s""",
        qid,
    )
    snapshot = await challenges.freeze_snapshot(conn, qid)
    state.update(
        phase="live",
        position=state["position"] + 1,
        question=question,
        snapshot=str(snapshot),
        locks={},
        results={},
        deadline=(now() + timedelta(seconds=state["seconds"])).isoformat(),
    )


async def close_round(conn, state):
    # Score against this round's frozen list. No daily submissions, votes or reviews.
    index = await challenges.answer_index(conn, state["deck"][state["position"] - 1])
    for key, p in state["players"].items():
        text = state["locks"].get(key)
        match = index.match(text) if text else None
        row = None
        if match:
            row = await one(
                conn,
                """select a.canonical,a.display_hi,e.tier,e.points
                from scoring_snapshot_entries e join answers a on a.id=e.answer_id
                where e.snapshot_id=%s and e.answer_id=%s""",
                state["snapshot"],
                match.answer_id,
            )
        result = (
            {"verdict": "valid", **row}
            if row
            else {"verdict": "unlisted" if text else "timeout", "points": 0}
        )
        p["score"] += result["points"]
        state["results"][key] = result
    state.update(phase="finished" if state["position"] == ROUNDS else "reveal", deadline=None)
    state["locks"] = {}


async def locked(conn, code):
    row = await one(
        conn, "select state from private_rooms where code=%s and expires_at>now() for update", code
    )
    if not row:
        raise GameError("missing", "Room not found or expired.", 404)
    return row["state"]


async def save(conn, code, state):
    await conn.execute("update private_rooms set state=%s where code=%s", (Jsonb(state), code))


def expired(state):
    return state["phase"] == "live" and now() >= datetime.fromisoformat(state["deadline"])


def member(state, uid):
    if uid not in present(state):
        raise GameError("outside", "Join this private room first.", 403)


@router.post("", dependencies=[limit("room-create", 12)])
async def create(body: Create, user: User):
    uid = str(user["id"])
    label = accounts.clean_name(body.label) if body.mode == "campus" else ""
    state = {
        "mode": body.mode,
        "label": label,
        "host": uid,
        "players": {uid: seat(user, body.name, 1)},
        "phase": "lobby",
        "position": 0,
        "deadline": None,
        "locks": {},
        "results": {},
        "question": None,
        "seconds": 20 if body.mode == "muqabla" else 30,
    }
    async with transaction() as conn:
        await conn.execute("delete from private_rooms where expires_at<=now()")
        while True:
            code = "".join(secrets.choice(ALPHABET) for _ in range(16))
            row = await one(
                conn,
                "insert into private_rooms(code,state) values(%s,%s) "
                "on conflict do nothing returning code",
                code,
                Jsonb(state),
            )
            if row:
                return view(code, state, uid)


@router.get("/{code}", dependencies=[limit("room-read", 180)])
async def poll(code: str, user: User):
    uid = str(user["id"])
    async with transaction() as conn:
        state = await locked(conn, code)
        member(state, uid)
        if expired(state):
            await close_round(conn, state)
            await save(conn, code, state)
        return view(code, state, uid)


@router.post("/{code}", dependencies=[limit("room-action", 90)])
async def command(code: str, body: Command, user: User):
    uid = str(user["id"])
    action = body.action
    async with transaction() as conn:
        state = await locked(conn, code)
        players = state["players"]
        if state["mode"] != body.mode:
            raise GameError("wrong_mode", "Use the matching game mode.", 409)
        if action == "join" and uid not in present(state):
            if state["phase"] != "lobby" or len(players) >= (2 if body.mode == "muqabla" else 8):
                raise GameError("closed", "Room full or already started.", 409)
            number = max((p["seat"] for p in players.values()), default=0) + 1
            players[uid] = seat(user, body.name, number)
        member(state, uid)
        if action in ("start", "next") and state["host"] != uid:
            raise GameError("host", "Host only.", 403)
        timed_out = expired(state)
        if timed_out:
            await close_round(conn, state)
        if action == "leave":
            if state["phase"] == "lobby":
                del players[uid]
            else:
                players[uid]["left"] = True
            active = present(state)
            if not active:
                await conn.execute("delete from private_rooms where code=%s", (code,))
                return {"left": True}
            if uid == state["host"]:
                state["host"] = min(active, key=lambda k: players[k]["seat"])
            if state["phase"] in ("live", "reveal"):
                if len(active) < 2 or (
                    body.mode == "campus" and len({players[k]["team"] for k in active}) < 2
                ):
                    state.update(phase="closed", deadline=None, locks={}, question=None)
                elif state["phase"] == "live" and all(k in state["locks"] for k in active):
                    await close_round(conn, state)
            await save(conn, code, state)
            return {"left": True}
        if action == "team":
            if body.mode != "campus" or state["phase"] != "lobby" or not body.team:
                raise GameError("team", "Teams are locked.", 409)
            players[uid]["team"] = body.team
        if action == "start" and state["phase"] == "lobby":
            if len(players) < 2 or (body.mode == "campus" and not balanced(state)):
                raise GameError("not_ready", "Need players and equal teams.", 409)
            rows = await many(
                conn, "select id from questions where status='active' order by random() limit 10"
            )
            if len(rows) < ROUNDS:
                raise GameError("bank", "Not enough questions.", 503)
            state["deck"] = [str(r["id"]) for r in rows]
            await draw(conn, state)
        if body.position == state["position"] and not timed_out:
            if action == "next" and state["phase"] == "reveal":
                await draw(conn, state)
            elif action == "submit" and state["phase"] == "live" and uid not in state["locks"]:
                text = clean_text(body.text)
                if not text:
                    raise GameError("empty", "Type an answer.", 422)
                state["locks"][uid] = text
                if all(k in state["locks"] for k in present(state)):
                    await close_round(conn, state)
        await save(conn, code, state)
        return view(code, state, uid)
