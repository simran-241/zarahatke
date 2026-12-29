"""Apply supabase/migrations in order. `python -m app.migrate`

On Supabase use either this runner or `supabase db push`, not both: each keeps its own history.
"""

from pathlib import Path

import psycopg

from .config import settings

MIGRATIONS = Path(__file__).resolve().parents[3] / "supabase" / "migrations"


def migrate(url: str) -> list[str]:
    applied = []
    with psycopg.connect(url) as conn:
        conn.execute("select pg_advisory_xact_lock(7261)")
        conn.execute("create schema if not exists zara_meta")
        conn.execute(
            "create table if not exists zara_meta.migrations "
            "(name text primary key, applied_at timestamptz not null default now())"
        )
        done = {r[0] for r in conn.execute("select name from zara_meta.migrations")}
        for path in sorted(MIGRATIONS.glob("*.sql")):
            if path.name in done:
                continue
            conn.execute(path.read_text(encoding="utf-8"))
            conn.execute("insert into zara_meta.migrations (name) values (%s)", (path.name,))
            applied.append(path.name)
    return applied


if __name__ == "__main__":
    names = migrate(settings().database_url)
    print("\n".join(f"applied {n}" for n in names) or "nothing to apply")
