async def test_drill_and_isolation(player, db):
    url = "/api/practice"
    cats = (await player.get(url)).json()["categories"]
    for continuous in (False, True):
        drill = (
            await player.post(
                url, json={"action": "start", "category": cats[0]["slug"], "continuous": continuous}
            )
        ).json()
        for n in range(1, 6):
            assert drill["question"]["name"] == cats[0]["name"] and drill["position"] == n
            assert "snapshot" not in drill and "qid" not in drill
            token = drill["token"]
            for _ in range(2):
                drill = (
                    await player.post(
                        url, json={"action": "submit", "text": "Brahmakamal", "token": token}
                    )
                ).json()
                assert drill["correct"] == n and drill["result"]["tier"] == "lakhon"
            assert (await player.get(url)).json()["drill"] == drill
            drill = (await player.post(url, json={"action": "next", "token": token})).json()
        assert drill["position"] == (6 if continuous else 5)
    for table in (
        "game_sessions",
        "gameshow_runs",
        "leaderboard_entries",
        "streaks",
        "answer_votes",
        "answer_frequencies",
        "answer_reviews",
    ):
        assert db.execute(f"select count(*) from {table}").fetchone()[0] == 0
