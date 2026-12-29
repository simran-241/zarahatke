"""The game itself. Every state change happens under a row lock on the game session."""

import secrets
from datetime import timedelta

from psycopg.types.json import Jsonb

from ..clock import day_end, now, today
from ..config import settings
from ..db import many, one, transaction
from ..engine.ai import Validator, Verdict
from ..engine.normalize import clean_text, exact_key
from ..engine.rarity import TIERS
from ..errors import GameError
from . import challenges, progress
from .reactions import reaction

FINISH_GRACE = timedelta(minutes=30)
_CODE = "23456789abcdefghjkmnpqrstuvwxyz"


def _code(length: int) -> str:
    return "".join(secrets.choice(_CODE) for _ in range(length))


# --- starting ---------------------------------------------------------------

async def start_daily(conn, user: dict, lifelines: list[str]) -> str:
    mode = await one(conn, "select config from game_modes where slug = 'daily' and available")
    if not mode:
        raise GameError("mode_off", "Yeh khel abhi band hai.", 404)
    challenge = await challenges.ensure_daily(conn)
    existing = await one(
        conn, "select id from game_sessions where user_id = %s and challenge_id = %s",
        user["id"], challenge["id"],
    )
    if existing:
        return existing["id"]
    known = {r["slug"] for r in await many(conn, "select slug from lifelines where active")}
    chosen = set(lifelines)
    if len(lifelines) != mode["config"]["lifelines"] or len(chosen) != len(lifelines) \
            or not chosen <= known:
        raise GameError("pick_lifelines", "Teen alag lifelines chuno.", 422)
    session = await one(
        conn,
        "insert into game_sessions (user_id, mode_slug, challenge_id, total_questions, "
        "share_code, expires_at) values (%s, 'daily', %s, %s, %s, %s) "
        "on conflict (user_id, challenge_id) where challenge_id is not null do nothing "
        "returning id",
        user["id"], challenge["id"], mode["config"]["questions"], _code(8),
        day_end(challenge["play_date"]) + FINISH_GRACE,
    )
    if not session:  # a second tab won the race
        return (await one(
            conn, "select id from game_sessions where user_id = %s and challenge_id = %s",
            user["id"], challenge["id"]))["id"]
    for slug in lifelines:
        await conn.execute(
            "insert into session_lifelines (session_id, lifeline_slug) values (%s, %s)",
            (session["id"], slug),
        )
    return session["id"]


async def locked(conn, session_id, user: dict) -> dict:
    session = await one(
        conn,
        "select s.*, m.config as mode, c.number, c.play_date from game_sessions s "
        "join game_modes m on m.slug = s.mode_slug "
        "left join daily_challenges c on c.id = s.challenge_id "
        "where s.id = %s and s.user_id = %s for update of s",
        session_id, user["id"],
    )
    if not session:
        raise GameError("no_session", "Yeh game nahi mila.", 404)
    await _settle(conn, session, user)
    return session


async def _live(conn, session_id) -> dict | None:
    return await one(
        conn, "select * from session_questions where session_id = %s and state = 'live'",
        session_id,
    )


def _is_late(question: dict, at) -> bool:
    grace = timedelta(seconds=settings().network_grace_seconds)
    return at > question["deadline_at"] + grace


async def _settle(conn, session: dict, user: dict) -> None:
    """Apply everything the clock already decided."""
    if session["status"] != "active":
        return
    question = await _live(conn, session["id"])
    if question and _is_late(question, now()):
        await _record(conn, session, user, question, "", "timeout", None)
    if session["status"] == "active" and now() > session["expires_at"]:
        await _finish(conn, session, user, "expired")


# --- turns --------------------------------------------------------------------

async def next_question(conn, session: dict) -> None:
    if session["status"] != "active" or await _live(conn, session["id"]):
        return
    done = (await one(
        conn, "select count(*) as n from submissions where session_id = %s", session["id"]))["n"]
    row = await one(
        conn,
        "select question_id, snapshot_id, round_type from daily_challenge_questions "
        "where challenge_id = %s and role = 'main' and position = %s",
        session["challenge_id"], done + 1,
    )
    await _serve(conn, session, row, done + 1, 1)


async def _serve(conn, session: dict, row: dict, position: int, attempt: int) -> None:
    starts = now() + timedelta(seconds=settings().lead_in_seconds)
    await conn.execute(
        "insert into session_questions (session_id, position, attempt, question_id, snapshot_id, "
        "round_type, starts_at, deadline_at) values (%s, %s, %s, %s, %s, %s, %s, %s)",
        (session["id"], position, attempt, row["question_id"], row["snapshot_id"],
         row["round_type"], starts, starts + timedelta(seconds=session["mode"]["seconds"])),
    )


async def submit(session_id, user: dict, position: int, raw: str, validator: Validator) -> dict:
    """Judge first, lock second: a slow AI call must never hold a row lock."""
    arrived = now()
    text = clean_text(raw)
    async with transaction() as conn:
        question = await one(
            conn,
            "select sq.*, q.prompt_en, q.validation_rule, q.allow_ai from session_questions sq "
            "join questions q on q.id = sq.question_id join game_sessions s on s.id = sq.session_id "
            "where sq.session_id = %s and s.user_id = %s and sq.state = 'live'",
            session_id, user["id"],
        )
        judged = None
        if question and question["position"] == position and text and not _is_late(question, arrived):
            if arrived < question["starts_at"] - timedelta(seconds=0.5):
                raise GameError("too_early", "Pehle sawaal toh padh lo!", 409)
            judged = await _judge_known(conn, question, text)
    if judged is None and question and text and question["position"] == position \
            and not _is_late(question, arrived):
        judged = await _judge_unknown(question, text, validator)

    async with transaction() as conn:
        session = await one(
            conn,
            "select s.*, m.config as mode, c.number, c.play_date from game_sessions s "
            "join game_modes m on m.slug = s.mode_slug "
            "left join daily_challenges c on c.id = s.challenge_id "
            "where s.id = %s and s.user_id = %s for update of s",
            session_id, user["id"],
        )
        if not session:
            raise GameError("no_session", "Yeh game nahi mila.", 404)
        done = await one(
            conn, "select 1 from submissions where session_id = %s and position = %s",
            session_id, position,
        )
        if done:  # retry, double tap or second tab: the first answer stands
            return await view(conn, session, user, reveal=position)
        live = await _live(conn, session_id)
        if not live or live["position"] != position:
            raise GameError("not_live", "Yeh sawaal abhi chalu nahi hai.", 409)
        if _is_late(live, arrived):
            await _record(conn, session, user, live, text, "timeout", None)
        elif not text:
            if arrived < live["deadline_at"]:
                raise GameError("empty", "Kuch toh likho!", 422)
            await _record(conn, session, user, live, "", "timeout", None)
        elif question is None or live["id"] != question["id"]:
            raise GameError("not_live", "Sawaal badal gaya hai.", 409)
        else:
            await _record(conn, session, user, live, text, judged["verdict"], judged, arrived)
        return await view(conn, session, user, reveal=position)


async def _judge_known(conn, question: dict, text: str) -> dict | None:
    index = await challenges.answer_index(conn, question["question_id"])
    if match := index.match(text):
        return {"verdict": "valid", "answer_id": match.answer_id, "by": match.matched_by,
                "confidence": match.confidence}
    rejected = await one(
        conn, "select 1 from rejected_answers where question_id = %s and normalized = %s",
        question["question_id"], exact_key(text),
    )
    if rejected or not question["allow_ai"] or not exact_key(text):
        return {"verdict": "invalid", "answer_id": None, "by": "list", "confidence": 1}
    return None


async def _judge_unknown(question: dict, text: str, validator: Validator) -> dict:
    async with transaction() as conn:
        known = [r["canonical"] for r in await many(
            conn, "select canonical from answers where question_id = %s and active "
            "order by seed_weight desc", question["question_id"])]
    ai: Verdict = await validator.check(
        question["prompt_en"], question["validation_rule"], known, text)
    sure = ai.confidence >= settings().ai_min_confidence
    verdict = ai.verdict if sure and ai.verdict in ("valid", "invalid") else "pending"
    return {"verdict": verdict, "answer_id": None, "by": "ai" if verdict != "pending" else None,
            "confidence": ai.confidence, "ai": ai}


async def add_answer(conn, question_id, text: str, canonical: str | None, source: str) -> str:
    """Accept a new spelling or a new answer. Returns the answer it now belongs to."""
    name = clean_text(canonical or text)
    index = await challenges.answer_index(conn, question_id)
    answer_id = index.exact.get(exact_key(name))
    if not answer_id:
        answer_id = (await one(
            conn,
            "insert into answers (question_id, canonical, normalized, source) "
            "values (%s, %s, %s, %s) on conflict (question_id, normalized) "
            "do update set active = true returning id",
            question_id, name, exact_key(name), source,
        ))["id"]
    if exact_key(text) != exact_key(name):
        await conn.execute(
            "insert into answer_aliases (question_id, answer_id, alias, normalized, source) "
            "values (%s, %s, %s, %s, %s) on conflict do nothing",
            (question_id, answer_id, text, exact_key(text), source),
        )
    return answer_id


async def score_for(conn, snapshot_id, answer_id) -> dict:
    """The frozen score of an answer; unseen valid answers join the snapshot provisionally."""
    entry = await one(
        conn, "select * from scoring_snapshot_entries where snapshot_id = %s and answer_id = %s",
        snapshot_id, answer_id,
    )
    if entry:
        return entry
    _, config = await challenges.scoring_config(conn)
    tier, points, share = config.provisional()
    return await one(
        conn,
        "insert into scoring_snapshot_entries values (%s, %s, %s, %s, %s, true) "
        "on conflict (snapshot_id, answer_id) do update set points = excluded.points returning *",
        snapshot_id, answer_id, share, tier, points,
    )


async def _record(conn, session: dict, user: dict, question: dict, text: str, verdict: str,
                  judged: dict | None, arrived=None) -> None:
    key = exact_key(text)
    answer_id = judged["answer_id"] if judged else None
    if judged and (ai := judged.get("ai")):
        if verdict == "valid":
            answer_id = await add_answer(conn, question["question_id"], text, ai.canonical, "ai")
        await conn.execute(
            "insert into answer_reviews (question_id, normalized, sample_text, ai_verdict, "
            "ai_confidence, ai_reason, answer_id) values (%s, %s, %s, %s, %s, %s, %s) "
            "on conflict (question_id, normalized) do update set "
            "times_seen = answer_reviews.times_seen + 1",
            (question["question_id"], key, text, ai.verdict, ai.confidence, ai.reason, answer_id),
        )

    tier = share = None
    base = points = 0
    multiplier, provisional = 1, False
    if verdict == "valid":
        entry = await score_for(conn, question["snapshot_id"], answer_id)
        tier, share, base = entry["tier"], entry["share"], entry["points"]
        provisional = entry["provisional"]
        if question["doubled"]:
            rule = (await one(
                conn, "select config from lifelines where slug = 'double'"))["config"]
            if TIERS.index(tier) >= TIERS.index(rule["min_tier"]):
                multiplier = rule["multiplier"]
        points = base * multiplier

    limit_ms = int((question["deadline_at"] - question["starts_at"]).total_seconds() * 1000)
    spent = int((arrived - question["starts_at"]).total_seconds() * 1000) if arrived else limit_ms
    answer_ms = max(0, min(spent, limit_ms))
    await conn.execute(
        "insert into submissions (session_question_id, session_id, user_id, question_id, position, "
        "raw_text, normalized, answer_id, verdict, matched_by, confidence, tier, share, "
        "base_points, multiplier, points, provisional, answer_ms) "
        "values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
        (question["id"], session["id"], user["id"], question["question_id"], question["position"],
         text, key, answer_id, verdict, judged and judged["by"], judged and judged["confidence"],
         tier, share, base, multiplier, points, provisional, answer_ms),
    )
    await conn.execute(
        "update session_questions set state = %s where id = %s",
        ("timeout" if verdict == "timeout" else "answered", question["id"]),
    )
    if verdict != "timeout":
        await conn.execute(
            "insert into answer_votes (question_id, user_id, answer_id) values (%s, %s, %s) "
            "on conflict do nothing", (question["question_id"], user["id"], answer_id),
        )

    session["score"] += points
    session["answer_ms"] += answer_ms
    if question["position"] in session["mode"]["checkpoints"]:
        session["banked_score"] = session["score"]
    await conn.execute(
        "update game_sessions set score = %s, banked_score = %s, answer_ms = %s where id = %s",
        (session["score"], session["banked_score"], session["answer_ms"], session["id"]),
    )
    if question["position"] >= session["total_questions"]:
        await _finish(conn, session, user, "completed")


async def _finish(conn, session: dict, user: dict, status: str) -> None:
    if status == "completed":
        session["banked_score"] = session["score"]
    else:
        session["score"] = session["banked_score"]
        await conn.execute(
            "update session_questions set state = 'timeout' where session_id = %s and state = 'live'",
            (session["id"],),
        )
    session["status"], session["finished_at"] = status, now()
    await conn.execute(
        "update game_sessions set status = %s, score = %s, banked_score = %s, finished_at = %s "
        "where id = %s",
        (status, session["score"], session["banked_score"], session["finished_at"], session["id"]),
    )
    await progress.on_finish(conn, session, user)


async def leave(conn, session: dict, user: dict) -> None:
    if session["status"] == "active":
        await _finish(conn, session, user, "left")


async def settle_abandoned(conn) -> None:
    """Close games whose day has ended, so their banked points reach the leaderboards."""
    rows = await many(
        conn,
        "select s.id as sid, u.* from game_sessions s join users u on u.id = s.user_id "
        "where s.status = 'active' and s.expires_at < now() "
        "order by s.expires_at limit 200 for update of s skip locked",
    )
    for row in rows:
        await locked(conn, row["sid"], row)


# --- lifelines ------------------------------------------------------------------

async def use_lifeline(conn, session: dict, user: dict, slug: str) -> None:
    question = await _live(conn, session["id"])
    if session["status"] != "active" or not question:
        raise GameError("not_live", "Lifeline sirf sawaal ke dauraan chalegi.", 409)
    if now() > question["deadline_at"]:
        raise GameError("too_late", "Time nikal gaya!", 409)
    lifeline = await one(
        conn,
        "select sl.used_at, l.config from session_lifelines sl "
        "join lifelines l on l.slug = sl.lifeline_slug "
        "where sl.session_id = %s and sl.lifeline_slug = %s", session["id"], slug,
    )
    if not lifeline:
        raise GameError("not_picked", "Yeh lifeline tumne chuni nahi thi.", 409)
    if lifeline["used_at"]:
        raise GameError("used", "Yeh lifeline use ho chuki hai.", 409)
    payload = await _EFFECTS[slug](conn, session, question, lifeline["config"])
    await conn.execute(
        "update session_lifelines set used_at = now(), position = %s, payload = %s "
        "where session_id = %s and lifeline_slug = %s",
        (question["position"], Jsonb(payload), session["id"], slug),
    )


async def _janta(conn, session, question, config) -> dict:
    snap = await one(conn, "select basis from scoring_snapshots where id = %s",
                     question["snapshot_id"])
    rows = await many(
        conn,
        "select a.canonical as name, a.display_hi as name_hi, e.share::float, e.tier "
        "from scoring_snapshot_entries e join answers a on a.id = e.answer_id "
        "where e.snapshot_id = %s order by e.share desc, a.canonical limit %s",
        question["snapshot_id"], config["answers"],
    )
    return {"answers": rows, "basis": snap["basis"]}


async def _dost(conn, session, question, config) -> dict:
    token, ends = _code(16), now() + timedelta(seconds=config["seconds"])
    await conn.execute(
        "insert into friend_calls (token, session_question_id, expires_at) values (%s, %s, %s)",
        (token, question["id"], ends),
    )
    await conn.execute(
        "update session_questions set call_ends_at = %s, deadline_at = deadline_at + %s "
        "where id = %s", (ends, timedelta(seconds=config["seconds"]), question["id"]),
    )
    return {"token": token}


async def _ishara(conn, session, question, config) -> dict:
    row = await one(conn, "select hint from questions where id = %s", question["question_id"])
    return {"hint": row["hint"]}


async def _palat(conn, session, question, config) -> dict:
    row = await one(
        conn,
        "select dq.question_id, dq.snapshot_id, dq.round_type from daily_challenge_questions dq "
        "join questions q on q.id = dq.question_id "
        "where dq.challenge_id = %s and dq.role = 'swap' and q.status = 'active' "
        "order by dq.position limit 1", session["challenge_id"],
    )
    if not row:
        raise GameError("no_swap", "Badalne ke liye sawaal nahi hai.", 409)
    await conn.execute(
        "update session_questions set state = 'swapped' where id = %s", (question["id"],))
    await _serve(conn, session, row, question["position"], question["attempt"] + 1)
    return {}


async def _ruko(conn, session, question, config) -> dict:
    await conn.execute(
        "update session_questions set deadline_at = deadline_at + %s where id = %s",
        (timedelta(seconds=config["seconds"]), question["id"]),
    )
    return {"seconds": config["seconds"]}


async def _double(conn, session, question, config) -> dict:
    await conn.execute(
        "update session_questions set doubled = true where id = %s", (question["id"],))
    return {}


_EFFECTS = {"janta": _janta, "dost": _dost, "ishara": _ishara, "palat": _palat, "ruko": _ruko,
            "double": _double}


async def hang_up(conn, session: dict) -> None:
    """End the call early and take back the unused call time."""
    question = await _live(conn, session["id"])
    if not question or not question["call_ends_at"]:
        return
    left = question["call_ends_at"] - now()
    if left > timedelta(0):
        await conn.execute(
            "update session_questions set call_ends_at = now(), deadline_at = deadline_at - %s "
            "where id = %s", (left, question["id"]),
        )
        await conn.execute(
            "update friend_calls set expires_at = now() where session_question_id = %s",
            (question["id"],),
        )


# --- what the player sees -----------------------------------------------------------

async def _rank(conn, score: int) -> dict:
    return await one(
        conn, "select position, slug, name, min_score from reward_ranks where min_score <= %s "
        "order by min_score desc limit 1", score,
    )


async def reveal_for(conn, session: dict, user: dict, position: int) -> dict:
    sub = await one(
        conn,
        "select sb.*, a.canonical, a.display_hi, a.fun_fact, sq.snapshot_id, sq.doubled, "
        "ss.basis, ss.real_players from submissions sb "
        "join session_questions sq on sq.id = sb.session_question_id "
        "join scoring_snapshots ss on ss.id = sq.snapshot_id "
        "left join answers a on a.id = sb.answer_id "
        "where sb.session_id = %s and sb.position = %s", session["id"], position,
    )
    entries = await many(
        conn,
        "select a.canonical as name, a.display_hi as name_hi, e.share::float, e.tier "
        "from scoring_snapshot_entries e join answers a on a.id = e.answer_id "
        "where e.snapshot_id = %s and not e.provisional order by e.share desc, a.canonical",
        sub["snapshot_id"],
    )
    popular = entries[:3]
    rare = [e for e in entries[3:] if e["name"] != sub["canonical"]][-3:][::-1]
    history = await many(
        conn, "select tier, points from submissions where session_id = %s and position <= %s "
        "order by position desc", session["id"], position,
    )
    run = 0
    for h in history:
        if h["tier"] is None or TIERS.index(h["tier"]) < TIERS.index("hatke"):
            break
        run += 1
    total = sum(h["points"] for h in history)
    before, after = await _rank(conn, total - sub["points"]), await _rank(conn, total)
    outcome = sub["tier"] if sub["verdict"] == "valid" else sub["verdict"]
    return {
        "position": position,
        "verdict": sub["verdict"],
        "tier": sub["tier"],
        "answer": sub["raw_text"],
        "canonical": sub["canonical"],
        "canonical_hi": sub["display_hi"],
        "share": float(sub["share"]) if sub["share"] is not None else None,
        "provisional": sub["provisional"],
        "basis": sub["basis"],
        "real_players": sub["real_players"],
        "base_points": sub["base_points"],
        "multiplier": sub["multiplier"],
        "doubled": sub["doubled"],
        "points": sub["points"],
        "total": total,
        "answer_ms": sub["answer_ms"],
        "popular": popular,
        "rare": rare,
        "fun_fact": sub["fun_fact"],
        "reaction": reaction(
            outcome, user["display_name"], str(sub["id"]), run=run, answer_ms=sub["answer_ms"],
            multiplier=sub["multiplier"]),
        "checkpoint": position in session["mode"]["checkpoints"],
        "rank_up": after if after["position"] > before["position"] else None,
        "last": position >= session["total_questions"],
    }


async def view(conn, session: dict, user: dict, reveal: int | None = None) -> dict:
    subs = await many(
        conn, "select position, verdict, tier, points from submissions where session_id = %s "
        "order by position", session["id"],
    )
    lifelines = await many(
        conn,
        "select sl.lifeline_slug as slug, sl.used_at is not null as used, sl.position, sl.payload "
        "from session_lifelines sl join lifelines l on l.slug = sl.lifeline_slug "
        "where sl.session_id = %s order by l.sort", session["id"],
    )
    live = await one(
        conn,
        "select sq.position, sq.attempt, sq.starts_at, sq.deadline_at, sq.call_ends_at, "
        "sq.doubled, sq.round_type, q.prompt_hinglish, q.prompt_en, q.prompt_hi, "
        "q.category_slug as category, c.name as category_name, c.name_hi as category_name_hi, "
        "q.picture from session_questions sq join questions q on q.id = sq.question_id "
        "join categories c on c.slug = q.category_slug "
        "where sq.session_id = %s and sq.state = 'live'", session["id"],
    )
    if live:
        live.pop("picture")  # no artwork exists yet, and every prompt reads well without it
        live["effects"] = {
            l["slug"]: l["payload"] or {} for l in lifelines
            if l["used"] and l["position"] == live["position"]
        }
    done = len(subs)
    # Without an explicit request, show the last reveal so that a reload lands where it left off.
    if reveal is None and not live and done and session["status"] == "active":
        reveal = done
    return {
        "id": session["id"],
        "status": session["status"],
        "number": session["number"],
        "play_date": session["play_date"],
        "total_questions": session["total_questions"],
        "seconds": session["mode"]["seconds"],
        "checkpoints": session["mode"]["checkpoints"],
        "score": session["score"],
        "banked": session["banked_score"],
        "rank": await _rank(conn, session["score"]),
        "answered": subs,
        "lifelines": [{k: l[k] for k in ("slug", "used", "position")} for l in lifelines],
        "live": live,
        "reveal": await reveal_for(conn, session, user, reveal) if reveal else None,
        "share_code": session["share_code"] if session["status"] != "active" else None,
        "server_now": now(),
        "expires_at": session["expires_at"],
    }


async def home(conn, user: dict | None) -> dict:
    challenge = await challenges.ensure_daily(conn)
    day = challenge["play_date"]
    mine = streak = None
    if user:
        mine = await one(
            conn,
            "select s.id, s.status, s.score, (select count(*) from submissions b "
            "where b.session_id = s.id) as answered from game_sessions s "
            "where s.user_id = %s and s.challenge_id = %s", user["id"], challenge["id"],
        )
        streak = await progress.streak(conn, user["id"])
    players = await one(
        conn, "select count(*) as n from game_sessions where challenge_id = %s", challenge["id"])
    return {
        "number": challenge["number"],
        "play_date": day,
        "next_at": day_end(today()),
        "server_now": now(),
        "session": mine,
        "streak": streak or {"current": 0, "longest": 0, "played_today": False},
        "players_today": players["n"],
        "leaders": (await progress.leaderboard(conn, "daily", user, limit=5))["rows"],
    }
