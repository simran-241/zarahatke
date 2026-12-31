import logging
from datetime import date

from ..clock import today
from ..config import settings
from ..db import many, one
from ..engine.matcher import AnswerIndex
from ..engine.rarity import ScoringConfig
from ..errors import GameError

log = logging.getLogger("zara")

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
    entries = []
    for r in rows:
        # Answers found through review carry no estimate, so they stay provisional until real
        # players give them a frequency.
        if r["seed"] == 0 and players < config.min_sample:
            tier, points, share = config.provisional()
            provisional = True
        else:
            share = config.share(r["seed"], r["n"], players)
            (tier, points), provisional = config.tier_for(share), False
        entries.append((snapshot["id"], r["id"], share, tier, points, provisional))
    async with conn.cursor() as cursor:
        await cursor.executemany(
            "insert into scoring_snapshot_entries values (%s, %s, %s, %s, %s, %s)", entries,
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


async def question_at(conn, challenge_id, position: int) -> dict:
    """The question for a slot. One retired during the day changes places with an unused swap.

    The exchange is stored, so everyone who reaches the slot later gets the same replacement. It
    takes the last swap because Palat Do takes the first: a swap somebody has already been served
    cannot be used, or that player would meet it twice.
    """
    slot = (
        "select dq.question_id, dq.snapshot_id, dq.round_type, q.status from "
        "daily_challenge_questions dq join questions q on q.id = dq.question_id "
        "where dq.challenge_id = %s and dq.role = 'main' and dq.position = %s"
    )
    row = await one(conn, slot, challenge_id, position)
    if row["status"] == "active":
        return row

    # Lock first and look again: another player may be replacing it, or using Palat Do, right now.
    await conn.execute(
        "select 1 from daily_challenge_questions where challenge_id = %s "
        "order by role, position for update", (challenge_id,),
    )
    row = await one(conn, slot, challenge_id, position)
    if row["status"] == "active":
        return row
    spare = await one(
        conn,
        "select dq.position, dq.question_id, dq.snapshot_id, dq.round_type "
        "from daily_challenge_questions dq join questions q on q.id = dq.question_id "
        "where dq.challenge_id = %s and dq.role = 'swap' and q.status = 'active' "
        "and not exists (select 1 from session_questions sq join game_sessions s "
        "on s.id = sq.session_id where s.challenge_id = dq.challenge_id "
        "and sq.question_id = dq.question_id) order by dq.position desc limit 1", challenge_id,
    )
    if not spare:
        log.error("challenge %s: question %s is retired and no unused swap is left",
                  challenge_id, position)
        raise GameError(
            "question_gone", "Yeh sawaal hata diya gaya hai aur badle mein doosra nahi bacha. "
            "Tumhare points safe hain. Thodi der mein phir try karo.", 503)
    await conn.execute(
        "delete from daily_challenge_questions "
        "where challenge_id = %s and role = 'swap' and position = %s",
        (challenge_id, spare["position"]),
    )
    await conn.execute(
        "update daily_challenge_questions set question_id = %s, snapshot_id = %s, round_type = %s "
        "where challenge_id = %s and role = 'main' and position = %s",
        (spare["question_id"], spare["snapshot_id"], spare["round_type"], challenge_id, position),
    )
    await conn.execute(
        "insert into daily_challenge_questions "
        "(challenge_id, role, position, question_id, snapshot_id, round_type) "
        "values (%s, 'swap', %s, %s, %s, %s)",
        (challenge_id, spare["position"], row["question_id"], row["snapshot_id"],
         row["round_type"]),
    )
    return spare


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
