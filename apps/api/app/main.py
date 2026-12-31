import logging
import secrets
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .config import settings
from .db import close_pool, open_pool, transaction
from .deps import require_app_header
from .engine.ai import make_validator
from .errors import GameError
from .routes import account, admin, game, gameshow, practice, rooms

log = logging.getLogger("zara")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await open_pool(settings().database_url)
    app.state.validator = make_validator(settings())
    yield
    await close_pool()


production = settings().environment == "production"
app = FastAPI(
    title="Zara Hatke! API", lifespan=lifespan,
    docs_url=None if production else "/docs", redoc_url=None,
    openapi_url=None if production else "/openapi.json",
)


@app.middleware("http")
async def harden(request: Request, call_next):
    if production and request.url.path != "/api/health":
        key = settings().api_proxy_secret
        provided = request.headers.get("x-zara-origin", "")
        if len(key) < 32 or not secrets.compare_digest(provided.encode(), key.encode()):
            return JSONResponse({"code": "forbidden"}, 403, headers={"Cache-Control": "no-store"})
    size = request.headers.get("content-length", "0")
    if not size.isdecimal() or len(size) > 8 or int(size) > 16_384:
        return JSONResponse({"code": "too_big", "message": "Request too large"}, 413)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.exception_handler(GameError)
async def game_error(_: Request, exc: GameError):
    return JSONResponse({"code": exc.code, "message": exc.message}, exc.status)


@app.exception_handler(RequestValidationError)
async def bad_request(_: Request, exc: RequestValidationError):
    return JSONResponse({"code": "bad_request", "message": "Yeh request samajh nahi aayi."}, 422)


@app.exception_handler(Exception)
async def crash(_: Request, exc: Exception):
    if production:
        log.error("Unhandled API failure: %s", type(exc).__name__)
    else:
        log.exception("unhandled error", exc_info=exc)
    return JSONResponse({"code": "server", "message": "Humse gadbad ho gayi. Phir se try karo."}, 500)


for router in (
    account.router, game.router, gameshow.router, practice.router, rooms.router, admin.router,
):
    app.include_router(router, prefix="/api", dependencies=[Depends(require_app_header)])


@app.get("/api/health")
async def health():
    async with transaction() as conn:
        await conn.execute("select 1")
    return {"ok": True}
