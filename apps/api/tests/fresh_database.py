"""Recreate the database named in DATABASE_URL. Refuses any name that does not end in _e2e."""

import psycopg
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict, make_conninfo

from app.config import settings

if __name__ == "__main__":
    target = conninfo_to_dict(settings().database_url)
    name = target["dbname"]
    if not name.endswith("_e2e"):
        raise SystemExit(f"refusing to drop {name!r}")
    with psycopg.connect(make_conninfo(**{**target, "dbname": "postgres"}), autocommit=True) as conn:
        conn.execute(sql.SQL("drop database if exists {} with (force)").format(sql.Identifier(name)))
        conn.execute(sql.SQL("create database {}").format(sql.Identifier(name)))
