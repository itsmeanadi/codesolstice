from __future__ import annotations

from collections.abc import Callable

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import SESSION_COOKIE_NAME
from app.models import Project, User
from app.tests.conftest import csrf_headers, register_user


def test_register_hashes_password_with_argon2_and_sets_httponly_cookie(
    make_client: Callable[..., TestClient],
) -> None:
    client = make_client()
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "  Alice@Example.COM ",
            "password": "MySecretPassword9!",
            "display_name": "Alice",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["email"] == "alice@example.com"
    assert data["is_demo"] is False
    set_cookie_header = res.headers.get("set-cookie", "").lower()
    assert "httponly" in set_cookie_header
    assert "samesite=lax" in set_cookie_header

    with Session(client.app.state.engine) as db:  # type: ignore[attr-defined]
        user = db.scalar(select(User).where(User.email == "alice@example.com"))
        assert user is not None
        assert user.password_hash is not None
        assert user.password_hash.startswith("$argon2id$")
        assert "MySecretPassword9!" not in user.password_hash


def test_duplicate_email_and_safe_login_errors(make_client: Callable[..., TestClient]) -> None:
    client = make_client()
    register_user(client, email="bob@example.com", password="CorrectPassword1!")

    dup = client.post(
        "/api/v1/auth/register",
        json={"email": "bob@example.com", "password": "OtherPassword1!", "display_name": "Bob"},
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "EMAIL_TAKEN"

    wrong_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "bob@example.com", "password": "wrong"},
    )
    unknown_email = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "wrong"},
    )
    assert wrong_pw.status_code == 401
    assert unknown_email.status_code == 401
    assert wrong_pw.json()["error"]["message"] == unknown_email.json()["error"]["message"]


def test_tampered_session_and_csrf_protection(make_client: Callable[..., TestClient]) -> None:
    client = make_client()
    assert client.get("/api/v1/me").status_code == 401

    headers = register_user(client)
    assert client.get("/api/v1/me").status_code == 200

    # Logout without CSRF header must fail with 403.
    missing_csrf = client.post("/api/v1/auth/logout")
    assert missing_csrf.status_code == 403
    assert missing_csrf.json()["error"]["code"] == "CSRF_FAILED"

    # Logout with wrong CSRF header must fail with 403.
    bad_csrf = client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": "wrong-token"})
    assert bad_csrf.status_code == 403

    # Valid CSRF header logs out cleanly.
    ok_logout = client.post("/api/v1/auth/logout", headers=headers)
    assert ok_logout.status_code == 204
    assert client.get("/api/v1/me").status_code == 401

    # Tampered session cookie rejected.
    client.cookies.set(SESSION_COOKIE_NAME, "tampered.signature")
    assert client.get("/api/v1/me").status_code == 401


def test_demo_login_gated_by_demo_mode(make_client: Callable[..., TestClient]) -> None:
    disabled_client = make_client(demo_mode=False)
    res_disabled = disabled_client.post("/api/v1/auth/demo")
    assert res_disabled.status_code == 403
    assert res_disabled.json()["error"]["code"] == "DEMO_DISABLED"

    enabled_client = make_client(demo_mode=True)
    res_enabled = enabled_client.post("/api/v1/auth/demo")
    assert res_enabled.status_code == 200
    assert res_enabled.json()["is_demo"] is True
    assert enabled_client.get("/api/v1/me").status_code == 200


def test_auth_rate_limit_returns_429(make_client: Callable[..., TestClient]) -> None:
    client = make_client(rate_limit_auth_per_minute=3)
    for _ in range(3):
        r = client.post("/api/v1/auth/login", json={"email": "a@b.com", "password": "x"})
        assert r.status_code == 401
    limited = client.post("/api/v1/auth/login", json={"email": "a@b.com", "password": "x"})
    assert limited.status_code == 429
    assert limited.json()["error"]["code"] == "RATE_LIMITED"


def test_delete_account_requires_password_and_cascades_projects(
    make_client: Callable[..., TestClient],
) -> None:
    client = make_client()
    headers = register_user(client, email="carol@example.com", password="DeleteMePass1!")
    created = client.post(
        "/api/v1/projects",
        json={"title": "Temp project", "original_prompt": "Testing cascade deletion on user."},
        headers=headers,
    )
    assert created.status_code == 201

    wrong = client.request(
        "DELETE",
        "/api/v1/me",
        json={"confirm": True, "password": "wrong"},
        headers=csrf_headers(client),
    )
    assert wrong.status_code == 401

    ok = client.request(
        "DELETE",
        "/api/v1/me",
        json={"confirm": True, "password": "DeleteMePass1!"},
        headers=csrf_headers(client),
    )
    assert ok.status_code == 204
    assert client.get("/api/v1/me").status_code == 401

    with Session(client.app.state.engine) as db:  # type: ignore[attr-defined]
        assert db.scalars(select(Project)).all() == []
