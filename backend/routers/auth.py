from datetime import datetime, timedelta, timezone
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import Settings, get_settings
from app.database import get_db
from app.security import (
    create_access_token,
    generate_opaque_token,
    get_current_user,
    hash_password,
    hash_token,
    verify_password,
)
from models.db_models import AuthToken, RefreshToken, User, UserPreference
from schemas.models import (
    AuthResponse,
    ForgotPasswordRequest,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenPair,
    UserPreferencesSchema,
    UserProfileResponse,
    VerifyEmailRequest,
)
from services.email_service import create_email_service

router = APIRouter()


def _to_user_response(user: User) -> UserProfileResponse:
    prefs = user.preferences
    return UserProfileResponse(
        id=user.id,
        email=user.email,
        pending_email=user.pending_email,
        name=user.name,
        role_label=user.role_label,
        major=user.major,
        avatar_url=user.avatar_url,
        email_verified=user.email_verified,
        onboarding_completed=user.onboarding_completed,
        pre_home_onboarding_completed=user.pre_home_onboarding_completed,
        in_home_tutorial_completed=user.in_home_tutorial_completed,
        welcome_greeting_seen=user.welcome_greeting_seen,
        created_at=user.created_at,
        preferences=UserPreferencesSchema(
            language=prefs.language if prefs else "en",
            theme=prefs.theme if prefs else "light",
            default_focus_minutes=prefs.default_focus_minutes if prefs else 25,
            daily_target_minutes=prefs.daily_target_minutes if prefs else 60,
            notifications_enabled=prefs.notifications_enabled if prefs else True,
            sound_cues_enabled=prefs.sound_cues_enabled if prefs else True,
            study_reminders_enabled=prefs.study_reminders_enabled if prefs else True,
            notification_retention=prefs.notification_retention if prefs else "1m",
            phone_lift_tolerance_seconds=prefs.phone_lift_tolerance_seconds if prefs else 10,
        ),
    )


async def _issue_token_pair(user_id: str, db: AsyncSession, settings: Settings) -> TokenPair:
    access = create_access_token(user_id, settings)
    raw_refresh = generate_opaque_token("rt")
    refresh_row = RefreshToken(
        user_id=user_id,
        token_hash=hash_token(raw_refresh),
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days),
    )
    db.add(refresh_row)
    await db.flush()
    return TokenPair(access_token=access, refresh_token=raw_refresh)


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> AuthResponse:
    email_norm = payload.email.strip().lower()
    if any(c.isspace() for c in payload.password) or not any(c.isdigit() for c in payload.password) or not any(c.islower() for c in payload.password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters with lowercase letter, digit, and no spaces.",
        )

    existing = await db.execute(select(User).where(User.email == email_norm))
    if existing.scalar_one_or_none() is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered.")

    user = User(
        email=email_norm,
        password_hash=hash_password(payload.password),
        name=payload.name.strip(),
        role_label="Anggota FocusLamp" if payload.language == "id" else "FocusLamp Member",
        email_verified=False,
        onboarding_completed=False,
    )
    prefs = UserPreference(user=user, language=payload.language)
    db.add_all([user, prefs])
    await db.flush()

    raw_verify = generate_opaque_token("vrf")
    db.add(
        AuthToken(
            user_id=user.id,
            kind="verify_email",
            token_hash=hash_token(raw_verify),
            target_email=email_norm,
            expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
        )
    )

    tokens = await _issue_token_pair(user.id, db, settings)
    await db.commit()
    await db.refresh(user, ["preferences"])

    email_svc = create_email_service(settings)
    await email_svc.send_verification_email(email_norm, raw_verify)

    return AuthResponse(user=_to_user_response(user), tokens=tokens)


@router.post("/login", response_model=AuthResponse)
async def login(
    payload: LoginRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> AuthResponse:
    email_norm = payload.email.strip().lower()
    res = await db.execute(
        select(User).options(selectinload(User.preferences)).where(User.email == email_norm)
    )
    user = res.scalar_one_or_none()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    tokens = await _issue_token_pair(user.id, db, settings)
    await db.commit()
    return AuthResponse(user=_to_user_response(user), tokens=tokens)


@router.post("/refresh", response_model=TokenPair)
async def refresh_tokens(
    payload: RefreshRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> TokenPair:
    token_hash = hash_token(payload.refresh_token)
    res = await db.execute(select(RefreshToken).where(RefreshToken.token_hash == token_hash))
    row = res.scalar_one_or_none()
    now = datetime.now(timezone.utc)
    if row is None or row.revoked_at is not None or row.expires_at.replace(tzinfo=timezone.utc) <= now:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token.")

    row.revoked_at = now
    pair = await _issue_token_pair(row.user_id, db, settings)
    await db.commit()
    return pair


@router.post("/logout")
async def logout(
    payload: RefreshRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> dict[str, bool]:
    token_hash = hash_token(payload.refresh_token)
    res = await db.execute(
        select(RefreshToken).where(
            RefreshToken.token_hash == token_hash,
            RefreshToken.user_id == current_user.id,
        )
    )
    row = res.scalar_one_or_none()
    if row is not None and row.revoked_at is None:
        row.revoked_at = datetime.now(timezone.utc)
        await db.commit()
    return {"ok": True}


@router.post("/verify-email")
async def verify_email(
    payload: VerifyEmailRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> dict[str, bool]:
    t_hash = hash_token(payload.token)
    res = await db.execute(select(AuthToken).where(AuthToken.token_hash == t_hash))
    tok = res.scalar_one_or_none()
    now = datetime.now(timezone.utc)

    if tok is None or tok.kind not in ("verify_email", "change_email"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Verification token not found.")
    if tok.used_at is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Verification token already used.")
    if tok.expires_at.replace(tzinfo=timezone.utc) <= now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Verification token expired.")

    user_res = await db.execute(select(User).where(User.id == tok.user_id))
    user = user_res.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if tok.kind == "change_email":
        user.email = tok.target_email
        user.pending_email = None
    user.email_verified = True
    tok.used_at = now
    await db.commit()
    return {"ok": True, "email_verified": True}


@router.post("/resend-verification")
async def resend_verification(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> dict[str, bool]:
    target = current_user.pending_email or current_user.email
    kind = "change_email" if current_user.pending_email else "verify_email"
    raw = generate_opaque_token("vrf")
    db.add(
        AuthToken(
            user_id=current_user.id,
            kind=kind,
            token_hash=hash_token(raw),
            target_email=target,
            expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
        )
    )
    await db.commit()
    await create_email_service(settings).send_verification_email(target, raw)
    return {"ok": True}


@router.post("/forgot-password")
async def forgot_password(
    payload: ForgotPasswordRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> dict[str, bool]:
    email_norm = payload.email.strip().lower()
    res = await db.execute(select(User).where(User.email == email_norm))
    user = res.scalar_one_or_none()
    if user is not None:
        raw = generate_opaque_token("rst")
        db.add(
            AuthToken(
                user_id=user.id,
                kind="reset_password",
                token_hash=hash_token(raw),
                target_email=email_norm,
                expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
            )
        )
        await db.commit()
        await create_email_service(settings).send_password_reset_email(email_norm, raw)
    return {"ok": True}


@router.post("/reset-password")
async def reset_password(
    payload: ResetPasswordRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> dict[str, bool]:
    t_hash = hash_token(payload.token)
    res = await db.execute(select(AuthToken).where(AuthToken.token_hash == t_hash))
    tok = res.scalar_one_or_none()
    now = datetime.now(timezone.utc)

    if tok is None or tok.kind != "reset_password":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token not found.")
    if tok.used_at is not None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token already used.")
    if tok.expires_at.replace(tzinfo=timezone.utc) <= now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token expired.")

    user_res = await db.execute(select(User).where(User.id == tok.user_id))
    user = user_res.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    user.password_hash = hash_password(payload.new_password)
    tok.used_at = now
    await db.commit()
    return {"ok": True}
