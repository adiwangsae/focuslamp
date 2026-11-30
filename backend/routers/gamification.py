from typing import Annotated
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.security import get_current_user
from models.db_models import ChatMessage, FactExploration, FocusSession, User
from routers.sessions import _to_session_record
from schemas.models import GamificationSummaryResponse
from services.gamification_service import evaluate_gamification, resolve_local_date

router = APIRouter()


@router.get("/summary", response_model=GamificationSummaryResponse)
async def get_gamification_summary(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    tz: str = Query(default="UTC"),
) -> GamificationSummaryResponse:
    sess_res = await db.execute(select(FocusSession).where(FocusSession.user_id == current_user.id))
    records = [_to_session_record(r) for r in sess_res.scalars().all()]

    ai_count_res = await db.execute(
        select(func.count(ChatMessage.id)).where(
            ChatMessage.user_id == current_user.id,
            ChatMessage.role == "user",
        )
    )
    ai_count = int(ai_count_res.scalar_one() or 0)

    facts_count_res = await db.execute(
        select(func.count(FactExploration.id)).where(FactExploration.user_id == current_user.id)
    )
    facts_count = int(facts_count_res.scalar_one() or 0)

    ref_date = resolve_local_date(tz)
    return evaluate_gamification(
        records,
        ai_message_count=ai_count,
        facts_explored_count=facts_count,
        reference_date_str=ref_date,
    )


@router.post("/facts/{fact_id}/explored")
async def mark_fact_explored(
    fact_id: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> dict[str, object]:
    existing = await db.execute(
        select(FactExploration).where(
            FactExploration.user_id == current_user.id,
            FactExploration.fact_id == fact_id,
        )
    )
    if existing.scalar_one_or_none() is None:
        db.add(FactExploration(user_id=current_user.id, fact_id=fact_id))
        await db.commit()

    count_res = await db.execute(
        select(func.count(FactExploration.id)).where(FactExploration.user_id == current_user.id)
    )
    return {"ok": True, "facts_explored_count": int(count_res.scalar_one() or 0)}
