from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from ..db import transaction
from ..deps import require_admin
from ..services import reviews

router = APIRouter(prefix="/admin")
Admin = Annotated[str, Depends(require_admin)]


class ResolveIn(BaseModel):
    approve: bool
    canonical: str | None = Field(None, max_length=80)  # proper name, or an existing answer


@router.get("/reviews")
async def list_reviews(_: Admin, status: Literal["pending", "approved", "rejected"] = "pending"):
    async with transaction() as conn:
        return await reviews.pending(conn, status)


@router.post("/reviews/{review_id}")
async def resolve(review_id: UUID, body: ResolveIn, actor: Admin):
    async with transaction() as conn:
        return await reviews.resolve(conn, review_id, body.approve, body.canonical, actor)
