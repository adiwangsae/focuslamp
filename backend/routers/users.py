from datetime import datetime, timedelta, timezone
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import Settings, get_settings
from app.database import get_db
from app.security import generate_opaque_token, get_current_user, hash_token
from models.db_models import AuthToken, User, UserPreference
from routers.auth import _to_user_response
from schemas.models import UserPreferencesPatch, UserProfilePatch, UserProfileResponse
from services.email_service import create_email_service

router = APIRouter()


@router.get("/me", response_model=UserProfileResponse)
async def get_me(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> UserProfileResponse:
    res = await db.execute(
        select(User).options(selectinload(User.preferences)).where(User.id == current_user.id)
    )
    user = res.scalar_one()
    return _to_user_response(user)


@router.patch("/me", response_model=UserProfileResponse)
async def update_me(
    payload: UserProfilePatch,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> UserProfileResponse:
    res = await db.execute(
        select(User).options(selectinload(User.preferences)).where(User.id == current_user.id)
    )
    user = res.scalar_one()

    if payload.name is not None:
        user.name = payload.name.strip()
    if payload.major is not None:
        user.major = payload.major.strip()

    if payload.email is not None:
        requested = payload.email.strip().lower()
        if requested != user.email:
            exists = await db.execute(select(User).where(User.email == requested))
            if exists.scalar_one_or_none() is not None:
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")
            user.pending_email = requested
            raw = generate_opaque_token("chg")
            db.add(
                AuthToken(
                    user_id=user.id,
                    kind="change_email",
                    token_hash=hash_token(raw),
                    target_email=requested,
                    expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
                )
            )
            await create_email_service(settings).send_verification_email(requested, raw)

    await db.commit()
    await db.refresh(user, ["preferences"])
    return _to_user_response(user)


@router.patch("/me/preferences", response_model=UserProfileResponse)
async def update_preferences(
    payload: UserPreferencesPatch,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> UserProfileResponse:
    res = await db.execute(
        select(User).options(selectinload(User.preferences)).where(User.id == current_user.id)
    )
    user = res.scalar_one()
    if user.preferences is None:
        user.preferences = UserPreference(user_id=user.id)
        db.add(user.preferences)

    data = payload.model_dump(exclude_unset=True)
    if "onboarding_completed" in data:
        user.onboarding_completed = bool(data.pop("onboarding_completed"))
    if "pre_home_onboarding_completed" in data:
        user.pre_home_onboarding_completed = bool(data.pop("pre_home_onboarding_completed"))
    if "in_home_tutorial_completed" in data:
        user.in_home_tutorial_completed = bool(data.pop("in_home_tutorial_completed"))

    for key, val in data.items():
        setattr(user.preferences, key, val)

    await db.commit()
    await db.refresh(user, ["preferences"])
    return _to_user_response(user)
