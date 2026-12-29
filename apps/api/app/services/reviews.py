"""People decide what neither the bank nor the AI could. Approval pays the waiting players."""

from psycopg.types.json import Jsonb

from ..db import many, one
from ..engine.rarity import TIERS
from ..errors import GameError
from . import play, progress


async def pending(conn, status: str = "pending") -> list[dict]:
    return await many(
        conn,
        "select r.id, q.external_id as question, q.prompt_en, q.validation_rule, r.sample_text, "
        "r.times_seen, r.ai_verdict, r.ai_confidence::float, r.ai_reason, r.status, r.created_at "
        "from answer_reviews r join questions q on q.id = r.question_id where r.status = %s "
        "order by r.times_seen desc, r.created_at limit 200", status,
    )


async def resolve(conn, review_id, approve: bool, canonical: str | None, actor: str) -> dict:
    review = await one(
        conn, "select * from answer_reviews where id = %s for update", review_id)
    if not review:
        raise GameError("no_review", "Review not found", 404)
    if review["status"] != "pending":
        raise GameError("resolved", "Review already resolved", 409)
    answer_id, credited = None, 0
    waiting = await many(
        conn,
        "select sb.*, sq.snapshot_id, sq.doubled from submissions sb "
        "join session_questions sq on sq.id = sb.session_question_id "
        "where sb.question_id = %s and sb.normalized = %s and sb.verdict = 'pending' "
        "for update of sb", review["question_id"], review["normalized"],
    )
    if approve:
        answer_id = await play.add_answer(
            conn, review["question_id"], review["sample_text"], canonical, "review")
        for sub in waiting:
            await _credit(conn, sub, answer_id)
            credited += 1
    else:
        await conn.execute(
            "insert into rejected_answers (question_id, normalized, source) "
            "values (%s, %s, 'review') on conflict do nothing",
            (review["question_id"], review["normalized"]),
        )
        await conn.execute(
            "update submissions set verdict = 'invalid' where question_id = %s "
            "and normalized = %s and verdict = 'pending'",
            (review["question_id"], review["normalized"]),
        )
        if review["answer_id"]:  # the AI had accepted it: stop accepting it from now on
            await conn.execute(
                "update answers set active = false where id = %s and source = 'ai'",
                (review["answer_id"],))
            await conn.execute(
                "delete from answer_aliases where question_id = %s and normalized = %s "
                "and source = 'ai'", (review["question_id"], review["normalized"]))
    status = "approved" if approve else "rejected"
    await conn.execute(
        "update answer_reviews set status = %s, answer_id = coalesce(%s, answer_id), "
        "resolved_by = %s, resolved_at = now() where id = %s",
        (status, answer_id, actor, review_id),
    )
    await conn.execute(
        "insert into audit_log (actor, action, detail) values (%s, %s, %s)",
        (actor, f"review.{status}", Jsonb({"review": str(review_id), "credited": credited})),
    )
    return {"status": status, "credited": credited}


async def _credit(conn, sub: dict, answer_id) -> None:
    entry = await play.score_for(conn, sub["snapshot_id"], answer_id)
    rule = (await one(conn, "select config from lifelines where slug = 'double'"))["config"]
    rare = TIERS.index(entry["tier"]) >= TIERS.index(rule["min_tier"])
    multiplier = rule["multiplier"] if sub["doubled"] and rare else 1
    points = entry["points"] * multiplier
    await conn.execute(
        "update submissions set verdict = 'valid', answer_id = %s, matched_by = 'review', tier = %s, "
        "share = %s, base_points = %s, multiplier = %s, points = %s, provisional = %s where id = %s",
        (answer_id, entry["tier"], entry["share"], entry["points"], multiplier, points,
         entry["provisional"], sub["id"]),
    )
    await conn.execute(
        "update answer_votes set answer_id = %s where question_id = %s and user_id = %s "
        "and answer_id is null", (answer_id, sub["question_id"], sub["user_id"]),
    )
    session = await one(
        conn,
        "select s.*, m.config as mode, c.play_date from game_sessions s "
        "join game_modes m on m.slug = s.mode_slug join daily_challenges c on c.id = s.challenge_id "
        "where s.id = %s for update of s", sub["session_id"],
    )
    done = (await one(conn, "select count(*) as n from submissions where session_id = %s",
                      session["id"]))["n"]
    passed = [c for c in session["mode"]["checkpoints"] if c <= done]
    banked = session["status"] == "completed" or bool(passed and sub["position"] <= passed[-1])
    if session["status"] in ("left", "expired") and not banked:
        return
    await conn.execute(
        "update game_sessions set score = score + %s, banked_score = banked_score + %s "
        "where id = %s", (points, points if banked else 0, session["id"]),
    )
    if session["status"] != "active":
        session["score"] += points
        await progress.add_points(conn, session, sub["user_id"], points, 0, 0)
        await progress.award(conn, session, sub["user_id"])
