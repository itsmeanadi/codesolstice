from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Validated runtime configuration loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_env: Literal["development", "test", "production"] = "development"
    app_name: str = "Brainstorm API"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"

    database_url: str = "sqlite:///./brainstorm.db"

    session_secret: str = Field(default="dev-only-insecure-secret-change-me-32ch", min_length=16)
    session_ttl_hours: int = Field(default=168, ge=1, le=720)
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    demo_mode: bool = False
    allow_public_demo: bool = False

    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    openai_timeout_seconds: float = Field(default=30.0, ge=1.0, le=120.0)
    openai_max_output_tokens: int = Field(default=2000, ge=256, le=8000)

    perplexity_api_key: str = ""
    perplexity_enabled: bool = False

    max_request_bytes: int = Field(default=1_048_576, ge=16_384, le=10_485_760)
    rate_limit_auth_per_minute: int = Field(default=20, ge=1, le=600)
    rate_limit_ai_per_minute: int = Field(default=20, ge=1, le=300)

    @field_validator("database_url")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("DATABASE_URL must not be empty.")
        # Normalize Heroku/Render-style postgres:// URLs for SQLAlchemy + psycopg3.
        if trimmed.startswith("postgres://"):
            return "postgresql+psycopg://" + trimmed[len("postgres://") :]
        if trimmed.startswith("postgresql://"):
            return "postgresql+psycopg://" + trimmed[len("postgresql://") :]
        return trimmed

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    @property
    def ai_live_configured(self) -> bool:
        return bool(self.openai_api_key.strip())

    @model_validator(mode="after")
    def validate_production_settings(self) -> Settings:
        if self.app_env == "production":
            if self.session_secret.startswith("dev-only") or len(self.session_secret) < 32:
                raise ValueError(
                    "SESSION_SECRET must be a strong random value of at least 32 characters "
                    "in production."
                )
            if self.is_sqlite:
                raise ValueError("PostgreSQL DATABASE_URL is required in production.")
            if not self.cookie_secure:
                raise ValueError("COOKIE_SECURE must be true in production.")
            if "*" in self.cors_origin_list:
                raise ValueError("Wildcard CORS origins are not allowed in production.")
            if self.demo_mode and not self.allow_public_demo:
                raise ValueError(
                    "DEMO_MODE must be false in production unless ALLOW_PUBLIC_DEMO=true is "
                    "explicitly set for a public hackathon demo."
                )
        if self.perplexity_enabled and not self.perplexity_api_key.strip():
            raise ValueError("PERPLEXITY_API_KEY is required when PERPLEXITY_ENABLED=true.")
        return self


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
