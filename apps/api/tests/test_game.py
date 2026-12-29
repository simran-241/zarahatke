import asyncio
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from conftest import PICKS, TIER_OF, answer, begin, rewind

from app.db import one, transaction
from app.engine.ai import Verdict
from app.main import app
from app.services import challenges, play

POINTS = {"aam": 100, "khaas": 250, "hatke": 500, "zabardast": 750, "anmol": 1000, "lakhon": 2000}


async def test_guest_cookie_is_http_only(make_client):
    client = make_client()
    assert (await client.get("/api/me")).json() is None
    response = await client.post("/api/auth/guest")
    assert "httponly" in response.headers["set-cookie"].lower()
    assert (await client.get("/api/me")).json()["is_guest"] is True


async def test_requests_without_the_app_header_are_refused(make_client):
    client = make_client()
    del client.headers["x-zara"]
    assert (await client.post("/api/auth/guest")).status_code == 403


async def test_full_challenge(player, db):
    game = await begin(player)
    assert game["live"] is None and game["total_questions"] == 10
    script = list(TIER_OF) + ["kuch bhi nahi", "Gulmohar", "Brahmakamal"]
    total = 0
    for position, text in enumerate(script, 1):
        game = await answer(player, game["id"], position, text)
        reveal = game["reveal"]
        tier = TIER_OF.get(text)
        assert reveal["tier"] == tier
        assert reveal["points"] == POINTS.get(tier, 0)
        assert reveal["basis"] == "seeded"
        assert len(reveal["popular"]) == 3 and reveal["rare"]
        total += reveal["points"]
        assert game["score"] == reveal["total"] == total
        assert reveal["checkpoint"] is (position in (3, 7))
    assert game["status"] == "completed" and reveal["last"]
    results = (await player.get(f"/api/sessions/{game['id']}/results")).json()
    card = results["card"]
    assert card["score"] == total == 6800
    assert card["rank"]["name"] == "Dimaag Ka Baadshah"
    assert card["tiles"] == [TIER_OF.get(t, "pending") for t in script]
    assert card["streak"] == 1 and card["percentile"] is None  # too few players to claim one
    assert {a["slug"] for a in results["earned"]} >= {"pehla-show", "lakhon-mein-ek", "hattrick",
                                                      "bina-sahara"}
    board = (await player.get("/api/leaderboard/daily")).json()
    assert board["rows"][0]["score"] == total and board["rows"][0]["is_me"]
    stats = (await player.get("/api/me/stats")).json()
    assert stats["best"] == total and stats["tiers"]["lakhon"] == 2


async def test_percentile_waits_for_a_real_field(player, db):
    game = await begin(player)
    await answer(player, game["id"], 1, "Raatrani")
    await player.post(f"/api/sessions/{game['id']}/leave")

    def add_players(count: int, score: int) -> None:
        for _ in range(count):
            db.execute(
                "with u as (insert into users (display_name) values ('Bharti') returning id) "
                "insert into game_sessions (user_id, mode_slug, challenge_id, total_questions, "
                "share_code, expires_at, status, score) select u.id, 'daily', s.challenge_id, 10, "
                "substr(md5(u.id::text), 1, 12), s.expires_at, 'completed', %s "
                "from u, game_sessions s where s.id = %s", (score, game["id"]))

    async def card() -> dict:
        return (await player.get(f"/api/sessions/{game['id']}/results")).json()["card"]

    add_players(28, 0)
    waiting = await card()
    assert waiting["percentile"] is None
    assert (waiting["players"], waiting["percentile_min_players"]) == (29, 30)
    add_players(1, 9999)
    ready = await card()
    assert ready["players"] == 30 and ready["percentile"] == 96  # beats 28 of 29: 96.55, not 97


async def test_public_scorecard_never_leaks_answers(player, make_client):
    game = await begin(player)
    for position in range(1, 11):
        game = await answer(player, game["id"], position, "Raatrani")
    public = await make_client().get(f"/api/scorecards/{game['share_code']}")
    assert public.status_code == 200
    assert "raatrani" not in public.text.lower() and "phool" not in public.text.lower()


async def test_questions_and_answers_are_hidden_until_served(player):
    game = await begin(player)
    assert "phool" not in str(game).lower()
    game = (await player.post(f"/api/sessions/{game['id']}/next")).json()
    assert "gulmohar" not in str(game).lower() and "hint" not in str(game["live"]).lower()


async def test_one_attempt_per_day(player):
    first = await begin(player)
    again = await begin(player, ["dost", "palat", "double"])
    assert again["id"] == first["id"]
    assert [l["slug"] for l in again["lifelines"]] == PICKS


@pytest.mark.parametrize("picks", [["janta"], ["janta"] * 3, ["janta", "ruko", "cheat"], []])
async def test_lifeline_choice_is_validated(player, picks):
    assert (await player.post("/api/sessions", json={"lifelines": picks})).status_code == 422


async def test_double_submit_keeps_the_first_answer(player):
    game = await begin(player)
    await player.post(f"/api/sessions/{game['id']}/next")
    url = f"/api/sessions/{game['id']}/submit"
    replies = await asyncio.gather(*(
        player.post(url, json={"position": 1, "text": text})
        for text in ("Gulmohar", "Brahmakamal", "Raatrani", "Gulmohar")))
    assert {r.status_code for r in replies} == {200}
    assert len({r.json()["reveal"]["answer"] for r in replies}) == 1
    assert len({r.json()["score"] for r in replies}) == 1


async def test_late_answers_time_out(player, db):
    game = await begin(player)
    await player.post(f"/api/sessions/{game['id']}/next")
    rewind(db, game["id"], 40)
    game = (await player.post(f"/api/sessions/{game['id']}/submit",
                              json={"position": 1, "text": "Brahmakamal"})).json()
    assert game["reveal"]["verdict"] == "timeout" and game["score"] == 0


async def test_answers_inside_the_network_grace_count(player, db):
    game = await begin(player)
    await player.post(f"/api/sessions/{game['id']}/next")
    rewind(db, game["id"], 30.5)
    game = (await player.post(f"/api/sessions/{game['id']}/submit",
                              json={"position": 1, "text": "Moulsari"})).json()
    assert game["reveal"]["points"] == 500


async def test_empty_answers_wait_for_the_clock(player):
    game = await begin(player)
    await player.post(f"/api/sessions/{game['id']}/next")
    response = await player.post(f"/api/sessions/{game['id']}/submit",
                                 json={"position": 1, "text": "  \u200b "})
    assert response.status_code == 422


async def test_reload_resumes_the_same_question_and_clock(player):
    game = await begin(player)
    first = (await player.post(f"/api/sessions/{game['id']}/next")).json()["live"]
    again = (await player.post(f"/api/sessions/{game['id']}/next")).json()["live"]
    loaded = (await player.get(f"/api/sessions/{game['id']}")).json()["live"]
    assert first["deadline_at"] == again["deadline_at"] == loaded["deadline_at"]


async def test_nobody_can_touch_another_players_game(player, make_client):
    game = await begin(player)
    stranger = make_client()
    await stranger.post("/api/auth/guest")
    for method, path in (("GET", ""), ("POST", "/next"), ("POST", "/leave"), ("GET", "/results")):
        response = await stranger.request(method, f"/api/sessions/{game['id']}{path}")
        assert response.status_code == 404


async def test_leaving_keeps_every_point(player):
    game = await begin(player)
    for position in range(1, 6):
        game = await answer(player, game["id"], position, "Moulsari")
    assert game["score"] == 2500
    game = (await player.post(f"/api/sessions/{game['id']}/leave")).json()
    assert (game["status"], game["score"]) == ("left", 2500)
    assert (await player.get("/api/home")).json()["streak"]["current"] == 0


async def test_unfinished_games_close_after_the_day(player, make_client, db):
    game = await begin(player)
    for position in range(1, 5):
        await answer(player, game["id"], position, "Kachnaar")
    db.execute("update game_sessions set expires_at = now() - interval '1 minute'")
    await make_client().get("/api/home")
    row = db.execute("select status, score from game_sessions").fetchone()
    assert row == ("expired", 1000)


# --- lifelines ----------------------------------------------------------------

async def use(client, game_id, slug, status=200):
    response = await client.post(f"/api/sessions/{game_id}/lifelines/{slug}")
    assert response.status_code == status, response.text
    return response.json()


def deadline(game) -> datetime:
    return datetime.fromisoformat(game["live"]["deadline_at"])


async def test_janta_ishara_ruko(player):
    game = await begin(player)
    game = (await player.post(f"/api/sessions/{game['id']}/next")).json()
    before = deadline(game)
    game = await use(player, game["id"], "janta")
    poll = game["live"]["effects"]["janta"]
    assert [a["name"] for a in poll["answers"]] == ["Gulmohar", "Champakali", "Kachnaar",
                                                    "Moulsari"]
    assert poll["basis"] == "seeded"
    game = await use(player, game["id"], "ishara")
    assert game["live"]["effects"]["ishara"]["hint"].startswith("Hint")
    game = await use(player, game["id"], "ruko")
    assert deadline(game) - before == timedelta(seconds=15)
    await use(player, game["id"], "ruko", 409)
    await use(player, game["id"], "double", 409)  # never picked


async def test_palat_swaps_question_and_clock(player, db):
    game = await begin(player, ["palat", "double", "dost"])
    game = (await player.post(f"/api/sessions/{game['id']}/next")).json()
    old = game["live"]
    rewind(db, game["id"], 25)
    game = await use(player, game["id"], "palat")
    assert game["live"]["prompt_en"] != old["prompt_en"] and game["live"]["position"] == 1
    assert deadline(game) - datetime.now(UTC) > timedelta(seconds=28)
    game = (await player.post(f"/api/sessions/{game['id']}/submit",
                              json={"position": 1, "text": "Kachnaar"})).json()
    assert game["score"] == 250


async def test_double_needs_a_rare_answer(player):
    game = await begin(player, ["palat", "double", "dost"])
    await player.post(f"/api/sessions/{game['id']}/next")
    await use(player, game["id"], "double")
    game = (await player.post(f"/api/sessions/{game['id']}/submit",
                              json={"position": 1, "text": "Raatrani"})).json()
    assert game["reveal"]["multiplier"] == 2 and game["score"] == 2000


async def test_double_does_nothing_for_common_answers(player):
    game = await begin(player, ["palat", "double", "dost"])
    await player.post(f"/api/sessions/{game['id']}/next")
    await use(player, game["id"], "double")
    game = (await player.post(f"/api/sessions/{game['id']}/submit",
                              json={"position": 1, "text": "Gulmohar"})).json()
    assert game["reveal"]["multiplier"] == 1 and game["score"] == 100


async def test_friend_call(player, make_client, db):
    game = await begin(player, ["palat", "double", "dost"])
    game = (await player.post(f"/api/sessions/{game['id']}/next")).json()
    before = deadline(game)
    game = await use(player, game["id"], "dost")
    token = game["live"]["effects"]["dost"]["token"]
    assert deadline(game) - before == timedelta(seconds=45)

    friend = make_client()
    call = (await friend.get(f"/api/calls/{token}")).json()
    assert call["open"] and call["prompt_en"] == game["live"]["prompt_en"]
    sent = await friend.post(f"/api/calls/{token}", json={"name": "Munna", "text": "Raat <b>rani"})
    assert sent.status_code == 200
    replies = (await player.get(f"/api/sessions/{game['id']}/call")).json()
    assert replies[0]["name"] == "Munna"

    rewind(db, game["id"], 10)
    game = (await player.post(f"/api/sessions/{game['id']}/hang-up")).json()
    # Ten seconds passed during the call and none of them came off the player's clock.
    left = deadline(game) - datetime.now(UTC)
    assert timedelta(seconds=28) < left <= timedelta(seconds=30)
    closed = (await friend.get(f"/api/calls/{token}")).json()
    assert not closed["open"] and closed["prompt_en"] is None
    late = await friend.post(f"/api/calls/{token}", json={"name": "Munna", "text": "x"})
    assert late.status_code == 409


# --- unexpected answers ------------------------------------------------------------

ADMIN = {"authorization": "Bearer test-admin"}


async def test_review_queue_credits_waiting_players(player, make_client, db):
    game = await begin(player)
    game = await answer(player, game["id"], 1, "Palash")
    assert game["reveal"]["verdict"] == "pending" and game["score"] == 0
    for position in range(2, 11):
        game = await answer(player, game["id"], position, "Gulmohar")

    client = make_client()
    assert (await client.get("/api/admin/reviews")).status_code == 403
    queue = (await client.get("/api/admin/reviews", headers=ADMIN)).json()
    assert [q["sample_text"] for q in queue] == ["Palash"]
    done = (await client.post(f"/api/admin/reviews/{queue[0]['id']}", headers=ADMIN,
                              json={"approve": True})).json()
    assert done == {"status": "approved", "credited": 1}
    card = (await player.get(f"/api/sessions/{game['id']}/results")).json()["card"]
    assert card["score"] == 900 + 500 and card["tiles"][0] == "hatke"  # capped, no jackpot
    board = (await player.get("/api/leaderboard/alltime")).json()
    assert board["rows"][0]["score"] == 1400 and board["rows"][0]["games"] == 1

    other = make_client()
    await other.post("/api/auth/guest")
    game = await answer(other, (await begin(other))["id"], 1, "palash")
    assert game["reveal"]["tier"] == "hatke" and game["reveal"]["provisional"]


async def test_late_approval_still_pays_after_leaving(player, make_client):
    game = await begin(player)
    await answer(player, game["id"], 1, "Gulmohar")
    game = await answer(player, game["id"], 2, "Palash")
    assert game["reveal"]["verdict"] == "pending"
    game = (await player.post(f"/api/sessions/{game['id']}/leave")).json()
    assert (game["status"], game["score"]) == ("left", 100)
    admin = make_client()
    queue = (await admin.get("/api/admin/reviews", headers=ADMIN)).json()
    await admin.post(f"/api/admin/reviews/{queue[0]['id']}", headers=ADMIN, json={"approve": True})
    card = (await player.get(f"/api/sessions/{game['id']}/results")).json()["card"]
    assert card["score"] == 600


async def test_rejected_answers_are_remembered(player, make_client):
    game = await begin(player)
    await answer(player, game["id"], 1, "Plastic ka phool")
    client = make_client()
    queue = (await client.get("/api/admin/reviews", headers=ADMIN)).json()
    await client.post(f"/api/admin/reviews/{queue[0]['id']}", headers=ADMIN, json={"approve": False})
    other = make_client()
    await other.post("/api/auth/guest")
    game = await answer(other, (await begin(other))["id"], 1, "plastic ka phool")
    assert game["reveal"]["verdict"] == "invalid"


class FakeAI:
    def __init__(self, verdict: Verdict):
        self.verdict = verdict

    async def check(self, *_):
        return self.verdict


async def test_ai_decides_validity_and_never_rarity(player, db):
    app.state.validator = FakeAI(Verdict("valid", 0.99, "Palash"))
    game = await answer(player, (await begin(player))["id"], 1, "tesu ke phool")
    assert game["reveal"]["canonical"] == "Palash"
    assert game["reveal"]["points"] == 500 and game["reveal"]["provisional"]


async def test_ai_can_recognise_a_listed_answer(player):
    app.state.validator = FakeAI(Verdict("valid", 0.99, "Raatrani"))
    game = await answer(player, (await begin(player))["id"], 1, "night blooming jasmine")
    assert game["reveal"]["tier"] == "anmol"


async def test_an_unconfident_ai_leaves_it_to_people(player):
    app.state.validator = FakeAI(Verdict("valid", 0.5, "Palash"))
    game = await answer(player, (await begin(player))["id"], 1, "palaash")
    assert game["reveal"]["verdict"] == "pending"


# --- a question retired during the day ----------------------------------------------

def day_plan(db, role: str) -> list[str]:
    return [r[0] for r in db.execute(
        "select q.prompt_en from daily_challenge_questions dq join questions q "
        "on q.id = dq.question_id where dq.role = %s order by dq.position", (role,))]


def set_status(db, prompt: str, status: str) -> None:
    db.execute("update questions set status = %s where prompt_en = %s", (status, prompt))


async def serve(client, game: dict) -> dict:
    return (await client.post(f"/api/sessions/{game['id']}/next")).json()


async def test_everyone_gets_the_same_replacement(player, make_client, db):
    game = await begin(player)
    main, swaps = day_plan(db, "main"), day_plan(db, "swap")
    others = [make_client() for _ in range(6)]
    games = []
    for client in others:
        await client.post("/api/auth/guest")
        games.append(await begin(client))
    set_status(db, main[0], "retired")
    served = await asyncio.gather(*(serve(c, g) for c, g in zip(others, games, strict=True)))
    assert {g["live"]["prompt_en"] for g in served} == {swaps[1]}
    set_status(db, main[0], "active")  # a change of mind must not split the field
    assert (await serve(player, game))["live"]["prompt_en"] == swaps[1]
    game = await answer(player, game["id"], 1, "Brahmakamal")
    assert game["reveal"]["points"] == 2000  # scored on the replacement's own snapshot
    assert day_plan(db, "main") == [swaps[1], *main[1:]]


async def test_a_question_on_screen_survives_retirement(player, make_client, db):
    game = await serve(player, await begin(player))
    prompt = game["live"]["prompt_en"]
    set_status(db, prompt, "retired")
    assert (await serve(player, game))["live"]["prompt_en"] == prompt
    late = make_client()
    await late.post("/api/auth/guest")
    assert (await serve(late, await begin(late)))["live"]["prompt_en"] != prompt
    game = await answer(player, game["id"], 1, "Kachnaar")
    assert game["reveal"]["verdict"] == "valid" and game["score"] == 250


async def test_a_replacement_is_never_one_that_palat_already_served(player, db):
    game = await serve(player, await begin(player, ["palat", "double", "dost"]))
    main, swaps = day_plan(db, "main"), day_plan(db, "swap")
    game = await use(player, game["id"], "palat")
    assert game["live"]["prompt_en"] == swaps[0]
    await answer(player, game["id"], 1, "Kachnaar")
    set_status(db, main[1], "retired")
    assert (await serve(player, game))["live"]["prompt_en"] == swaps[1]
    await answer(player, game["id"], 2, "Kachnaar")

    # The only swap left has been played, so the show stops with a clear message.
    set_status(db, main[2], "retired")
    stuck = await player.post(f"/api/sessions/{game['id']}/next")
    assert stuck.status_code == 503 and stuck.json()["code"] == "question_gone"
    game = (await player.get(f"/api/sessions/{game['id']}")).json()
    assert game["live"] is None and game["score"] == 500 and game["status"] == "active"
    game = (await player.post(f"/api/sessions/{game['id']}/leave")).json()
    assert game["status"] == "left" and game["score"] == 500


@pytest.mark.parametrize("first", ["palat", "replacement"])
async def test_palat_and_a_replacement_never_share_a_question(first, player, make_client, db):
    game = await serve(player, await begin(player, ["palat", "double", "dost"]))
    main, swaps = day_plan(db, "main"), day_plan(db, "swap")
    late = make_client()
    await late.post("/api/auth/guest")
    waiting = await begin(late)
    set_status(db, main[0], "retired")
    set_status(db, swaps[1], "retired")  # one swap left, and both want it

    async with transaction() as conn:  # the first one is still in progress when the second starts
        if first == "palat":
            me = {"id": (await player.get("/api/me")).json()["id"]}
            await play.use_lifeline(conn, await play.locked(conn, game["id"], me), me, "palat")
            second = asyncio.create_task(late.post(f"/api/sessions/{waiting['id']}/next"))
        else:
            challenge = await one(conn, "select id from daily_challenges")
            await challenges.question_at(conn, challenge["id"], 1)
            second = asyncio.create_task(
                player.post(f"/api/sessions/{game['id']}/lifelines/palat"))
        await asyncio.sleep(0.3)
        assert not second.done()
    refused = (await second).json()
    assert refused["code"] == ("question_gone" if first == "palat" else "no_swap")
    lifelines = (await player.get(f"/api/sessions/{game['id']}")).json()["lifelines"]
    assert [x["used"] for x in lifelines if x["slug"] == "palat"] == [first == "palat"]


# --- fairness ----------------------------------------------------------------------

async def test_rarity_is_frozen_for_the_day(player, make_client, db):
    await player.get("/api/home")
    question = db.execute(
        "select question_id from daily_challenge_questions where role = 'main' and position = 1"
    ).fetchone()[0]
    rare = db.execute("select id from answers where question_id = %s and canonical = 'Brahmakamal'",
                      (question,)).fetchone()[0]
    for n in range(700):
        db.execute(
            "with u as (insert into users (display_name) values (%s) returning id) "
            "insert into answer_votes (question_id, user_id, answer_id) select %s, id, %s from u",
            (f"Bot {n}", question, rare))
    game = await answer(player, (await begin(player))["id"], 1, "Brahmakamal")
    assert game["reveal"]["tier"] == "lakhon"

    # The next snapshot of the same question sees that everyone says it.
    db.execute("delete from game_sessions; delete from daily_challenges")
    db.execute("delete from questions where id <> %s and external_id in "
               "('test-12', 'test-13')", (question,))
    await player.get("/api/home")
    row = db.execute(
        "select s.basis, e.tier from scoring_snapshots s join scoring_snapshot_entries e "
        "on e.snapshot_id = s.id where s.question_id = %s and e.answer_id = %s "
        "order by s.created_at desc limit 1", (question, rare)).fetchone()
    assert row == ("real", "aam")


async def test_concurrent_visitors_share_one_challenge(make_client, db):
    replies = await asyncio.gather(*(make_client().get("/api/home") for _ in range(8)))
    assert {r.json()["number"] for r in replies} == {replies[0].json()["number"]}
    assert db.execute("select count(*) from daily_challenges").fetchone()[0] == 1


async def test_streak_grows_on_consecutive_days(player, db):
    for _ in range(2):
        game = await begin(player)
        for position in range(1, 11):
            game = await answer(player, game["id"], position, "Gulmohar")
        db.execute("update daily_challenges set play_date = play_date - 1, number = number + 100")
        db.execute("update streaks set last_play_date = last_play_date - 1")
    assert (await player.get("/api/home")).json()["streak"] == {
        "current": 2, "longest": 2, "played_today": False}


async def test_rate_limit(make_client):
    client = make_client()
    codes = []
    for _ in range(22):
        client.cookies.clear()
        codes.append((await client.post("/api/auth/guest")).status_code)
    assert codes[:20] == [200] * 20 and codes[-1] == 429


@pytest.mark.parametrize(("name", "status"), [
    ("Munna Bhai", 200), ("मुन्ना", 200), ("<script>", 422), ("x", 422), ("Ch.ut-iya", 422),
])
async def test_names_are_cleaned(player, name, status):
    response = await player.patch("/api/me", json={"display_name": name})
    assert response.status_code == status


def google(sub: str, **extra) -> str:
    claims = {"sub": sub, "aud": "authenticated", "email": "a@example.com",
              "iss": "https://demo.supabase.co/auth/v1",
              "exp": datetime.now(UTC) + timedelta(hours=1), **extra}
    return jwt.encode(claims, "test-secret-that-is-long-enough-for-hs256", "HS256")


async def test_google_sign_in_keeps_guest_progress(player, make_client):
    guest = (await player.get("/api/me")).json()
    token = google("7b0c2f0e-0000-4000-8000-000000000001")
    me = (await player.post("/api/auth/supabase", json={"access_token": token})).json()
    assert me["id"] == guest["id"] and not me["is_guest"]
    phone = make_client()
    again = (await phone.post("/api/auth/supabase", json={"access_token": token})).json()
    assert again["id"] == guest["id"]
    forged = google("7b0c2f0e-0000-4000-8000-000000000002", aud="anon")
    bad = await phone.post("/api/auth/supabase", json={"access_token": forged})
    assert bad.status_code == 401
