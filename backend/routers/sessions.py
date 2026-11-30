from datetime import datetime, timezone
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.security import get_current_user
from models.db_models import ActiveSession, FocusSession, User, new_uuid
from schemas.models import (
    ActiveSessionResponse,
    ActiveSessionState,
    ActiveSessionStatePatch,
    CompleteSessionRequest,
    FocusSessionCreate,
    FocusSessionRecord,
    ReflectionPatch,
    StartSessionRequest,
)
from services.gamification_service import calculate_session_xp

router = APIRouter()


def _compute_active_timing(row: ActiveSession) -> tuple[int, int]:
    now = datetime.now(timezone.utc)
    started = row.started_at.replace(tzinfo=timezone.utc) if row.started_at.tzinfo is None else row.started_at
    total_wall = max(0, int((now - started).total_seconds()))
    extra_pause = 0
    if row.paused_at is not None and row.state in (ActiveSessionState.PAUSED.value, ActiveSessionState.AWAY.value):
        paused = row.paused_at.replace(tzinfo=timezone.utc) if row.paused_at.tzinfo is None else row.paused_at
        extra_pause = max(0, int((now - paused).total_seconds()))
    elapsed_focus = max(0, total_wall - row.accumulated_paused_seconds - extra_pause - row.away_seconds)
    remaining = max(0, row.planned_minutes * 60 - elapsed_focus)
    return elapsed_focus, remaining


def _to_active_response(row: ActiveSession) -> ActiveSessionResponse:
    elapsed, remaining = _compute_active_timing(row)
    return ActiveSessionResponse(
        id=row.id,
        user_id=row.user_id,
        planned_minutes=row.planned_minutes,
        subject_tag=row.subject_tag,
        state=ActiveSessionState(row.state),
        started_at=row.started_at,
        paused_at=row.paused_at,
        accumulated_paused_seconds=row.accumulated_paused_seconds,
        away_seconds=row.away_seconds,
        away_events=row.away_events,
        phone_lift_events=row.phone_lift_events,
        disconnect_events=row.disconnect_events,
        computed_elapsed_focus_seconds=elapsed,
        computed_remaining_seconds=remaining,
    )


def _to_session_record(row: FocusSession) -> FocusSessionRecord:
    return FocusSessionRecord(
        id=row.id,
        user_id=row.user_id,
        local_date=row.local_date,
        start_time=row.start_time,
        started_at=row.started_at,
        ended_at=row.ended_at,
        planned_minutes=row.planned_minutes,
        actual_focus_seconds=row.actual_focus_seconds,
        away_seconds=row.away_seconds,
        away_events=row.away_events,
        phone_lift_events=row.phone_lift_events,
        disconnect_events=row.disconnect_events,
        status=row.status,
        xp_earned=row.xp_earned,
        subject_tag=row.subject_tag,
        reflection=row.reflection,
    )


@router.get("", response_model=list[FocusSessionRecord])
@router.get("/", response_model=list[FocusSessionRecord], include_in_schema=False)
async def list_sessions(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
) -> list[FocusSessionRecord]:
    res = await db.execute(
        select(FocusSession)
        .where(FocusSession.user_id == current_user.id)
        .order_by(FocusSession.started_at.desc())
        .offset(offset)
        .limit(limit)
    )
    return [_to_session_record(row) for row in res.scalars().all()]


@router.get("/active", response_model=ActiveSessionResponse | None)
async def get_active_session(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ActiveSessionResponse | None:
    res = await db.execute(select(ActiveSession).where(ActiveSession.user_id == current_user.id))
    row = res.scalar_one_or_none()
    return _to_active_response(row) if row else None


@router.post("/start", response_model=ActiveSessionResponse, status_code=status.HTTP_201_CREATED)
async def start_session(
    payload: StartSessionRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ActiveSessionResponse:
    existing_res = await db.execute(select(ActiveSession).where(ActiveSession.user_id == current_user.id))
    existing = existing_res.scalar_one_or_none()
    if existing is not None:
        await db.delete(existing)
        await db.flush()

    started_at = payload.started_at_iso or datetime.now(timezone.utc)
    row = ActiveSession(
        id=payload.session_id or new_uuid("sess"),
        user_id=current_user.id,
        planned_minutes=payload.planned_minutes,
        subject_tag=payload.subject_tag.strip() or "General Study",
        state=ActiveSessionState.FOCUSING.value,
        started_at=started_at,
    )
    db.add(row)
    await db.commit()
    await db.refresh(row)
    return _to_active_response(row)


@router.patch("/{session_id}/state", response_model=ActiveSessionResponse)
async def update_active_session_state(
    session_id: str,
    payload: ActiveSessionStatePatch,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ActiveSessionResponse:
    res = await db.execute(
        select(ActiveSession).where(
            ActiveSession.id == session_id,
            ActiveSession.user_id == current_user.id,
        )
    )
    row = res.scalar_one_or_none()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active session not found.")

    now = datetime.now(timezone.utc)
    was_paused = row.state == ActiveSessionState.PAUSED.value
    will_pause = payload.state == ActiveSessionState.PAUSED

    if not was_paused and will_pause:
        row.paused_at = now
    elif was_paused and not will_pause and row.paused_at is not None:
        paused_at = row.paused_at.replace(tzinfo=timezone.utc) if row.paused_at.tzinfo is None else row.paused_at
        row.accumulated_paused_seconds += max(0, int((now - paused_at).total_seconds()))
        row.paused_at = None

    row.state = payload.state.value
    row.away_seconds = payload.away_seconds
    row.away_events = payload.away_events
    row.phone_lift_events = payload.phone_lift_events
    row.disconnect_events = payload.disconnect_events
    await db.commit()
    await db.refresh(row)
    return _to_active_response(row)


@router.post("/{session_id}/complete", response_model=FocusSessionRecord)
async def complete_active_session(
    session_id: str,
    payload: CompleteSessionRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> FocusSessionRecord:
    res = await db.execute(
        select(ActiveSession).where(
            ActiveSession.id == session_id,
            ActiveSession.user_id == current_user.id,
        )
    )
    active = res.scalar_one_or_none()
    if active is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active session not found.")

    ended_at = payload.ended_at_iso or datetime.now(timezone.utc)
    xp = calculate_session_xp(payload.actual_focus_seconds, payload.status)

    completed = FocusSession(
        id=active.id,
        user_id=current_user.id,
        local_date=payload.local_date,
        start_time=payload.start_time,
        started_at=active.started_at,
        ended_at=ended_at,
        planned_minutes=active.planned_minutes,
        actual_focus_seconds=payload.actual_focus_seconds,
        away_seconds=payload.away_seconds,
        away_events=payload.away_events,
        phone_lift_events=payload.phone_lift_events,
        disconnect_events=payload.disconnect_events,
        status=payload.status.value,
        xp_earned=xp,
        subject_tag=active.subject_tag,
        reflection=payload.reflection.strip() if payload.reflection else None,
    )
    db.add(completed)
    await db.delete(active)
    await db.commit()
    await db.refresh(completed)
    return _to_session_record(completed)


@router.post("", response_model=FocusSessionRecord, status_code=status.HTTP_201_CREATED)
@router.post("/", response_model=FocusSessionRecord, status_code=status.HTTP_201_CREATED, include_in_schema=False)
async def create_session_direct(
    payload: FocusSessionCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> FocusSessionRecord:
    xp = calculate_session_xp(payload.actual_focus_seconds, payload.status)
    row = FocusSession(
        user_id=current_user.id,
        local_date=payload.local_date,
        start_time=payload.start_time,
        started_at=payload.started_at_iso,
        ended_at=payload.ended_at_iso,
        planned_minutes=payload.planned_minutes,
        actual_focus_seconds=payload.actual_focus_seconds,
        away_seconds=payload.away_seconds,
        away_events=payload.away_events,
        phone_lift_events=payload.phone_lift_events,
        disconnect_events=payload.disconnect_events,
        status=payload.status.value,
        xp_earned=xp,
        subject_tag=payload.subject_tag.strip() or "General Study",
        reflection=payload.reflection.strip() if payload.reflection else None,
    )
    db.add(row)
    await db.commit()
    await db.refresh(row)
    return _to_session_record(row)


@router.patch("/{session_id}/reflection", response_model=FocusSessionRecord)
async def update_reflection(
    session_id: str,
    payload: ReflectionPatch,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> FocusSessionRecord:
    res = await db.execute(
        select(FocusSession).where(
            FocusSession.id == session_id,
            FocusSession.user_id == current_user.id,
        )
    )
    row = res.scalar_one_or_none()
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")
    row.reflection = payload.reflection.strip() or None
    await db.commit()
    await db.refresh(row)
    return _to_session_record(row)
