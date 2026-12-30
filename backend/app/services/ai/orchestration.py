from __future__ import annotations

import json
import logging
import time
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ValidationError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AppError
from app.models import RunStatus, WorkflowRun, WorkflowStage
from app.services.ai.base import AIProvider, AIProviderError
from app.services.ai.demo_provider import DemoProvider
from app.services.ai.openai_provider import OpenAIProvider
from app.services.ai.prompts.templates import GLOBAL_SYSTEM_PROMPT, build_repair_prompt

logger = logging.getLogger("brainstorm.ai")


def select_provider(settings: Settings) -> AIProvider:
    if settings.ai_live_configured:
        return OpenAIProvider(settings)
    if settings.demo_mode:
        return DemoProvider()
    raise AppError(
        code="AI_NOT_CONFIGURED",
        message="No AI provider is configured on the server.",
        status_code=503,
    )


def _strip_json_fences(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


def run_structured_task[SchemaT: BaseModel](
    *,
    db: Session,
    settings: Settings,
    project_id: UUID,
    stage: WorkflowStage,
    task: str,
    user_prompt: str,
    context: dict[str, Any],
    schema: type[SchemaT],
    provider_override: AIProvider | None = None,
) -> tuple[SchemaT, WorkflowRun, bool]:
    """Execute a typed AI task with schema validation and at most one repair retry."""
    provider = provider_override or select_provider(settings)
    is_demo = provider.name == "demo"
    started = time.perf_counter()

    run = WorkflowRun(
        project_id=project_id,
        stage=stage,
        input_json={"task": task},
        output_json=None,
        model_provider=provider.name,
        model_name=provider.model_name,
        status=RunStatus.PENDING,
    )
    db.add(run)
    db.flush()

    attempt_prompt = user_prompt
    total_prompt_tokens = 0
    total_completion_tokens = 0
    saw_tokens = False
    last_error = "Invalid JSON response."

    for attempt in range(2):
        try:
            raw = provider.complete_json(
                task=task,
                system_prompt=GLOBAL_SYSTEM_PROMPT,
                user_prompt=attempt_prompt,
                context=context,
            )
        except AIProviderError as exc:
            run.status = RunStatus.FAILED
            run.error_code = exc.code
            run.duration_ms = round((time.perf_counter() - started) * 1000)
            db.commit()
            raise AppError(exc.code, exc.message, status_code=exc.status_code) from exc

        if raw.prompt_tokens is not None:
            total_prompt_tokens += raw.prompt_tokens
            saw_tokens = True
        if raw.completion_tokens is not None:
            total_completion_tokens += raw.completion_tokens
            saw_tokens = True

        cleaned = _strip_json_fences(raw.content)
        try:
            parsed_obj = json.loads(cleaned)
            validated = schema.model_validate(parsed_obj)
        except (ValueError, ValidationError) as exc:
            last_error = str(exc)[:400]
            if attempt == 0:
                logger.info(
                    "AI output failed validation; attempting single repair retry",
                    extra={"fields": {"task": task, "provider": provider.name}},
                )
                attempt_prompt = build_repair_prompt(raw.content, last_error)
                continue
            run.status = RunStatus.FAILED
            run.error_code = "AI_INVALID_OUTPUT"
            run.duration_ms = round((time.perf_counter() - started) * 1000)
            db.commit()
            raise AppError(
                code="AI_INVALID_OUTPUT",
                message=(
                    "The AI returned an invalid structured response. Your input is saved — "
                    "please try again."
                ),
                status_code=502,
            ) from exc

        run.status = RunStatus.SUCCEEDED
        run.output_json = validated.model_dump(mode="json")
        run.model_provider = raw.provider
        run.model_name = raw.model
        run.prompt_tokens = total_prompt_tokens if saw_tokens else None
        run.completion_tokens = total_completion_tokens if saw_tokens else None
        run.duration_ms = round((time.perf_counter() - started) * 1000)
        db.commit()
        db.refresh(run)
        return validated, run, is_demo

    # Unreachable due to loop return/raise, kept for strict mypy.
    raise AppError("AI_INVALID_OUTPUT", last_error, status_code=502)
