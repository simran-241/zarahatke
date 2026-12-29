from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from psycopg import AsyncConnection
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool

_pool: AsyncConnectionPool | None = None


async def open_pool(url: str) -> None:
    global _pool
    # Supabase's transaction pooler does not support prepared statements.
    _pool = AsyncConnectionPool(
        url,
        min_size=1,
        max_size=12,
        open=False,
        kwargs={"row_factory": dict_row, "prepare_threshold": None},
    )
    await _pool.open(wait=True, timeout=10)


async def close_pool() -> None:
    if _pool:
        await _pool.close()


@asynccontextmanager
async def transaction() -> AsyncIterator[AsyncConnection]:
    assert _pool, "database pool is not open"
    async with _pool.connection() as conn, conn.transaction():
        yield conn


async def one(conn: AsyncConnection, sql: str, *args):
    return await (await conn.execute(sql, args)).fetchone()


async def many(conn: AsyncConnection, sql: str, *args):
    return await (await conn.execute(sql, args)).fetchall()
