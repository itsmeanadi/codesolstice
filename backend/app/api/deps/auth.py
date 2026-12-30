from __future__ import annotations

import hmac
from collections.abc import Generator
from typing import cast

from fastapi import Depends, Request, status
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.core.errors import AppError
from app.core.rate_limit import InMemoryRateLimiter
from app.core.security import (
    CSRF_COOKIE_NAME,
    CSRF_HEADER_NAME,
    SESSION_COOKIE_NAME,
    parse_session_token,
)
from app.models import User


def get_app_settings(request: Request) -> Settings:
    return cast(Settings, request.app.state.settings)


def get_db_session(request: Request) -> Generator[Session, None, None]:
    session_factory = cast(sessionmaker[Session], request.app.state.session_factory)
    db = session_factory()
    try:
        yield db
    finally:
        db.close()


def get_rate_limiter(request: Request) -> InMemoryRateLimiter:
    return cast(InMemoryRateLimiter, request.app.state.rate_limiter)


def _client_key(request: Request, prefix: str) -> str:
    host = request.client.host if request.client else "unknown"
    return f"{prefix}:{host}"


def enforce_auth_rate_limit(
    request: Request,
    settings: Settings = Depends(get_app_settings),
    limiter: InMemoryRateLimiter = Depends(get_rate_limiter),
) -> None:
    limiter.check(_client_key(request, "auth"), settings.rate_limit_auth_per_minute)


def enforce_ai_rate_limit(
    request: Request,
    settings: Settings = Depends(get_app_settings),
    limiter: InMemoryRateLimiter = Depends(get_rate_limiter),
) -> None:
    limiter.check(_client_key(request, "ai"), settings.rate_limit_ai_per_minute)


def get_current_user(
    request: Request,
    db: Session = Depends(get_db_session),
    settings: Settings = Depends(get_app_settings),
) -> User:
    token = request.cookies.get(SESSION_COOKIE_NAME)
    if not token:
        raise AppError(
            code="UNAUTHORIZED",
            message="Please sign in to continue.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    user_id = parse_session_token(token, settings)
    if user_id is None:
        raise AppError(
            code="UNAUTHORIZED",
            message="Your session has expired. Please sign in again.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    user = db.get(User, user_id)
    if user is None:
        raise AppError(
            code="UNAUTHORIZED",
            message="Your session is no longer valid. Please sign in again.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    return user


def verify_csrf(request: Request) -> None:
    """Validate double-submit CSRF cookie/header on state-changing requests."""
    if request.method.upper() in {"GET", "HEAD", "OPTIONS"}:
        return
    cookie_token = request.cookies.get(CSRF_COOKIE_NAME, "")
    header_token = request.headers.get(CSRF_HEADER_NAME, "")
    if not cookie_token or not header_token:
        raise AppError(
            code="CSRF_FAILED",
            message="Security token missing. Please refresh the page and try again.",
            status_code=status.HTTP_403_FORBIDDEN,
        )
    if not hmac.compare_digest(cookie_token, header_token):
        raise AppError(
            code="CSRF_FAILED",
            message="Security token mismatch. Please refresh the page and try again.",
            status_code=status.HTTP_403_FORBIDDEN,
        )
