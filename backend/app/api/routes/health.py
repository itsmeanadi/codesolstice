from __future__ import annotations

import logging
from typing import cast

from fastapi import APIRouter, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy import Engine, text
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import Settings

router = APIRouter(tags=["operations"])
logger = logging.getLogger("brainstorm.health")


@router.get("/health")
def health_check(request: Request) -> dict[str, str | bool]:
    settings = cast(Settings, request.app.state.settings)
    return {
        "status": "ok",
        "service": settings.app_name,
        "environment": settings.app_env,
        "demo_mode": settings.demo_mode,
        "ai_provider": "openai" if settings.ai_live_configured else "demo",
    }


@router.get("/ready")
def readiness_check(request: Request) -> JSONResponse:
    engine = cast(Engine, request.app.state.engine)
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        logger.warning(
            "Database readiness check failed",
            extra={"fields": {"error_type": type(exc).__name__}},
        )
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "not_ready", "database": "unavailable"},
        )
    return JSONResponse(
        status_code=status.HTTP_200_OK,
        content={"status": "ready", "database": "ok"},
    )
