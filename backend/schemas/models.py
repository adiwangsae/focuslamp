from datetime import datetime
from enum import Enum
from typing import Literal, Optional
from pydantic import BaseModel, EmailStr, Field


class SessionStatus(str, Enum):
    COMPLETED = "Completed"
    INTERRUPTED = "Interrupted"
    ABANDONED = "Abandoned"
    MANUALLY_ENDED = "Manually Ended"


class ActiveSessionState(str, Enum):
    FOCUSING = "FOCUSING"
    PAUSED = "PAUSED"
    AWAY = "AWAY"
    PHONE_LIFTED = "PHONE_LIFTED"
    RECONNECTING = "RECONNECTING"
    CONNECTION_LOST = "CONNECTION_LOST"


# --- Auth & User Schemas ---

class RegisterRequest(BaseModel):
    name: str = Field(min_length=3, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    language: Literal["en", "id"] = "en"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str


class VerifyEmailRequest(BaseModel):
    token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class UserPreferencesSchema(BaseModel):
    language: Literal["en", "id"] = "en"
    theme: Literal["light", "dark"] = "light"
    default_focus_minutes: int = Field(default=25, ge=1, le=480)
    daily_target_minutes: int = Field(default=60, ge=5, le=720)
    notifications_enabled: bool = True
    sound_cues_enabled: bool = True
    study_reminders_enabled: bool = True
    notification_retention: Literal["3d", "1w", "1m"] = "1m"
    phone_lift_tolerance_seconds: int = Field(default=10, ge=3, le=120)


class UserPreferencesPatch(BaseModel):
    language: Optional[Literal["en", "id"]] = None
    theme: Optional[Literal["light", "dark"]] = None
    default_focus_minutes: Optional[int] = Field(default=None, ge=1, le=480)
    daily_target_minutes: Optional[int] = Field(default=None, ge=5, le=720)
    notifications_enabled: Optional[bool] = None
    sound_cues_enabled: Optional[bool] = None
    study_reminders_enabled: Optional[bool] = None
    notification_retention: Optional[Literal["3d", "1w", "1m"]] = None
    phone_lift_tolerance_seconds: Optional[int] = Field(default=None, ge=3, le=120)
    onboarding_completed: Optional[bool] = None
    pre_home_onboarding_completed: Optional[bool] = None
    in_home_tutorial_completed: Optional[bool] = None


class UserProfilePatch(BaseModel):
    name: Optional[str] = Field(default=None, min_length=3, max_length=100)
    major: Optional[str] = Field(default=None, max_length=120)
    email: Optional[EmailStr] = None


class UserProfileResponse(BaseModel):
    id: str
    email: str
    pending_email: Optional[str] = None
    name: str
    role_label: str
    major: str
    avatar_url: str
    email_verified: bool
    onboarding_completed: bool
    pre_home_onboarding_completed: bool = False
    in_home_tutorial_completed: bool = False
    welcome_greeting_seen: bool
    created_at: datetime
    preferences: UserPreferencesSchema


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class AuthResponse(BaseModel):
    user: UserProfileResponse
    tokens: TokenPair


# --- Focus Session & Recovery Schemas (No 60-min limit) ---

class StartSessionRequest(BaseModel):
    session_id: Optional[str] = None
    planned_minutes: int = Field(ge=1, le=480)
    subject_tag: str = Field(default="General Study", max_length=120)
    started_at_iso: Optional[datetime] = None


class ActiveSessionStatePatch(BaseModel):
    state: ActiveSessionState
    away_seconds: int = Field(default=0, ge=0)
    away_events: int = Field(default=0, ge=0)
    phone_lift_events: int = Field(default=0, ge=0)
    disconnect_events: int = Field(default=0, ge=0)


class ActiveSessionResponse(BaseModel):
    id: str
    user_id: str
    planned_minutes: int
    subject_tag: str
    state: ActiveSessionState
    started_at: datetime
    paused_at: Optional[datetime] = None
    accumulated_paused_seconds: int
    away_seconds: int
    away_events: int
    phone_lift_events: int
    disconnect_events: int
    computed_elapsed_focus_seconds: int
    computed_remaining_seconds: int


class CompleteSessionRequest(BaseModel):
    status: SessionStatus
    actual_focus_seconds: int = Field(ge=0)
    away_seconds: int = Field(default=0, ge=0)
    away_events: int = Field(default=0, ge=0)
    phone_lift_events: int = Field(default=0, ge=0)
    disconnect_events: int = Field(default=0, ge=0)
    local_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    start_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    ended_at_iso: Optional[datetime] = None
    reflection: Optional[str] = None


class FocusSessionCreate(BaseModel):
    local_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    start_time: str = Field(pattern=r"^\d{2}:\d{2}$")
    started_at_iso: datetime
    ended_at_iso: datetime
    planned_minutes: int = Field(ge=1, le=480)
    actual_focus_seconds: int = Field(ge=0)
    away_seconds: int = Field(default=0, ge=0)
    away_events: int = Field(default=0, ge=0)
    phone_lift_events: int = Field(default=0, ge=0)
    disconnect_events: int = Field(default=0, ge=0)
    status: SessionStatus
    subject_tag: str = "General Study"
    reflection: Optional[str] = None


class FocusSessionRecord(BaseModel):
    id: str
    user_id: str
    local_date: str
    start_time: str
    started_at: datetime
    ended_at: datetime
    planned_minutes: int
    actual_focus_seconds: int
    away_seconds: int
    away_events: int
    phone_lift_events: int
    disconnect_events: int
    status: SessionStatus
    xp_earned: int
    subject_tag: str
    reflection: Optional[str] = None


class ReflectionPatch(BaseModel):
    reflection: str = Field(max_length=2000)


# --- Analytics & Gamification ---

class AnalyticsSummary(BaseModel):
    total_focus_minutes: int
    completed_sessions: int
    total_sessions: int
    completion_rate: int
    average_session_minutes: int
    total_away_events: int
    total_phone_lift_events: int


class LevelInfoSchema(BaseModel):
    level: int
    current_xp: int
    current_level_threshold: int
    next_level_threshold: Optional[int] = None
    progress_percent: int
    xp_to_next_level: int


class StreakInfoSchema(BaseModel):
    current_streak: int
    longest_streak: int
    today_focus_minutes: int
    today_qualified: bool
    recoveries_used_this_month: int
    recoveries_remaining: int
    recovered_dates: list[str]


class AchievementStatusSchema(BaseModel):
    id: str
    category: str
    title_en: str
    title_id: str
    description_en: str
    description_id: str
    target: int
    progress: int
    unlocked: bool


class GamificationSummaryResponse(BaseModel):
    total_xp: int
    level_info: LevelInfoSchema
    streak_info: StreakInfoSchema
    achievements: list[AchievementStatusSchema]


# --- Device & Telemetry ---

class DevicePairRequest(BaseModel):
    hardware_id: str = Field(min_length=3, max_length=120)
    device_name: str = Field(default="FocusLamp FL-01", max_length=120)
    firmware_version: str = Field(default="", max_length=32)
    setup_id: Optional[str] = Field(default=None, min_length=3, max_length=120)
    pairing_token: Optional[str] = Field(default=None, min_length=16, max_length=512)


class DeviceCommandRequest(BaseModel):
    lamp_on: Optional[bool] = None
    lamp_brightness: Optional[int] = Field(default=None, ge=0, le=100)
    lamp_color_temp_k: Optional[int] = Field(default=None, ge=2700, le=6500)
    dnd_active: Optional[bool] = None


class DeviceTelemetryIn(BaseModel):
    phone_docked: bool
    user_present: bool
    ambient_light_lux: float = Field(ge=0)
    signal_strength_dbm: int = Field(le=0, ge=-120)


class DeviceResponse(BaseModel):
    id: str
    user_id: str
    hardware_id: str
    device_name: str
    firmware_version: str
    connected: bool
    connection_status: str
    lamp_on: bool
    lamp_brightness: int
    lamp_color_temp_k: int
    phone_docked: bool
    user_present: bool
    ambient_light_lux: float
    signal_strength_dbm: int
    dnd_active: bool
    wifi_connected: bool
    last_sync_at: Optional[datetime] = None
    is_simulated: bool


# --- AI & ML ---

class AiChatRequest(BaseModel):
    conversation_id: Optional[str] = None
    message: str = Field(min_length=1, max_length=4000)
    language: Literal["en", "id"] = "en"


class AiChatResponse(BaseModel):
    ok: bool = True
    conversation_id: str
    message_id: str
    reply: str
    model: str


# --- Notifications ---

class NotificationResponse(BaseModel):
    id: str
    event_id: str
    category: str
    title_en: str
    title_id: str
    message_en: str
    message_id: str
    read: bool
    group_key: Optional[str] = None
    created_at: datetime
