import os

import psycopg
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

URL = os.environ.get("TEST_DATABASE_URL", "postgresql://zara:zara@localhost:5432/zara_hatke_test")
os.environ.update(
    DATABASE_URL=URL, ADMIN_TOKEN="test-admin", GUESTS_PER_IP_HOUR="20",
    LEAD_IN_SECONDS="0", ENVIRONMENT="test",
    AI_API_KEY="", AI_MODEL="", SUPABASE_URL="https://demo.supabase.co",
    SUPABASE_JWT_SECRET="test-secret-that-is-long-enough-for-hs256",
)

from app.db import close_pool, open_pool  # noqa: E402
from app.engine.ai import NoValidator  # noqa: E402
from app.importer import import_bank  # noqa: E402
from app.main import app  # noqa: E402
from app.migrate import migrate  # noqa: E402

CATEGORIES = ("bollywood", "cricket", "indian-food", "geography", "mythology", "history",
              "indian-music")
# One answer per tier, plus a second common one.
ANSWERS = [("Gulmohar", 0.30), ("Champakali", 0.26), ("Kachnaar", 0.18), ("Moulsari", 0.08),
           ("Harsingar", 0.04), ("Raatrani", 0.02), ("Brahmakamal", 0.005)]
TIER_OF = {"Gulmohar": "aam", "Champakali": "aam", "Kachnaar": "khaas", "Moulsari": "hatke",
           "Harsingar": "zabardast", "Raatrani": "anmol", "Brahmakamal": "lakhon"}


def fake_question(n: int) -> dict:
    return {
        "id": f"test-{n}", "category": CATEGORIES[n % len(CATEGORIES)],
        "prompt_en": f"Name a flower ({n})", "prompt_hinglish": f"Ek phool batao ({n})",
        "prompt_hi": f"एक फूल बताइए ({n})", "hint": f"Hint {n}",
        "validation_rule": "A flower that grows in India.", "difficulty": 1 + n % 3,
        "round_types": [], "sources": ["https://example.com"], "as_of": None,
        "answers": [
            {"canonical": name, "display_hi": "फूल" + "क" * i, "aliases": ["फूल" + "क" * i],
             "seed_weight": weight}
            for i, (name, weight) in enumerate(ANSWERS)
        ],
    }


@pytest_asyncio.fixture(scope="session")
async def database():
    with psycopg.connect(URL, autocommit=True) as conn:
        conn.execute("drop schema public cascade; create schema public")
        conn.execute("drop schema if exists zara_meta cascade")
    migrate(URL)
    await open_pool(URL)
    app.state.validator = NoValidator()
    yield
    await close_pool()


@pytest.fixture
def db(database):
    """A clean game world with a bank of 14 questions."""
    with psycopg.connect(URL, autocommit=True) as conn:
        conn.execute(
            "truncate users, questions, daily_challenges, rate_limits, audit_log cascade")
        import_bank(conn, [fake_question(n) for n in range(14)])
        app.state.validator = NoValidator()
        yield conn


@pytest.fixture
def make_client(db):
    def make() -> AsyncClient:
        return AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test", headers={"x-zara": "1"})
    return make


@pytest_asyncio.fixture
async def player(make_client):
    client = make_client()
    await client.post("/api/auth/guest")
    return client


PICKS = ["janta", "ishara", "ruko"]


async def begin(client, lifelines=PICKS) -> dict:
    response = await client.post("/api/sessions", json={"lifelines": lifelines})
    assert response.status_code == 200, response.text
    return response.json()


async def answer(client, game_id: str, position: int, text: str) -> dict:
    await client.post(f"/api/sessions/{game_id}/next")
    response = await client.post(
        f"/api/sessions/{game_id}/submit", json={"position": position, "text": text})
    assert response.status_code == 200, response.text
    return response.json()


def rewind(db, game_id: str, seconds: float) -> None:
    """Pretend the live question was served earlier."""
    db.execute(
        "update session_questions set starts_at = starts_at - %(s)s * interval '1 second', "
        "deadline_at = deadline_at - %(s)s * interval '1 second', "
        "call_ends_at = call_ends_at - %(s)s * interval '1 second' "
        "where session_id = %(g)s and state = 'live'", {"s": seconds, "g": game_id})
