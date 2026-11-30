"""Initial FocusLamp PostgreSQL schema (Supabase-compatible).

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-11-30
"""
from alembic import op
import sqlalchemy as sa

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("pending_email", sa.String(255), nullable=True),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("role_label", sa.String(80), nullable=False, server_default="FocusLamp Member"),
        sa.Column("major", sa.String(120), nullable=False, server_default=""),
        sa.Column("avatar_url", sa.Text(), nullable=False, server_default=""),
        sa.Column("email_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("onboarding_completed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("welcome_greeting_seen", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_mock_data", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "user_preferences",
        sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("language", sa.String(8), nullable=False, server_default="en"),
        sa.Column("theme", sa.String(16), nullable=False, server_default="light"),
        sa.Column("default_focus_minutes", sa.Integer(), nullable=False, server_default="25"),
        sa.Column("daily_target_minutes", sa.Integer(), nullable=False, server_default="60"),
        sa.Column("notifications_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("sound_cues_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("study_reminders_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("notification_retention", sa.String(8), nullable=False, server_default="1m"),
        sa.Column("phone_lift_tolerance_seconds", sa.Integer(), nullable=False, server_default="10"),
    )

    op.create_table(
        "auth_tokens",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("kind", sa.String(32), nullable=False),
        sa.Column("token_hash", sa.String(128), nullable=False, unique=True),
        sa.Column("target_email", sa.String(255), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_auth_tokens_user_id", "auth_tokens", ["user_id"])

    op.create_table(
        "refresh_tokens",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(128), nullable=False, unique=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_refresh_tokens_user_id", "refresh_tokens", ["user_id"])

    op.create_table(
        "active_sessions",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("planned_minutes", sa.Integer(), nullable=False),
        sa.Column("subject_tag", sa.String(120), nullable=False, server_default="General Study"),
        sa.Column("state", sa.String(32), nullable=False, server_default="FOCUSING"),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("paused_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("accumulated_paused_seconds", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("away_seconds", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("away_events", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("phone_lift_events", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("disconnect_events", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "focus_sessions",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("local_date", sa.String(10), nullable=False),
        sa.Column("start_time", sa.String(5), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("planned_minutes", sa.Integer(), nullable=False),
        sa.Column("actual_focus_seconds", sa.Integer(), nullable=False),
        sa.Column("away_seconds", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("away_events", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("phone_lift_events", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("disconnect_events", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(32), nullable=False),
        sa.Column("xp_earned", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("subject_tag", sa.String(120), nullable=False, server_default="General Study"),
        sa.Column("reflection", sa.Text(), nullable=True),
        sa.Column("is_mock_data", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_index("ix_focus_sessions_user_id", "focus_sessions", ["user_id"])
    op.create_index("ix_focus_sessions_local_date", "focus_sessions", ["local_date"])

    op.create_table(
        "devices",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("hardware_id", sa.String(120), nullable=False, unique=True),
        sa.Column("device_name", sa.String(120), nullable=False, server_default="FocusLamp FL-01"),
        sa.Column("firmware_version", sa.String(32), nullable=False, server_default=""),
        sa.Column("connected", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("connection_status", sa.String(32), nullable=False, server_default="Disconnected"),
        sa.Column("lamp_on", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("lamp_brightness", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("lamp_color_temp_k", sa.Integer(), nullable=False, server_default="4000"),
        sa.Column("phone_docked", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("user_present", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("ambient_light_lux", sa.Float(), nullable=False, server_default="0"),
        sa.Column("signal_strength_dbm", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("dnd_active", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("wifi_connected", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("last_sync_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_simulated", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_index("ix_devices_user_id", "devices", ["user_id"])

    op.create_table(
        "device_telemetry",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("device_id", sa.String(64), sa.ForeignKey("devices.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("phone_docked", sa.Boolean(), nullable=False),
        sa.Column("user_present", sa.Boolean(), nullable=False),
        sa.Column("ambient_light_lux", sa.Float(), nullable=False),
        sa.Column("signal_strength_dbm", sa.Integer(), nullable=False),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_device_telemetry_device_id", "device_telemetry", ["device_id"])

    op.create_table(
        "notifications",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("event_id", sa.String(120), nullable=False),
        sa.Column("category", sa.String(32), nullable=False),
        sa.Column("title_en", sa.String(200), nullable=False),
        sa.Column("title_id", sa.String(200), nullable=False),
        sa.Column("message_en", sa.Text(), nullable=False),
        sa.Column("message_id", sa.Text(), nullable=False),
        sa.Column("read", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("group_key", sa.String(64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "event_id", name="uq_notifications_user_event"),
    )

    op.create_table(
        "chat_conversations",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(160), nullable=False, server_default="New conversation"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "chat_messages",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("conversation_id", sa.String(64), sa.ForeignKey("chat_conversations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role", sa.String(16), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("status", sa.String(16), nullable=False, server_default="sent"),
        sa.Column("error_code", sa.String(64), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "fact_explorations",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("fact_id", sa.String(64), nullable=False),
        sa.Column("explored_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "fact_id", name="uq_fact_user"),
    )


def downgrade() -> None:
    op.drop_table("fact_explorations")
    op.drop_table("chat_messages")
    op.drop_table("chat_conversations")
    op.drop_table("notifications")
    op.drop_table("device_telemetry")
    op.drop_table("devices")
    op.drop_table("focus_sessions")
    op.drop_table("active_sessions")
    op.drop_table("refresh_tokens")
    op.drop_table("auth_tokens")
    op.drop_table("user_preferences")
    op.drop_table("users")
