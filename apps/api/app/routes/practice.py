"""Untimed practice. Only the latest drill is retained per player."""

from typing import Literal
from uuid import uuid4

from fastapi import APIRouter
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field

from ..db import many, one, transaction
from ..deps import MaybeUser, User, limit
from ..engine.normalize import clean_text
from ..errors import GameError
from ..services import challenges, play

router = APIRouter(prefix="/practice")


class Action(BaseModel):
    action: Literal["start", "submit", "skip", "next"]
    category: str = Field(default="", max_length=60)
    continuous: bool = False
    token: str = ""
    text: str = Field(default="", max_length=400)


def public(state):
    if not state:
        return None
    return {k: v for k, v in state.items() if k not in ("qid", "snapshot", "seen")}


@router.get("")
async def load(user: MaybeUser):
    async with transaction() as conn:
        row = (
            await one(conn, "select state from practice_drills where user_id=%s", user["id"])
            if user
            else None
        )
        cats = await many(
            conn,
            """select slug,name,name_hi from categories c where exists
            (select 1 from questions where category_slug=c.slug and status='active') order by sort""",
        )
        return {"categories": cats, "drill": public(row and row["state"])}


async def draw(conn, state):
    category = state["category"]
    pool = await many(
        conn,
        """select q.id::text as id,q.prompt_en,q.prompt_hi,q.prompt_hinglish,
        c.name,c.name_hi from questions q join categories c on c.slug=q.category_slug
        where q.status='active' and (%s='' or q.category_slug=%s) order by random()""",
        category,
        category,
    )
    if not pool:
        raise GameError("empty", "No questions in this category.", 404)
    if len(state["seen"]) >= len(pool):
        state["seen"] = []
    question = next(
        (q for q in pool if q["id"] not in state["seen"] and q["id"] != state.get("qid")), pool[0]
    )
    qid = question.pop("id")
    state["seen"].append(qid)
    state.update(
        token=str(uuid4()),
        qid=qid,
        snapshot=str(await challenges.freeze_snapshot(conn, qid)),
        question=question,
        result=None,
        position=state["position"] + 1,
    )


@router.post("", dependencies=[limit("practice", 100)])
async def practice(body: Action, user: User):
    async with transaction() as conn:
        uid = user["id"]
        await one(conn, "select id from users where id=%s for update", uid)
        row = await one(conn, "select state from practice_drills where user_id=%s", uid)
        state = row and row["state"]
        if body.action == "start":
            state = {
                "category": body.category,
                "continuous": body.continuous,
                "position": 0,
                "seen": [],
                "correct": 0,
            }
            await draw(conn, state)
        elif not state or state["token"] != body.token:
            raise GameError("stale", "Reload to resume the latest question.", 409)
        elif body.action == "next":
            if state["result"] and (state["continuous"] or state["position"] < 5):
                await draw(conn, state)
        elif not state["result"]:
            text = clean_text(body.text) if body.action == "submit" else ""
            index = await challenges.answer_index(conn, state["qid"])
            match = index.match(text) if text else None
            result = {"answer": text, "tier": None}
            if match:
                entry = await play.score_for(conn, state["snapshot"], match.answer_id)
                result.update(
                    await one(
                        conn, "select canonical,display_hi from answers where id=%s", match.answer_id
                    )
                )
                result.update(
                    tier=entry["tier"], share=float(entry["share"]), provisional=entry["provisional"]
                )
                state["correct"] += 1
            result["examples"] = await many(
                conn,
                """select a.canonical,a.display_hi,e.tier
                from scoring_snapshot_entries e join answers a on a.id=e.answer_id
                where e.snapshot_id=%s and not e.provisional order by e.share,a.canonical limit 3""",
                state["snapshot"],
            )
            state["result"] = result
        await conn.execute(
            """insert into practice_drills(user_id,state) values(%s,%s)
            on conflict(user_id) do update set state=excluded.state""",
            (uid, Jsonb(state)),
        )
        return public(state)
