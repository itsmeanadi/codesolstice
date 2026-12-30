from __future__ import annotations

from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4

from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AppError
from app.models import (
    Decision,
    ExecutionItem,
    Option,
    Project,
    ProjectEvent,
    ProjectStatus,
    RunStatus,
    WorkflowRun,
    WorkflowStage,
)
from app.schemas.projects import ProjectDetailResponse
from app.schemas.workflow import (
    ContextSummaryOutput,
    ContextUpdateRequest,
    ExploreOutput,
    ExploreRequest,
    ExploreResponse,
    OptionResponse,
    OptionUpdateRequest,
    UnderstandAnswerRequest,
    UnderstandQuestionOutput,
    UnderstandQuestionResponse,
    WorkflowRunResponse,
)
from app.services.ai.base import AIProvider
from app.services.ai.orchestration import run_structured_task
from app.services.ai.prompts.templates import (
    build_explore_prompt,
    build_understand_question_prompt,
    build_understand_summary_prompt,
)
from app.services.projects import get_owned_project, get_project_detail

DOWNSTREAM_AFTER_UNDERSTAND = ["explore", "challenge", "decide", "execute"]
STAGE_RANK: dict[ProjectStatus, int] = {
    ProjectStatus.UNDERSTAND: 0,
    ProjectStatus.EXPLORE: 1,
    ProjectStatus.CHALLENGE: 2,
    ProjectStatus.DECIDE: 3,
    ProjectStatus.EXECUTE: 4,
    ProjectStatus.COMPLETED: 5,
    ProjectStatus.ARCHIVED: -1,
}


def _ctx_dict(project: Project) -> dict[str, Any]:
    return dict(project.context_json) if isinstance(project.context_json, dict) else {}


def _clean_list(values: list[str]) -> list[str]:
    return [item.strip() for item in values if item and item.strip()]


def _mark_stale(project: Project, stages: list[str]) -> None:
    existing = (
        list(project.stale_stages_json) if isinstance(project.stale_stages_json, list) else []
    )
    merged = list(dict.fromkeys([*existing, *stages]))
    project.stale_stages_json = merged


def _clear_stale(project: Project, stage: str) -> None:
    existing = (
        list(project.stale_stages_json) if isinstance(project.stale_stages_json, list) else []
    )
    project.stale_stages_json = [item for item in existing if item != stage]


def _to_option_response(opt: Option) -> OptionResponse:
    return OptionResponse(
        id=opt.id,
        project_id=opt.project_id,
        title=opt.title,
        description=opt.description,
        rationale=opt.rationale,
        benefits=list(opt.benefits_json) if isinstance(opt.benefits_json, list) else [],
        tradeoffs=list(opt.tradeoffs_json) if isinstance(opt.tradeoffs_json, list) else [],
        prerequisites=(
            list(opt.prerequisites_json) if isinstance(opt.prerequisites_json, list) else []
        ),
        open_questions=(
            list(opt.open_questions_json) if isinstance(opt.open_questions_json, list) else []
        ),
        is_selected=opt.is_selected,
        is_rejected=opt.is_rejected,
        is_user_edited=opt.is_user_edited,
        created_at=opt.created_at,
        updated_at=opt.updated_at,
    )


def _advance_status(project: Project, target: ProjectStatus) -> None:
    if project.status == ProjectStatus.ARCHIVED:
        return
    if STAGE_RANK.get(target, 0) > STAGE_RANK.get(project.status, 0):
        project.status = target


# ---------------------------------------------------------------------------
# Understand
# ---------------------------------------------------------------------------


def ask_next_question(
    db: Session,
    settings: Settings,
    user_id: UUID,
    project_id: UUID,
    *,
    provider_override: AIProvider | None = None,
) -> UnderstandQuestionResponse:
    project = get_owned_project(db, user_id, project_id)
    ctx = _ctx_dict(project)
    history = ctx.get("clarification_history", [])
    if not isinstance(history, list):
        history = []

    ai_context = {
        "title": project.title,
        "original_prompt": project.original_prompt,
        "clarification_history": history,
    }
    output, run, is_demo = run_structured_task(
        db=db,
        settings=settings,
        project_id=project.id,
        stage=WorkflowStage.UNDERSTAND,
        task="understand_question",
        user_prompt=build_understand_question_prompt(ai_context),
        context=ai_context,
        schema=UnderstandQuestionOutput,
        provider_override=provider_override,
    )
    q_id = None if output.ready_for_summary or not output.question else str(uuid4())
    return UnderstandQuestionResponse(
        question_id=q_id,
        question=None if output.ready_for_summary else output.question,
        why_it_matters=output.why_it_matters,
        ready_for_summary=output.ready_for_summary or not output.question,
        asked_count=len(history),
        provider=run.model_provider or "demo",
        is_demo_output=is_demo,
    )


def record_answer(
    db: Session,
    user_id: UUID,
    project_id: UUID,
    payload: UnderstandAnswerRequest,
) -> ProjectDetailResponse:
    project = get_owned_project(db, user_id, project_id)
    if not payload.skipped and not payload.not_sure and not payload.answer:
        raise AppError(
            code="VALIDATION_ERROR",
            message="Provide an answer, or choose Skip / Not sure.",
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        )

    ctx = _ctx_dict(project)
    history = ctx.get("clarification_history", [])
    if not isinstance(history, list):
        history = []

    entry = {
        "id": payload.question_id or str(uuid4()),
        "question": payload.question.strip(),
        "why_it_matters": payload.why_it_matters.strip(),
        "answer": None if (payload.skipped or payload.not_sure) else payload.answer,
        "skipped": payload.skipped,
        "not_sure": payload.not_sure,
        "answered_at": datetime.now(UTC).isoformat(),
    }
    history.append(entry)
    ctx["clarification_history"] = history
    project.context_json = ctx

    db.add(
        ProjectEvent(
            project_id=project.id,
            event_type="understand.answer_saved",
            payload_json={"skipped": payload.skipped, "not_sure": payload.not_sure},
        )
    )
    db.commit()
    return get_project_detail(db, user_id, project.id)


def summarize_context(
    db: Session,
    settings: Settings,
    user_id: UUID,
    project_id: UUID,
    *,
    provider_override: AIProvider | None = None,
) -> ProjectDetailResponse:
    project = get_owned_project(db, user_id, project_id)
    ctx = _ctx_dict(project)
    history = ctx.get("clarification_history", [])
    if not isinstance(history, list):
        history = []

    ai_context = {
        "title": project.title,
        "original_prompt": project.original_prompt,
        "clarification_history": history,
        "existing_objective": project.objective,
    }
    summary, _run, is_demo = run_structured_task(
        db=db,
        settings=settings,
        project_id=project.id,
        stage=WorkflowStage.UNDERSTAND,
        task="understand_summary",
        user_prompt=build_understand_summary_prompt(ai_context),
        context=ai_context,
        schema=ContextSummaryOutput,
        provider_override=provider_override,
    )

    # Preserve clarification history and flag that user should review/confirm summary.
    ctx.update(summary.model_dump())
    ctx["clarification_history"] = history
    ctx["is_demo_output"] = is_demo
    project.context_json = ctx
    if not project.objective:
        project.objective = summary.objective
    db.add(
        ProjectEvent(
            project_id=project.id,
            event_type="understand.summary_generated",
            payload_json={"is_demo": is_demo},
        )
    )
    db.commit()
    return get_project_detail(db, user_id, project.id)


def _summary_snapshot(
    data: dict[str, Any], fallback_objective: str | None = None
) -> dict[str, Any]:
    return {
        "objective": str(data.get("objective") or fallback_objective or "").strip(),
        "current_knowledge": _clean_list(list(data.get("current_knowledge") or [])),
        "constraints": _clean_list(list(data.get("constraints") or [])),
        "prior_attempts": _clean_list(list(data.get("prior_attempts") or [])),
        "success_criteria": _clean_list(list(data.get("success_criteria") or [])),
        "unknowns": _clean_list(list(data.get("unknowns") or [])),
        "summary_for_user_confirmation": str(
            data.get("summary_for_user_confirmation") or ""
        ).strip(),
    }


def _populated_downstream_stages(db: Session, project_id: UUID) -> list[str]:
    stages: list[str] = []
    if db.scalar(select(Option.id).where(Option.project_id == project_id).limit(1)) is not None:
        stages.append("explore")
    if (
        db.scalar(
            select(WorkflowRun.id)
            .where(
                WorkflowRun.project_id == project_id,
                WorkflowRun.stage == WorkflowStage.CHALLENGE,
                WorkflowRun.status == RunStatus.SUCCEEDED,
            )
            .limit(1)
        )
        is not None
    ):
        stages.append("challenge")
    has_decide_run = (
        db.scalar(
            select(WorkflowRun.id)
            .where(
                WorkflowRun.project_id == project_id,
                WorkflowRun.stage == WorkflowStage.DECIDE,
                WorkflowRun.status == RunStatus.SUCCEEDED,
            )
            .limit(1)
        )
        is not None
    )
    has_decision = (
        db.scalar(select(Decision.id).where(Decision.project_id == project_id).limit(1))
        is not None
    )
    if has_decide_run or has_decision:
        stages.append("decide")
    if (
        db.scalar(
            select(ExecutionItem.id).where(ExecutionItem.project_id == project_id).limit(1)
        )
        is not None
    ):
        stages.append("execute")
    return stages


def update_context(
    db: Session,
    user_id: UUID,
    project_id: UUID,
    payload: ContextUpdateRequest,
) -> ProjectDetailResponse:
    project = get_owned_project(db, user_id, project_id)
    ctx = _ctx_dict(project)
    history = ctx.get("clarification_history", [])
    is_demo_prev = bool(ctx.get("is_demo_output", False))

    was_confirmed = project.context_confirmed
    prev_summary = _summary_snapshot(ctx, fallback_objective=project.objective)
    new_summary = {
        "objective": payload.objective.strip(),
        "current_knowledge": _clean_list(payload.current_knowledge),
        "constraints": _clean_list(payload.constraints),
        "prior_attempts": _clean_list(payload.prior_attempts),
        "success_criteria": _clean_list(payload.success_criteria),
        "unknowns": _clean_list(payload.unknowns),
        "summary_for_user_confirmation": payload.summary_for_user_confirmation.strip(),
    }
    context_changed = new_summary != prev_summary

    ctx = {
        **new_summary,
        "clarification_history": history if isinstance(history, list) else [],
        "is_demo_output": is_demo_prev,
        "user_edited": bool(ctx.get("user_edited", False) or context_changed),
    }
    project.context_json = ctx
    project.objective = str(new_summary["objective"])

    if payload.confirm:
        project.context_confirmed = True
        _advance_status(project, ProjectStatus.EXPLORE)

    # Flag only populated downstream stages, and only when context content actually changed.
    if (
        was_confirmed
        and context_changed
        and STAGE_RANK.get(project.status, 0) >= STAGE_RANK[ProjectStatus.EXPLORE]
    ):
        populated = _populated_downstream_stages(db, project.id)
        if populated:
            _mark_stale(project, populated)

    event_type = (
        "understand.context_confirmed" if payload.confirm else "understand.context_edited"
    )
    db.add(
        ProjectEvent(
            project_id=project.id,
            event_type=event_type,
            payload_json={"confirmed": payload.confirm, "changed": context_changed},
        )
    )
    db.commit()
    return get_project_detail(db, user_id, project.id)


# ---------------------------------------------------------------------------
# Explore
# ---------------------------------------------------------------------------


def list_options(db: Session, user_id: UUID, project_id: UUID) -> list[OptionResponse]:
    project = get_owned_project(db, user_id, project_id)
    rows = db.scalars(
        select(Option).where(Option.project_id == project.id).order_by(Option.created_at.asc())
    ).all()
    return [_to_option_response(opt) for opt in rows]


def generate_options(
    db: Session,
    settings: Settings,
    user_id: UUID,
    project_id: UUID,
    payload: ExploreRequest,
    *,
    provider_override: AIProvider | None = None,
) -> ExploreResponse:
    project = get_owned_project(db, user_id, project_id)
    ctx = _ctx_dict(project)

    ai_context = {
        "title": project.title,
        "original_prompt": project.original_prompt,
        "objective": project.objective,
        "context": {
            "objective": ctx.get("objective", project.objective),
            "current_knowledge": ctx.get("current_knowledge", []),
            "constraints": ctx.get("constraints", []),
            "prior_attempts": ctx.get("prior_attempts", []),
            "success_criteria": ctx.get("success_criteria", []),
            "unknowns": ctx.get("unknowns", []),
        },
        "focus_note": (payload.focus_note or "").strip(),
    }

    output, run, is_demo = run_structured_task(
        db=db,
        settings=settings,
        project_id=project.id,
        stage=WorkflowStage.EXPLORE,
        task="explore",
        user_prompt=build_explore_prompt(ai_context),
        context=ai_context,
        schema=ExploreOutput,
        provider_override=provider_override,
    )

    if output.needs_more_context or not output.options:
        existing = list_options(db, user_id, project.id)
        return ExploreResponse(
            options=existing,
            needs_more_context=True,
            message=output.message or "Add a bit more context before generating directions.",
            provider=run.model_provider or "demo",
            is_demo_output=is_demo,
        )

    # Preserve user-edited or selected options when regenerating.
    old_options = db.scalars(select(Option).where(Option.project_id == project.id)).all()
    for opt in old_options:
        if not opt.is_user_edited and not opt.is_selected:
            db.delete(opt)
    db.flush()

    for draft in output.options:
        db.add(
            Option(
                project_id=project.id,
                title=draft.title.strip(),
                description=draft.approach.strip(),
                rationale=draft.rationale.strip(),
                benefits_json=_clean_list(draft.benefits),
                tradeoffs_json=_clean_list(draft.tradeoffs),
                prerequisites_json=_clean_list(draft.prerequisites),
                open_questions_json=_clean_list(draft.open_questions),
                is_selected=False,
                is_rejected=False,
                is_user_edited=False,
            )
        )

    _advance_status(project, ProjectStatus.EXPLORE)
    _clear_stale(project, "explore")
    db.add(
        ProjectEvent(
            project_id=project.id,
            event_type="explore.options_generated",
            payload_json={"count": len(output.options), "is_demo": is_demo},
        )
    )
    db.commit()

    return ExploreResponse(
        options=list_options(db, user_id, project.id),
        needs_more_context=False,
        message=output.message,
        provider=run.model_provider or "demo",
        is_demo_output=is_demo,
    )


def update_option(
    db: Session,
    user_id: UUID,
    project_id: UUID,
    option_id: UUID,
    payload: OptionUpdateRequest,
) -> OptionResponse:
    project = get_owned_project(db, user_id, project_id)
    opt = db.scalar(
        select(Option).where(Option.id == option_id, Option.project_id == project.id)
    )
    if opt is None:
        raise AppError("NOT_FOUND", "Option not found.", status_code=status.HTTP_404_NOT_FOUND)

    content_changed = False
    if payload.title is not None:
        opt.title = payload.title.strip()
        content_changed = True
    if payload.description is not None:
        opt.description = payload.description.strip()
        content_changed = True
    if payload.rationale is not None:
        opt.rationale = payload.rationale.strip()
        content_changed = True
    if payload.benefits is not None:
        opt.benefits_json = _clean_list(payload.benefits)
        content_changed = True
    if payload.tradeoffs is not None:
        opt.tradeoffs_json = _clean_list(payload.tradeoffs)
        content_changed = True
    if payload.prerequisites is not None:
        opt.prerequisites_json = _clean_list(payload.prerequisites)
        content_changed = True
    if payload.open_questions is not None:
        opt.open_questions_json = _clean_list(payload.open_questions)
        content_changed = True

    if content_changed:
        opt.is_user_edited = True

    if payload.is_selected is not None:
        opt.is_selected = payload.is_selected
        if payload.is_selected:
            opt.is_rejected = False
    if payload.is_rejected is not None:
        opt.is_rejected = payload.is_rejected
        if payload.is_rejected:
            opt.is_selected = False

    db.add(
        ProjectEvent(
            project_id=project.id,
            event_type="explore.option_updated",
            payload_json={
                "option_id": str(opt.id),
                "is_selected": opt.is_selected,
                "is_rejected": opt.is_rejected,
            },
        )
    )
    db.commit()
    db.refresh(opt)
    return _to_option_response(opt)


def list_runs(db: Session, user_id: UUID, project_id: UUID) -> list[WorkflowRunResponse]:
    project = get_owned_project(db, user_id, project_id)
    rows = db.scalars(
        select(WorkflowRun)
        .where(WorkflowRun.project_id == project.id)
        .order_by(WorkflowRun.created_at.desc())
        .limit(30)
    ).all()
    return [
        WorkflowRunResponse(
            id=run.id,
            stage=run.stage,
            model_provider=run.model_provider,
            model_name=run.model_name,
            prompt_tokens=run.prompt_tokens,
            completion_tokens=run.completion_tokens,
            duration_ms=run.duration_ms,
            status=run.status,
            error_code=run.error_code,
            created_at=run.created_at,
            output_json=run.output_json,
        )
        for run in rows
    ]
