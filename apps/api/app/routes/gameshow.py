"""Repeatable solo shows. No daily session, vote or leaderboard writes."""

from datetime import datetime, timedelta
from typing import Literal
from uuid import UUID

from fastapi import APIRouter
from fastapi.encoders import jsonable_encoder
from psycopg.types.json import Jsonb
from pydantic import BaseModel, Field

from ..clock import now
from ..config import settings
from ..db import many, one, transaction
from ..deps import User, limit
from ..engine.normalize import clean_text, exact_key
from ..engine.rarity import TIERS
from ..errors import GameError
from ..services import challenges, play

router = APIRouter(prefix="/gameshow")
TOOLS = ("ishara", "ruko", "double")
TARGETS = ("aam", "aam", "khaas", "khaas", "hatke", "hatke", "hatke", "zabardast", "zabardast", "anmol")
STEPS = len(TARGETS)


async def target(conn, state):
    # Freeze the achievable threshold before showing the question.
    requested = TARGETS[state["level"]]
    rows = await many(
        conn,
        """select distinct e.tier from scoring_snapshot_entries e
        join answers a on a.id=e.answer_id where e.snapshot_id=%s and a.active""",
        state["snapshot"],
    )
    if not rows:
        raise GameError("bank", "No accepted answers for this question.", 503)
    ceiling = max(TIERS.index(r["tier"]) for r in rows)
    return {"requested": requested, "target": TIERS[min(ceiling, TIERS.index(requested))]}


def qualifies(tier, required):
    return bool(tier and TIERS.index(tier) >= TIERS.index(required))


async def reconcile(conn, uid):
    """Upgrade earlier runs lazily. Resolve each review once under the run lock.
    A later approval honors the threshold originally shown, never repricing later turns.
    """
    runs = await many(
        conn,
        """select * from gameshow_runs where user_id=%s and
        (not (state ? 'level') or state ? 'waiting') order by id for update""",
        uid,
    )
    for run in runs:
        state = run["state"]
        dirty = False
        if "level" not in state:
            dirty = True
            state["level"] = 0
            for a in state["answered"]:
                goal = TARGETS[state["level"]]
                a.update(target=goal, requested=goal, advanced=qualifies(a["tier"], goal))
                state["level"] += int(a["advanced"])
            if state["live"]:
                state["live"].update(await target(conn, state))
            elif state["reveal"]:
                a = state["answered"][-1]
                state["reveal"].update(a, checkpoint=a["advanced"] and state["level"] in (3, 7))
        for key, item in list(state.get("waiting", {}).items()):
            review = await one(
                conn, "select status,answer_id from answer_reviews where id=%s", item["id"]
            )
            if not review or review["status"] == "pending":
                continue
            dirty = True
            a = state["answered"][int(key) - 1]
            a["verdict"] = "invalid"
            details = {}
            if review["status"] == "approved":
                aid = review["answer_id"]
                entry = await play.score_for(conn, item["snapshot"], aid)
                tier = entry["tier"]
                mult = await multiplier_for(conn, tier, item["doubled"])
                a.update(
                    verdict="valid",
                    tier=tier,
                    points=entry["points"] * mult,
                    advanced=qualifies(tier, a["target"]),
                )
                state["level"] += int(a["advanced"])
                run["score"] += a["points"]
                details = await one(
                    conn,
                    "select canonical,display_hi as canonical_hi,fun_fact from answers where id=%s",
                    aid,
                )
                details.update(
                    base_points=entry["points"],
                    multiplier=mult,
                    share=float(entry["share"]),
                    provisional=entry["provisional"],
                    reaction="Kya baat hai!",
                )
            reveal = state["reveal"]
            if reveal:
                reveal["total"] = run["score"]
                if reveal["position"] == int(key):
                    reveal.update(a, **details, checkpoint=a["advanced"] and state["level"] in (3, 7))
            del state["waiting"][key]
            if not state["waiting"]:
                del state["waiting"]
        if dirty:
            await save(conn, run)


async def multiplier_for(conn, tier, doubled):
    if tier and doubled:
        rule = (await one(conn, "select config from lifelines where slug='double'"))["config"]
        if qualifies(tier, rule["min_tier"]):
            return rule["multiplier"]
    return 1


class Move(BaseModel):
    action: Literal["next", "submit", "ishara", "ruko", "double"]
    position: int = Field(ge=1, le=STEPS)
    text: str = Field(default="", max_length=400)


async def view(conn, uid, run):
    stats = await one(
        conn,
        """
        select count(*) as completed, coalesce(max(score),0) as best,
        coalesce(max((state->>'level')::int),0) as best_level
        from gameshow_runs where user_id=%s and finished_at is not null""",
        uid,
    )
    if not run:
        return {**stats, "game": None}
    state = run["state"]
    return {
        **stats,
        "game": {
            "id": run["id"],
            "number": stats["completed"] + int(not run["finished_at"]),
            "status": "completed" if run["finished_at"] else "active",
            "score": run["score"],
            "level": state["level"],
            "targets": TARGETS,
            "rank": await play._rank(conn, run["score"]),
            "seconds": 30,
            "checkpoints": [3, 7],
            "total_questions": STEPS,
            "live": state["live"],
            "answered": state["answered"],
            "reveal": state["reveal"],
            "server_now": now(),
            "share_code": None,
            "lifelines": [
                {"slug": s, "used": s in state["used"], "position": state["used"].get(s)} for s in TOOLS
            ],
        },
    }


async def serve(conn, state):
    pos = len(state["answered"]) + 1
    qid = state["deck"][pos - 1]
    q = await one(
        conn,
        """
        select q.prompt_en,q.prompt_hi,q.prompt_hinglish,q.category_slug as category,
        c.name as category_name,c.name_hi as category_name_hi,q.difficulty
        from questions q join categories c on c.slug=q.category_slug where q.id=%s""",
        qid,
    )
    state["snapshot"] = str(await challenges.freeze_snapshot(conn, qid))
    start = now() + timedelta(seconds=settings().lead_in_seconds)
    state["live"] = {
        **q,
        **await target(conn, state),
        "position": pos,
        "attempt": 1,
        "effects": {},
        "starts_at": start.isoformat(),
        "deadline_at": (start + timedelta(seconds=30)).isoformat(),
        "call_ends_at": None,
        "doubled": False,
    }
    state["reveal"] = None


async def record(conn, run, text, at):
    state = run["state"]
    live = state["live"]
    pos = live["position"]
    snap = state["snapshot"]
    qid = state["deck"][pos - 1]
    answer_id = None
    verdict = "timeout"
    if text:
        question = await one(conn, "select id as question_id,allow_ai from questions where id=%s", qid)
        judged = await play._judge_known(conn, question, text)
        if judged:
            verdict = judged["verdict"]
            answer_id = judged["answer_id"]
        else:
            review = await one(
                conn,
                """insert into answer_reviews(question_id,normalized,sample_text)
                values(%s,%s,%s) on conflict(question_id,normalized)
                do update set times_seen=answer_reviews.times_seen+1 returning id,status,answer_id""",
                qid,
                exact_key(text),
                text,
            )
            verdict = {"approved": "valid", "rejected": "invalid", "pending": "pending"}[
                review["status"]
            ]
            if verdict == "pending":
                state.setdefault("waiting", {})[str(pos)] = {
                    "id": str(review["id"]),
                    "snapshot": snap,
                    "doubled": live["doubled"],
                }
            elif verdict == "valid":
                answer_id = review["answer_id"]
    entry = await play.score_for(conn, snap, answer_id) if answer_id else {}
    tier = entry.get("tier")
    multiplier = await multiplier_for(conn, tier, live["doubled"])
    advanced = qualifies(tier, live["target"])
    state["level"] += int(advanced)
    base = entry.get("points", 0)
    score = base * multiplier
    run["score"] += score
    info = await one(conn, "select basis, real_players from scoring_snapshots where id=%s", snap)
    answer = (
        await one(
            conn,
            "select canonical,display_hi as canonical_hi,fun_fact from answers where id=%s",
            answer_id,
        )
        if answer_id
        else {"canonical": None, "canonical_hi": None, "fun_fact": None}
    )
    examples = await many(
        conn,
        """select a.canonical as name,a.display_hi as name_hi,e.share::float,e.tier
        from scoring_snapshot_entries e join answers a on a.id=e.answer_id
        where e.snapshot_id=%s and not e.provisional order by e.share desc,a.canonical""",
        snap,
    )
    summary = {
        "advanced": advanced,
        "target": live["target"],
        "requested": live["requested"],
        "position": pos,
        "tier": tier,
        "verdict": "valid" if answer_id else verdict,
        "points": score,
    }
    state["answered"].append(summary)
    state["reveal"] = {
        **summary,
        **info,
        **answer,
        "answer": text,
        "base_points": base,
        "doubled": live["doubled"],
        "multiplier": multiplier,
        "total": run["score"],
        "share": float(entry["share"]) if answer_id else None,
        "provisional": entry.get("provisional", False),
        "answer_ms": max(
            0, int((at - datetime.fromisoformat(live["starts_at"])).total_seconds() * 1000)
        ),
        "popular": examples[:3],
        "rare": examples[3:][::-1][:3],
        "rank_up": None,
        "reaction": "Kya baat hai!" if answer_id else "Agli baar!",
        "checkpoint": advanced and state["level"] in (3, 7),
        "last": pos == STEPS,
    }
    state["live"] = None
    if pos == STEPS:
        run["finished_at"] = at


async def save(conn, run):
    await conn.execute(
        "update gameshow_runs set score=%s,state=%s,finished_at=%s where id=%s",
        (run["score"], Jsonb(jsonable_encoder(run["state"])), run["finished_at"], run["id"]),
    )


async def settle(conn, run, at):
    live = run["state"]["live"]
    if live and at > datetime.fromisoformat(live["deadline_at"]) + timedelta(
        seconds=settings().network_grace_seconds
    ):
        await record(conn, run, "", at)
        await save(conn, run)
        return True
    return False


@router.get("")
async def current(user: User):
    async with transaction() as conn:
        await reconcile(conn, user["id"])
        run = await one(
            conn,
            "select * from gameshow_runs where user_id=%s order by started_at desc limit 1 for update",
            user["id"],
        )
        if run:
            await settle(conn, run, now())
        return await view(conn, user["id"], run)


@router.post("/start", dependencies=[limit("gameshow-start", 12)])
async def start(user: User):
    async with transaction() as conn:
        await reconcile(conn, user["id"])
        uid = user["id"]
        await one(conn, "select id from users where id=%s for update", uid)
        run = await one(
            conn, "select * from gameshow_runs where user_id=%s and finished_at is null for update", uid
        )
        if run:
            await settle(conn, run, now())
            return await view(conn, uid, run)
        # Take 3 easy, 4 medium and 3 hard. Fill shortages from the other bands.
        rows = await many(
            conn,
            """with pool as (
            select id,difficulty,row_number() over (partition by difficulty order by random()) n
            from questions where status='active')
            select id,difficulty from pool
            order by (n <= case difficulty when 2 then 4 else 3 end) desc,random() limit 10""",
        )
        if len(rows) < STEPS:
            raise GameError("bank", "The stage needs more questions.", 503)
        state = {
            "deck": [str(r["id"]) for r in sorted(rows, key=lambda r: r["difficulty"])],
            "used": {},
            "answered": [],
            "level": 0,
        }
        await serve(conn, state)
        run = await one(
            conn,
            "insert into gameshow_runs(user_id,state) values(%s,%s) returning *",
            uid,
            Jsonb(state),
        )
        return await view(conn, uid, run)


@router.post("/{run_id}", dependencies=[limit("gameshow-move", 100)])
async def move(run_id: UUID, body: Move, user: User):
    at = now()
    async with transaction() as conn:
        await reconcile(conn, user["id"])
        uid = user["id"]
        run = await one(
            conn, "select * from gameshow_runs where id=%s and user_id=%s for update", run_id, uid
        )
        if not run:
            raise GameError("missing", "Show not found.", 404)
        state = run["state"]
        live = state["live"]
        action = body.action
        # Retries and out-of-date tabs can only see the latest state.
        if run["finished_at"] or await settle(conn, run, at):
            return await view(conn, uid, run)
        if action == "next":
            if not live and len(state["answered"]) == body.position:
                await serve(conn, state)
        elif live and live["position"] == body.position:
            deadline = datetime.fromisoformat(live["deadline_at"])
            if at < datetime.fromisoformat(live["starts_at"]):
                raise GameError("early", "Wait for the timer.")
            if action == "submit":
                text = clean_text(body.text)
                if not text and at < deadline - timedelta(milliseconds=250):
                    raise GameError("empty", "Enter an answer.")
                await record(conn, run, text, at)
            elif action not in state["used"] and at < deadline:
                state["used"][action] = body.position
                effect = {}
                if action == "ruko":
                    seconds = (await one(conn, "select config from lifelines where slug='ruko'"))[
                        "config"
                    ]["seconds"]
                    live["deadline_at"] = (deadline + timedelta(seconds=seconds)).isoformat()
                    effect = {"seconds": seconds}
                elif action == "ishara":
                    effect = await one(
                        conn, "select hint from questions where id=%s", state["deck"][body.position - 1]
                    )
                else:
                    live["doubled"] = True
                live["effects"][action] = effect
        await save(conn, run)
        return await view(conn, uid, run)
