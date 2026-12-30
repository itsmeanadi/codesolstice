from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_health_endpoint_returns_safe_metadata() -> None:
    cfg = Settings(
        app_env="test",
        database_url="sqlite:///:memory:",
        session_secret="test-secret-with-at-least-32-characters",
        demo_mode=True,
    )
    client = TestClient(create_app(cfg))

    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["ai_provider"] == "demo"
    assert response.headers["X-Request-ID"]
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"


def test_ready_endpoint_checks_database() -> None:
    cfg = Settings(
        app_env="test",
        database_url="sqlite:///:memory:",
        session_secret="test-secret-with-at-least-32-characters",
    )
    client = TestClient(create_app(cfg))

    response = client.get("/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready", "database": "ok"}


def test_unknown_route_uses_standard_error_envelope() -> None:
    cfg = Settings(
        app_env="test",
        database_url="sqlite:///:memory:",
        session_secret="test-secret-with-at-least-32-characters",
    )
    client = TestClient(create_app(cfg))

    response = client.get("/api/v1/does-not-exist")
    assert response.status_code == 404
    body = response.json()
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["error"]["request_id"]


def test_production_settings_reject_insecure_defaults() -> None:
    import pytest

    with pytest.raises(ValueError, match="SESSION_SECRET"):
        Settings(
            app_env="production",
            database_url="postgresql+psycopg://u:p@localhost:5432/brainstorm",
            session_secret="dev-only-insecure-secret-change-me-32ch",
            cookie_secure=True,
            demo_mode=False,
        )

    with pytest.raises(ValueError, match="PostgreSQL"):
        Settings(
            app_env="production",
            database_url="sqlite:///./brainstorm.db",
            session_secret="a" * 40,
            cookie_secure=True,
            demo_mode=False,
        )


def test_postgres_url_normalization() -> None:
    cfg = Settings(
        app_env="test",
        database_url="postgres://user:pass@host:5432/db",
        session_secret="test-secret-with-at-least-32-characters",
    )
    assert cfg.database_url == "postgresql+psycopg://user:pass@host:5432/db"
