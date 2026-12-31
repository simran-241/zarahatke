import asyncio

import pytest

BASE = "/api/rooms"


async def guests(make_client, n):
    clients = [make_client() for _ in range(n)]
    for client in clients:
        assert (await client.post("/api/auth/guest")).is_success
    return clients


async def create(host, mode):
    r = await host.post(BASE, json={"mode": mode, "label": "Test Campus", "name": "Host"})
    assert r.is_success, r.text
    return r.json()


async def do(c, r, action, status=200, **kwargs):
    body = {"mode": r["mode"], "action": action, "position": r["position"], **kwargs}
    response = await c.post(BASE + "/" + r["code"], json=body)
    assert response.status_code == status, response.text
    return response.json()


@pytest.mark.parametrize("mode", ["adda", "muqabla", "campus"])
async def test_full_room(mode, make_client, db):
    a, b, c = await guests(make_client, 3)
    r = await create(a, mode)
    url = BASE + "/" + r["code"]
    assert (await b.get(url)).status_code == 403
    await do(a, r, "start", 409)
    await do(b, r, "join", name="Guest")
    await do(b, r, "start", 403)
    if mode == "campus":
        await do(a, r, "team", team="A")
        await do(b, r, "team", team="A")
        await do(a, r, "start", 409)
        await do(b, r, "team", team="B")
    if mode == "muqabla":
        await do(c, r, "join", 409)
    r = await do(a, r, "start")
    await do(c, r, "join", 409)
    assert r["seconds"] == (20 if mode == "muqabla" else 30)
    questions = set()
    for i in range(1, 11):
        assert r["position"] == i and r["phase"] == "live"
        questions.add(r["question"]["prompt_en"])
        first = await do(a, r, "submit", text="Brahmakamal")
        assert first["players"][0]["score"] == (i - 1) * 2000
        assert "Brahmakamal" not in str(first)
        reconnect = await do(b, r, "join")
        assert reconnect["deadline"] == r["deadline"] and len(reconnect["players"]) == 2
        assert "Brahmakamal" not in str(reconnect) and "snapshot" not in reconnect
        await do(a, r, "submit", text="Gulmohar")
        r = await do(b, r, "submit", text="Gulmohar")
        assert r["players"][0]["score"] == i * 2000
        assert r["players"][1]["score"] == i * 100
        if i < 10:
            await do(b, r, "next", 403)
            r = await do(a, r, "next")
            assert (await do(b, r, "submit", position=i, text="old"))["players"][1]["locked"] is False
    assert len(questions) == 10 and r["phase"] == "finished"
    assert r["winners"] == (["A"] if mode == "campus" else ["1"])
    if mode == "campus":
        assert r["teams"] == {"A": 20000, "B": 1000}
    assert (await create(a, mode))["code"] != r["code"]
    for table in (
        "game_sessions",
        "gameshow_runs",
        "practice_drills",
        "answer_votes",
        "answer_frequencies",
        "streaks",
        "submissions",
        "leaderboard_entries",
        "answer_reviews",
    ):
        assert db.execute(f"select count(*) from {table}").fetchone()[0] == 0


async def test_room_races_and_deadlines(make_client, db):
    a, b = await guests(make_client, 2)
    r = await create(a, "muqabla")
    await do(b, r, "join")
    r = await do(a, r, "start")
    await asyncio.gather(*(do(c, r, "submit", text="Gulmohar") for c in (a, a, b, b)))
    url = BASE + "/" + r["code"]
    r = (await b.get(url)).json()
    assert [p["score"] for p in r["players"]] == [100, 100]
    for _ in range(2, 11):
        r = await do(a, r, "next")
        await do(a, r, "submit", text="unknown")
        db.execute(
            """update private_rooms set state=jsonb_set(state,'{deadline}',
            to_jsonb(now()-interval '1 second')) where code=%s""",
            (r["code"],),
        )
        r = await do(b, r, "submit", text="Brahmakamal")
        assert [p["result"]["verdict"] for p in r["players"]] == ["unlisted", "timeout"]
    assert r["winners"] == ["1", "2"]
    db.execute("update private_rooms set expires_at=now() where code=%s", (r["code"],))
    assert (await a.get(url)).status_code == 404


async def test_capacity_and_transfer(make_client):
    people = await guests(make_client, 9)
    r = await create(people[0], "adda")
    for c in people[1:8]:
        await do(c, r, "join")
    await do(people[8], r, "join", 409)
    await do(people[0], r, "leave")
    r = await do(people[1], r, "start")
    assert r["phase"] == "live"
    await do(people[0], r, "join", 409)
    await do(people[1], r, "leave")
    assert (await people[1].get(BASE + "/" + r["code"])).status_code == 403
