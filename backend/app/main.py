from __future__ import annotations

import logging
import time
from collections.abc import Awaitable, Callable
from uuid import uuid4

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import sessionmaker

from app.api.routes.auth import router as auth_router
from app.api.routes.health import router as health_router
from app.api.routes.projects import router as projects_router
from app.api.routes.workflow import router as workflow_router
from app.core.config import Settings, get_settings
from app.core.errors import error_envelope, register_exception_handlers
from app.core.logging import configure_logging, request_id_ctx
from app.core.rate_limit import InMemoryRateLimiter
from app.db.session import build_engine

logger = logging.getLogger("brainstorm.http")


def create_app(settings: Settings | None = None) -> FastAPI:
    cfg = settings or get_settings()
    configure_logging(cfg.log_level)

    engine = build_engine(cfg.database_url)
    session_factory = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )

    app = FastAPI(
        title=cfg.app_name,
        version="0.1.0",
        docs_url="/docs" if cfg.app_env != "production" else None,
        redoc_url="/redoc" if cfg.app_env != "production" else None,
    )
    app.state.settings = cfg
    app.state.engine = engine
    app.state.session_factory = session_factory
    app.state.rate_limiter = InMemoryRateLimiter(window_seconds=60)

    register_exception_handlers(app)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-CSRF-Token", "X-Request-ID"],
    )

    @app.middleware("http")
    async def request_context_and_security(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        incoming_id = request.headers.get("X-Request-ID", "").strip()
        req_id = incoming_id[:64] if incoming_id else str(uuid4())
        token = request_id_ctx.set(req_id)
        started = time.perf_counter()

        try:
            content_length = request.headers.get("content-length")
            if content_length:
                try:
                    if int(content_length) > cfg.max_request_bytes:
                        return JSONResponse(
                            status_code=413,
                            content=error_envelope(
                                "PAYLOAD_TOO_LARGE",
                                "Request body exceeds the maximum allowed size.",
                                request_id=req_id,
                            ),
                        )
                except ValueError:
                    return JSONResponse(
                        status_code=400,
                        content=error_envelope(
                            "BAD_REQUEST",
                            "Invalid Content-Length header.",
                            request_id=req_id,
                        ),
                    )

            response = await call_next(request)
            response.headers["X-Request-ID"] = req_id
            response.headers["X-Content-Type-Options"] = "nosniff"
            response.headers["X-Frame-Options"] = "DENY"
            response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
            if cfg.app_env == "production":
                response.headers["Strict-Transport-Security"] = (
                    "max-age=31536000; includeSubDomains"
                )
            duration_ms = round((time.perf_counter() - started) * 1000, 1)
            logger.info(
                "request completed",
                extra={
                    "fields": {
                        "method": request.method,
                        "path": request.url.path,
                        "status_code": response.status_code,
                        "duration_ms": duration_ms,
                    }
                },
            )
            return response
        finally:
            request_id_ctx.reset(token)

    app.include_router(health_router)
    app.include_router(auth_router)
    app.include_router(projects_router)
    app.include_router(workflow_router)
    return app


app = create_app()
