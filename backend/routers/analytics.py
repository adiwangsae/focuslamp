from typing import Annotated
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from analytics.behavior import summarize_sessions
from app.database import get_db
from app.security import get_current_user
from models.db_models import FocusSession, User
from routers.sessions import _to_session_record
from schemas.models import AnalyticsSummary

router = APIRouter()


@router.get("/summary", response_model=AnalyticsSummary)
async def get_analytics_summary(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> AnalyticsSummary:
    res = await db.execute(select(FocusSession).where(FocusSession.user_id == current_user.id))
    records = [_to_session_record(r) for r in res.scalars().all()]
    return summarize_sessions(records)
