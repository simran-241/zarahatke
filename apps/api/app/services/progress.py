"""Streaks, leaderboards, achievements, statistics and results."""

from datetime import timedelta

from ..clock import day_end, now, today, week_of
from ..db import many, one
from ..engine.rarity import TIERS
from ..errors import GameError


async def streak(conn, user_id) -> dict:
    row = await one(conn, "select * from streaks where user_id = %s", user_id)
    if not row:
        return {"current": 0, "longest": 0, "played_today": False}
    alive = row["last_play_date"] and row["last_play_date"] >= today() - timedelta(days=1)
    return {
        "current": row["current"] if alive else 0,
        "longest": row["longest"],
        "played_today": row["last_play_date"] == today(),
    }


async def add_points(conn, session: dict, user_id, points: int, answer_ms: int, games: int) -> None:
    day = session["play_date"]
    for board, period in (("daily", day.isoformat()), ("weekly", week_of(day)), ("alltime", "all")):
        await conn.execute(
            "insert into leaderboard_entries (board, period, user_id, score, answer_ms, games) "
            "values (%s, %s, %s, %s, %s, %s) on conflict (board, period, user_id) do update set "
            "score = leaderboard_entries.score + excluded.score, "
            "answer_ms = leaderboard_entries.answer_ms + excluded.answer_ms, "
            "games = leaderboard_entries.games + excluded.games, updated_at = now()",
            (board, period, user_id, points, answer_ms, games),
        )


async def on_finish(conn, session: dict, user: dict) -> None:
    await add_points(conn, session, user["id"], session["score"], session["answer_ms"], 1)
    if session["status"] == "completed":
        day = session["play_date"]
        await conn.execute(
            "insert into streaks (user_id, current, longest, last_play_date) values (%s, 1, 1, %s) "
            "on conflict (user_id) do update set "
            "current = case when streaks.last_play_date = excluded.last_play_date "
            "    then streaks.current "
            "  when streaks.last_play_date = excluded.last_play_date - 1 then streaks.current + 1 "
            "  else 1 end, "
            "longest = greatest(streaks.longest, case when streaks.last_play_date = "
            "  excluded.last_play_date - 1 then streaks.current + 1 else 1 end), "
            "last_play_date = greatest(streaks.last_play_date, excluded.last_play_date)",
            (user["id"], day),
        )
    await award(conn, session, user["id"])


async def award(conn, session: dict, user_id) -> None:
    subs = await many(
        conn, "select verdict, tier, multiplier from submissions where session_id = %s "
        "order by position", session["id"],
    )
    used = (await one(
        conn, "select count(used_at) as n from session_lifelines where session_id = %s",
        session["id"]))["n"]
    days = (await streak(conn, user_id))["longest"]
    top = (await one(conn, "select max(min_score) as n from reward_ranks"))["n"]
    levels = [TIERS.index(s["tier"]) if s["tier"] else -1 for s in subs]
    hatke = TIERS.index("hatke")
    run = best_run = 0
    for level in levels:
        run = run + 1 if level >= hatke else 0
        best_run = max(best_run, run)
    completed = session["status"] == "completed"
    earned = {
        "pehla-show": completed,
        "sahi-jawab": completed and all(s["verdict"] == "valid" for s in subs),
        "zara-hatke": max(levels, default=-1) >= hatke,
        "anmol-ratan": TIERS.index("anmol") in levels,
        "lakhon-mein-ek": TIERS.index("lakhon") in levels,
        "aam-aadmi": levels.count(0) >= 5,
        "hattrick": best_run >= 3,
        "double-dhamaka": any(s["multiplier"] > 1 for s in subs),
        "bina-sahara": completed and used == 0,
        "teen-din": days >= 3,
        "hafta": days >= 7,
        "maharaja": session["score"] >= top,
    }
    for slug in (s for s, ok in earned.items() if ok):
        await conn.execute(
            "insert into user_achievements (user_id, achievement_slug, session_id) "
            "values (%s, %s, %s) on conflict do nothing", (user_id, slug, session["id"]),
        )


async def achievements(conn, user_id) -> list[dict]:
    return await many(
        conn,
        "select a.slug, a.name, a.description, a.icon, u.earned_at from achievements a "
        "left join user_achievements u on u.achievement_slug = a.slug and u.user_id = %s "
        "order by a.sort", user_id,
    )


async def leaderboard(conn, board: str, user: dict | None, limit: int = 50) -> dict:
    period = {"daily": today().isoformat(), "weekly": week_of(today()), "alltime": "all"}[board]
    ranked = (
        "select user_id, score, games, answer_ms, rank() over "
        "(order by score desc, answer_ms) as place from leaderboard_entries "
        "where board = %s and period = %s"
    )
    rows = await many(
        conn,
        f"select r.*, u.display_name as name, u.avatar from ({ranked}) r "
        "join users u on u.id = r.user_id order by r.place, u.created_at limit %s",
        board, period, limit,
    )
    me = await one(
        conn, f"select * from ({ranked}) r where user_id = %s", board, period, user["id"],
    ) if user else None
    total = (await one(
        conn, "select count(*) as n from leaderboard_entries where board = %s and period = %s",
        board, period))["n"]
    for r in rows:
        r["is_me"] = bool(user) and r["user_id"] == user["id"]
        r.pop("user_id")
    if me:
        me.update(name=user["display_name"], avatar=user["avatar"], is_me=True)
        me.pop("user_id")
    return {"board": board, "period": period, "rows": rows, "me": me, "players": total}


async def scorecard(conn, share_code: str) -> dict:
    """Safe to publish: no answers, no questions."""
    session = await one(
        conn,
        "select s.*, u.display_name, u.avatar, c.number, c.play_date, "
        "coalesce((m.config->>'percentile_min_players')::int, 30) as needed from game_sessions s "
        "join game_modes m on m.slug = s.mode_slug join users u on u.id = s.user_id "
        "join daily_challenges c on c.id = s.challenge_id "
        "where s.share_code = %s and s.status <> 'active'", share_code,
    )
    if not session:
        raise GameError("no_card", "Yeh scorecard nahi mila.", 404)
    subs = await many(
        conn, "select position, verdict, tier from submissions where session_id = %s "
        "order by position", session["id"],
    )
    field = await one(
        conn,
        "select count(*) as players, count(*) filter (where score < %s) as below, "
        "1 + count(*) filter (where score > %s or (score = %s and answer_ms < %s)) as place "
        "from game_sessions where challenge_id = %s and status <> 'active'",
        session["score"], session["score"], session["score"], session["answer_ms"],
        session["challenge_id"],
    )
    # The share of the other players this score beats, rounded down so that it never overclaims.
    percentile = None
    if field["players"] >= max(2, session["needed"]):
        percentile = 100 * field["below"] // (field["players"] - 1)
    rank = await one(
        conn, "select position, slug, name, min_score from reward_ranks where min_score <= %s "
        "order by min_score desc limit 1", session["score"],
    )
    by_position = {s["position"]: s for s in subs}
    return {
        "share_code": share_code,
        "number": session["number"],
        "play_date": session["play_date"],
        "name": session["display_name"],
        "avatar": session["avatar"],
        "status": session["status"],
        "score": session["score"],
        "rank": rank,
        "streak": (await streak(conn, session["user_id"]))["current"],
        "place": field["place"],
        "players": field["players"],
        "percentile": percentile,
        "percentile_min_players": session["needed"],
        "tiles": [
            (by_position[i]["tier"] or by_position[i]["verdict"]) if i in by_position else None
            for i in range(1, session["total_questions"] + 1)
        ],
    }


async def results(conn, session: dict, user: dict) -> dict:
    rounds = await many(
        conn,
        "select sb.position, sb.verdict, sb.tier, sb.points, sb.multiplier, sb.raw_text as answer, "
        "sb.answer_ms, a.canonical, q.prompt_hinglish, q.prompt_en, q.prompt_hi, "
        "q.category_slug as category from submissions sb join questions q on q.id = sb.question_id "
        "left join answers a on a.id = sb.answer_id where sb.session_id = %s order by sb.position",
        session["id"],
    )
    return {
        "card": await scorecard(conn, session["share_code"]),
        "rounds": rounds,
        "earned": [
            a for a in await achievements(conn, user["id"])
            if a["earned_at"] and await one(
                conn, "select 1 from user_achievements where user_id = %s and "
                "achievement_slug = %s and session_id = %s", user["id"], a["slug"], session["id"])
        ],
        "next_at": day_end(today()),
        "server_now": now(),
    }


async def stats(conn, user_id) -> dict:
    totals = await one(
        conn,
        "select count(*) as games, count(*) filter (where status = 'completed') as completed, "
        "coalesce(max(score), 0) as best, coalesce(sum(score), 0)::int as total, "
        "coalesce(round(avg(score)), 0)::int as average from game_sessions "
        "where user_id = %s and status <> 'active'", user_id,
    )
    tiers = await many(
        conn, "select coalesce(tier, verdict) as key, count(*) as n from submissions "
        "where user_id = %s group by 1", user_id,
    )
    speed = await one(
        conn, "select round(avg(answer_ms))::int as ms from submissions "
        "where user_id = %s and verdict = 'valid'", user_id,
    )
    categories = await many(
        conn,
        "select c.slug, c.name, count(*) as played, round(avg(sb.points))::int as average "
        "from submissions sb join questions q on q.id = sb.question_id "
        "join categories c on c.slug = q.category_slug where sb.user_id = %s "
        "group by c.slug, c.name, c.sort order by average desc, c.sort", user_id,
    )
    recent = await many(
        conn,
        "select c.number, c.play_date, s.score, s.status, s.id from game_sessions s "
        "join daily_challenges c on c.id = s.challenge_id "
        "where s.user_id = %s and s.status <> 'active' order by c.play_date desc limit 14", user_id,
    )
    return {
        **totals,
        "average_ms": speed["ms"],
        "tiers": {t["key"]: t["n"] for t in tiers},
        "categories": categories,
        "recent": recent,
        "streak": await streak(conn, user_id),
    }
