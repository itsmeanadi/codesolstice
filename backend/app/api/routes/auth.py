from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps.auth import (
    enforce_auth_rate_limit,
    get_app_settings,
    get_current_user,
    get_db_session,
    verify_csrf,
)
from app.core.config import Settings
from app.core.errors import AppError
from app.core.security import (
    CSRF_COOKIE_NAME,
    clear_auth_cookies,
    ensure_csrf_cookie,
    hash_password,
    set_auth_cookies,
    verify_dummy_password,
    verify_password,
)
from app.models import User
from app.schemas.auth import DeleteAccountRequest, LoginRequest, RegisterRequest, UserResponse
from app.seed import seed_demo_project_for_user

router = APIRouter(prefix="/api/v1", tags=["auth"])

DEMO_EMAIL = "demo@brainstorm.local"
DEMO_DISPLAY_NAME = "Demo Thinker"


def _to_user_response(user: User) -> UserResponse:
    return UserResponse(
        id=str(user.id),
        email=user.email,
        display_name=user.display_name,
        is_demo=user.is_demo,
        created_at=user.created_at.isoformat(),
    )


@router.post(
    "/auth/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db_session),
    settings: Settings = Depends(get_app_settings),
) -> UserResponse:
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        raise AppError(
            code="EMAIL_TAKEN",
            message="An account with this email already exists.",
            status_code=status.HTTP_409_CONFLICT,
        )
    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        display_name=payload.display_name,
        is_demo=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    set_auth_cookies(response, user.id, settings)
    return _to_user_response(user)


@router.post(
    "/auth/login",
    response_model=UserResponse,
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db_session),
    settings: Settings = Depends(get_app_settings),
) -> UserResponse:
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None or user.password_hash is None:
        verify_dummy_password(payload.password)
        raise AppError(
            code="INVALID_CREDENTIALS",
            message="Email or password is incorrect.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    if not verify_password(user.password_hash, payload.password):
        raise AppError(
            code="INVALID_CREDENTIALS",
            message="Email or password is incorrect.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    set_auth_cookies(response, user.id, settings)
    return _to_user_response(user)


@router.post(
    "/auth/demo",
    response_model=UserResponse,
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def login_demo(
    response: Response,
    db: Session = Depends(get_db_session),
    settings: Settings = Depends(get_app_settings),
) -> UserResponse:
    if not settings.demo_mode:
        raise AppError(
            code="DEMO_DISABLED",
            message="Demo mode is not enabled in this environment.",
            status_code=status.HTTP_403_FORBIDDEN,
        )
    user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if user is None:
        user = User(
            email=DEMO_EMAIL,
            password_hash=None,
            display_name=DEMO_DISPLAY_NAME,
            is_demo=True,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        seed_demo_project_for_user(db, user)
    set_auth_cookies(response, user.id, settings)
    return _to_user_response(user)


@router.post(
    "/auth/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(verify_csrf)],
)
def logout(
    response: Response,
    settings: Settings = Depends(get_app_settings),
) -> None:
    clear_auth_cookies(response, settings)


@router.get("/me", response_model=UserResponse)
def read_me(
    request: Request,
    response: Response,
    user: User = Depends(get_current_user),
    settings: Settings = Depends(get_app_settings),
) -> UserResponse:
    ensure_csrf_cookie(response, request.cookies.get(CSRF_COOKIE_NAME), settings)
    return _to_user_response(user)


@router.delete(
    "/me",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(verify_csrf)],
)
def delete_me(
    payload: DeleteAccountRequest,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
    settings: Settings = Depends(get_app_settings),
) -> None:
    if not payload.confirm:
        raise AppError(
            code="CONFIRMATION_REQUIRED",
            message="Please confirm account deletion.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
    if (
        not user.is_demo
        and user.password_hash is not None
        and (not payload.password or not verify_password(user.password_hash, payload.password))
    ):
        raise AppError(
            code="INVALID_CREDENTIALS",
            message="Enter your current password to delete your account.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    user_id: UUID = user.id
    managed = db.get(User, user_id)
    if managed is not None:
        db.delete(managed)
        db.commit()
    clear_auth_cookies(response, settings)
