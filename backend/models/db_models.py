from datetime import datetime, timezone
import uuid
from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid(prefix: str = "") -> str:
    uid = str(uuid.uuid4())
    return f"{prefix}_{uid}" if prefix else uid


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_uuid("usr"))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    pending_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    role_label: Mapped[str] = mapped_column(String(80), default="FocusLamp Member", nullable=False)
    major: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    avatar_url: Mapped[str] = mapped_column(Text, default="", nullable=False)
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    onboarding_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    pre_home_onboarding_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    in_home_tutorial_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    welcome_greeting_seen: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_mock_data: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    preferences: Mapped["UserPreference"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")


class UserPreference(Base):
    __tablename__ = "user_preferences"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    language: Mapped[str] = mapped_column(String(8), default="en", nullable=False)
    theme: Mapped[str] = mapped_column(String(16), default="light", nullable=False)
    default_focus_minutes: Mapped[int] = mapped_column(Integer, default=25, nullable=False)
    daily_target_minutes: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    notifications_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    sound_cues_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    study_reminders_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notification_retention: Mapped[str] = mapped_column(String(8), default="1m", nullable=False)
    phone_lift_tolerance_seconds: Mapped[int] = mapped_column(Integer, default=10, nullable=False)

    user: Mapped["User"] = relationship(back_populates="preferences")


class AuthToken(Base):
    __tablename__ = "auth_tokens"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_uuid("atok"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    kind: Mapped[str] = mapped_column(String(32), nullable=False)  # verify_email | reset_password | change_email
    token_hash: Mapped[str] = mapped_column(String(128), unique=True, index=True, nullable=False)
    target_email: Mapped[str] = mapped_column(String(255), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_uuid("rtok"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    token_hash: Mapped[str] = mapped_column(String(128), unique=True, index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class ActiveSession(Base):
    __tablename__ = "active_sessions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_uuid("sess"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True, nullable=False)
    planned_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    subject_tag: Mapped[str] = mapped_column(String(120), default="General Study", nullable=False)
    state: Mapped[str] = mapped_column(String(32), default="FOCUSING", nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    paused_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    accumulated_paused_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    away_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    away_events: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    phone_lift_events: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    disconnect_events: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)


class FocusSession(Base):
    __tablename__ = "focus_sessions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_uuid("sess"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    local_date: Mapped[str] = mapped_column(String(10), index=True, nullable=False)  # YYYY-MM-DD
    start_time: Mapped[str] = mapped_column(String(5), nullable=False)  # HH:MM
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ended_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    planned_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    actual_focus_seconds: Mapped[int] = mapped_column(Integer, nullable=False)
    away_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    away_events: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    phone_lift_events: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    disconnect_events: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    xp_earned: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    subject_tag: Mapped[str] = mapped_column(String(120), default="General Study", nullable=False)
    reflection: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_mock_data: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class Device(Base):
    __tablename__ = "devices"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_uuid("dev"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    hardware_id: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    device_name: Mapped[str] = mapped_column(String(120), default="FocusLamp FL-01", nullable=False)
    firmware_version: Mapped[str] = mapped_column(String(32), default="", nullable=False)
    setup_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    pairing_token_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    connected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    connection_status: Mapped[str] = mapped_column(String(32), default="Disconnected", nullable=False)
    lamp_on: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    lamp_brightness: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    lamp_color_temp_k: Mapped[int] = mapped_column(Integer, default=4000, nullable=False)
    phone_docked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    user_present: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    ambient_light_lux: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    signal_strength_dbm: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    dnd_active: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    wifi_connected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    last_sync_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class DeviceTelemetry(Base):
    __tablename__ = "device_telemetry"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_uuid("tel"))
    device_id: Mapped[str] = mapped_column(ForeignKey("devices.id", ondelete="CASCADE"), index=True, nullable=False)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    phone_docked: Mapped[bool] = mapped_column(Boolean, nullable=False)
    user_present: Mapped[bool] = mapped_column(Boolean, nullable=False)
    ambient_light_lux: Mapped[float] = mapped_column(Float, nullable=False)
    signal_strength_dbm: Mapped[int] = mapped_column(Integer, nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, index=True, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (UniqueConstraint("user_id", "event_id", name="uq_notifications_user_event"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_uuid("ntf"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    event_id: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    title_en: Mapped[str] = mapped_column(String(200), nullable=False)
    title_id: Mapped[str] = mapped_column(String(200), nullable=False)
    message_en: Mapped[str] = mapped_column(Text, nullable=False)
    message_id: Mapped[str] = mapped_column(Text, nullable=False)
    read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    group_key: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class ChatConversation(Base):
    __tablename__ = "chat_conversations"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_uuid("conv"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), default="New conversation", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_uuid("msg"))
    conversation_id: Mapped[str] = mapped_column(ForeignKey("chat_conversations.id", ondelete="CASCADE"), index=True, nullable=False)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False)  # user | assistant
    content: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(16), default="sent", nullable=False)  # sent | error
    error_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)


class FactExploration(Base):
    __tablename__ = "fact_explorations"
    __table_args__ = (UniqueConstraint("user_id", "fact_id", name="uq_fact_user"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: new_uuid("fct"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    fact_id: Mapped[str] = mapped_column(String(64), nullable=False)
    explored_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
