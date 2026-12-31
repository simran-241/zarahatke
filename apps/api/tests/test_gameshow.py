from datetime import datetime

from conftest import begin

URL = "/api/gameshow"


async def move(player, game, action, position, text=""):
    response = await player.post(
        f"{URL}/{game['id']}", json={"position": position, "action": action, "text": text}
    )
    assert response.status_code == 200, response.text
    return response.json()["game"]


async def test_climb_and_repeat(player, db):
    daily = await begin(player)
    g = (await player.post(URL + "/start")).json()["game"]
    assert (await player.post(URL + "/start")).json()["game"]["id"] == g["id"]
    assert (await player.get(URL)).json()["game"]["live"] == g["live"]
    assert "deck" not in g
    original = datetime.fromisoformat(g["live"]["deadline_at"])
    for slug in ["ruko", "ruko", "ishara", "double"]:
        g = await move(player, g, slug, 1)
    assert (datetime.fromisoformat(g["live"]["deadline_at"]) - original).total_seconds() == 15
    assert g["live"]["effects"]["ishara"]["hint"]
    prompts = set()
    levels = []
    for n in range(1, 11):
        prompts.add(g["live"]["prompt_en"])
        levels.append(g["live"]["difficulty"])
        g = await move(player, g, "submit", n, "Brahmakamal" if n == 1 else "unlisted")
        assert g["score"] == 4000
        assert not g["reveal"]["checkpoint"] and g["level"] == 1
        assert g["reveal"]["verdict"] == ("valid" if n == 1 else "pending")
        assert (await move(player, g, "submit", n, "Moulsari"))["score"] == 4000
        if n < 10:
            g = await move(player, g, "next", n)
    assert len(prompts) == 10 and levels == [1] * 3 + [2] * 4 + [3] * 3
    assert g["status"] == "completed"
    again = (await player.post(URL + "/start")).json()
    assert again["best"] == 4000 and again["completed"] == 1
    assert again["game"]["id"] != g["id"] and again["game"]["score"] == 0
    assert (await begin(player))["id"] == daily["id"]
    for table in (
        "streaks",
        "leaderboard_entries",
        "answer_votes",
        "answer_frequencies",
        "submissions",
    ):
        assert db.execute(f"select count(*) from {table}").fetchone()[0] == 0


async def test_timeout_and_owner(player, make_client, db):
    g = (await player.post(URL + "/start")).json()["game"]
    other = make_client()
    await other.post("/api/auth/guest")
    assert (
        await other.post(f"{URL}/{g['id']}", json={"action": "double", "position": 1})
    ).status_code == 404
    db.execute("""update gameshow_runs set state=jsonb_set(state,'{live,deadline_at}',
        to_jsonb(now()-interval '1 minute'))""")
    g = await move(player, g, "submit", 1, "Brahmakamal")
    assert g["reveal"]["verdict"] == "timeout" and g["score"] == 0
    assert (await move(player, g, "next", 1))["live"]["position"] == 2


async def test_rarity_and_gold(player, db):
    g = (await player.post(URL + "/start")).json()["game"]
    for n in range(1, 11):
        assert g["live"]["target"] == g["targets"][n - 1]
        g = await move(player, g, "submit", n, "Brahmakamal")
        assert g["level"] == n and g["reveal"]["checkpoint"] == (n in (3, 7))
        if n < 10:
            g = await move(player, g, "next", n)
    assert (await player.get(URL)).json()["best_level"] == 10


async def test_holds_and_late_credit(player, db):
    g = (await player.post(URL + "/start")).json()["game"]
    for n in range(1, 4):
        g = await move(player, g, "submit", n, "Gulmohar")
        g = await move(player, g, "next", n)
    assert g["level"] == 2 and g["score"] == 300 and g["live"]["target"] == "khaas"
    g = await move(player, g, "submit", 4, "Palash")
    assert g["level"] == 2 and not g["reveal"]["advanced"]
    admin = {"authorization": "Bearer test-admin"}
    queue = (await player.get("/api/admin/reviews", headers=admin)).json()
    reply = await player.post(
        f"/api/admin/reviews/{queue[0]['id']}", headers=admin, json={"approve": True}
    )
    assert reply.status_code == 200
    for _ in range(2):
        g = (await player.get(URL)).json()["game"]
        assert g["level"] == 3 and g["score"] == 800 and g["reveal"]["checkpoint"]
    assert db.execute("select count(*) from leaderboard_entries").fetchone()[0] == 0


async def test_legacy_and_adjustment(player, db):
    g = (await player.post(URL + "/start")).json()["game"]
    for n in range(1, 3):
        g = await move(player, g, "submit", n, "Gulmohar")
        g = await move(player, g, "next", n)
    db.execute("update gameshow_runs set state=state-'level'")
    db.execute("update scoring_snapshot_entries set tier='aam'")
    loaded = (await player.get(URL)).json()["game"]
    assert loaded["level"] == 2 and loaded["live"]["deadline_at"] == g["live"]["deadline_at"]
    assert loaded["live"]["requested"] == "khaas" and loaded["live"]["target"] == "aam"
