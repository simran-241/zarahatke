from datetime import date

from ..clock import today
from ..config import settings
from ..db import many, one
from ..engine.matcher import AnswerIndex
from ..engine.rarity import ScoringConfig
from ..errors import GameError

SWAPS = 2  # one is enough for Palat Do; the second covers a question retired during the day


async def scoring_config(conn) -> tuple[int, ScoringConfig]:
    row = await one(conn, "select id, config from scoring_configs where active")
    return row["id"], ScoringConfig.parse(row["config"])


async def freeze_snapshot(conn, question_id) -> str:
    """Store the share and tier of every accepted answer as they stand now."""
    config_id, config = await scoring_config(conn)
    players = (await one(
        conn, "select count(*) as n from answer_votes where question_id = %s", question_id))["n"]
    snapshot = await one(
        conn,
        "insert into scoring_snapshots (question_id, config_id, basis, real_players) "
        "values (%s, %s, %s, %s) returning id",
        question_id, config_id, config.basis(players), players,
    )
    rows = await many(
        conn,
        "select a.id, a.source, a.seed_weight::float as seed, coalesce(f.real_count, 0) as n "
        "from answers a left join answer_frequencies f on f.answer_id = a.id "
        "where a.question_id = %s and a.active",
        question_id,
    )
    for r in rows:
        # Answers found through review carry no estimate, so they stay provisional until real
        # players give them a frequency.
        if r["seed"] == 0 and players < config.min_sample:
            tier, points, share = config.provisional()
            provisional = True
        else:
            share = config.share(r["seed"], r["n"], players)
            (tier, points), provisional = config.tier_for(share), False
        await conn.execute(
            "insert into scoring_snapshot_entries values (%s, %s, %s, %s, %s, %s)",
            (snapshot["id"], r["id"], share, tier, points, provisional),
        )
    return snapshot["id"]


async def ensure_daily(conn, day: date | None = None) -> dict:
    """Return the day's challenge, creating it once if nobody scheduled one."""
    day = day or today()
    if found := await one(conn, "select * from daily_challenges where play_date = %s", day):
        return found
    await conn.execute("select pg_advisory_xact_lock(7262)")
    if found := await one(conn, "select * from daily_challenges where play_date = %s", day):
        return found

    mode = await one(conn, "select config from game_modes where slug = 'daily'")
    wanted = mode["config"]["questions"]
    pool = await many(
        conn,
        "select q.id, q.category_slug, q.difficulty, max(d.play_date) as last_used "
        "from questions q left join daily_challenge_questions dq on dq.question_id = q.id "
        "left join daily_challenges d on d.id = dq.challenge_id "
        "where q.status = 'active' group by q.id "
        "order by max(d.play_date) nulls first, md5(q.external_id || %s)",
        day.isoformat(),
    )
    if len(pool) < wanted + SWAPS:
        raise GameError("no_questions", "Aaj ka show taiyaar nahi hai. Thodi der mein aana!", 503)

    picked: list[dict] = []
    for per_category in range(1, len(pool) + 1):
        for q in pool:
            used = sum(p["category_slug"] == q["category_slug"] for p in picked)
            if q not in picked and used < per_category and len(picked) < wanted + SWAPS:
                picked.append(q)
        if len(picked) == wanted + SWAPS:
            break
    main, swaps = picked[:wanted], picked[wanted:]
    main.sort(key=lambda q: q["difficulty"])  # stable, so equal difficulties stay shuffled

    number = max(1, (day - settings().launch_date).days + 1)
    challenge = await one(
        conn, "insert into daily_challenges (number, play_date) values (%s, %s) returning *",
        number, day,
    )
    for role, group in (("main", main), ("swap", swaps)):
        for position, q in enumerate(group, 1):
            await conn.execute(
                "insert into daily_challenge_questions "
                "(challenge_id, role, position, question_id, snapshot_id) "
                "values (%s, %s, %s, %s, %s)",
                (challenge["id"], role, position, q["id"], await freeze_snapshot(conn, q["id"])),
            )
    return challenge


async def answer_index(conn, question_id) -> AnswerIndex:
    index = AnswerIndex()
    rows = await many(
        conn,
        "select id::text, canonical as label from answers where question_id = %(q)s and active "
        "union all select al.answer_id::text, al.alias from answer_aliases al "
        "join answers a on a.id = al.answer_id where al.question_id = %(q)s and a.active"
        .replace("%(q)s", "%s"),
        question_id, question_id,
    )
    for r in rows:
        index.add(r["id"], r["label"])
    return index
