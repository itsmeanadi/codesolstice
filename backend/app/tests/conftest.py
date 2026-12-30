from __future__ import annotations

from collections.abc import Callable
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.security import CSRF_COOKIE_NAME
from app.db.base import Base
from app.main import create_app


@pytest.fixture
def make_client(tmp_path: Path) -> Callable[..., TestClient]:
    counter = {"n": 0}

    def _factory(
        *,
        demo_mode: bool = True,
        rate_limit_auth_per_minute: int = 50,
        rate_limit_ai_per_minute: int = 50,
    ) -> TestClient:
        counter["n"] += 1
        db_file = tmp_path / f"test_{counter['n']}.db"
        cfg = Settings(
            app_env="test",
            database_url=f"sqlite:///{db_file.as_posix()}",
            session_secret="test-secret-with-at-least-32-characters",
            demo_mode=demo_mode,
            rate_limit_auth_per_minute=rate_limit_auth_per_minute,
            rate_limit_ai_per_minute=rate_limit_ai_per_minute,
        )
        app = create_app(cfg)
        Base.metadata.create_all(bind=app.state.engine)
        return TestClient(app)

    return _factory


def csrf_headers(client: TestClient) -> dict[str, str]:
    token = client.cookies.get(CSRF_COOKIE_NAME, "")
    return {"X-CSRF-Token": token}


def register_user(
    client: TestClient,
    email: str = "alice@example.com",
    password: str = "StrongPass123!",
    display_name: str = "Alice",
) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "display_name": display_name},
    )
    assert res.status_code == 201, res.text
    return csrf_headers(client)
