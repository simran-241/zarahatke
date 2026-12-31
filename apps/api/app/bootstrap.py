"""Run before the beta API starts, against a dedicated, initially empty database."""
import os
from pathlib import Path

import psycopg

from .importer import import_bank, read_bank
from .migrate import migrate

BANK = Path(__file__).resolve().parents[3] / "seed" / "questions"


def initialize(url: str) -> int:
    # The first security migration enables RLS throughout public. Never adopt an
    # unrelated schema. Another boot may already have applied our migration history.
    with psycopg.connect(url) as conn:
        if not conn.execute("select to_regclass('zara_meta.migrations')").fetchone()[0]:
            if conn.execute(
                "select 1 from pg_tables where schemaname='public' limit 1"
            ).fetchone():
                raise RuntimeError("Use an empty dedicated database for the first deployment")
    migrate(url)
    with psycopg.connect(url, prepare_threshold=None) as conn:
        conn.execute("select pg_advisory_xact_lock(7263)")
        if conn.execute("select 1 from questions limit 1").fetchone():
            return 0
        bank = read_bank(BANK)
        if len(bank) < 12:
            raise RuntimeError("Seed bank missing or incomplete")
        return import_bank(conn, bank)


if __name__ == "__main__":
    if os.getenv("ENVIRONMENT") != "production" or len(os.getenv("API_PROXY_SECRET", "")) < 32:
        raise RuntimeError("Configure production mode and a strong API_PROXY_SECRET")
    count = initialize(os.environ["DATABASE_URL"])
    print(f"Database ready. Seeded {count} questions.")
