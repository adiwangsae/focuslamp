from functools import lru_cache
from typing import Literal
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    focuslamp_env: Literal["development", "testing", "staging", "production"] = "development"

    # Database (PostgreSQL / Supabase compatible)
    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/focuslamp"
    database_ssl_require: bool = False

    # Security / JWT
    jwt_secret: str = "dev-insecure-secret-change-me-in-production-32chars"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    refresh_token_expire_days: int = 30

    # CORS
    cors_origins: str = "http://localhost:3000,http://localhost:5173"

    # AI (Gemini)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-4-hydrogen"

    # Email Abstraction
    email_provider: Literal["console", "smtp"] = "console"
    email_from: str = "no-reply@focuslamp.local"
    app_base_url: str = "http://localhost:3000"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""

    # MQTT / EMQX Configuration
    mqtt_broker_host: str = "localhost"
    mqtt_broker_port: int = 1883
    mqtt_use_tls: bool = False
    mqtt_username: str = ""
    mqtt_password: str = ""
    mqtt_topic_prefix: str = "focuslamp"

    @property
    def async_database_url(self) -> str:
        url = self.database_url.strip()
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql+asyncpg://", 1)
        if url.startswith("postgresql://") and "+asyncpg" not in url:
            return url.replace("postgresql://", "postgresql+asyncpg://", 1)
        return url

    @property
    def sync_database_url(self) -> str:
        url = self.database_url.strip()
        if url.startswith("postgres://"):
            return url.replace("postgres://", "postgresql+psycopg2://", 1)
        if url.startswith("postgresql+asyncpg://"):
            return url.replace("postgresql+asyncpg://", "postgresql+psycopg2://", 1)
        return url

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


def clear_settings_cache() -> None:
    """Call this in tests to reset the cached Settings singleton."""
    get_settings.cache_clear()
