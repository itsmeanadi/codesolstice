from __future__ import annotations

from datetime import date
from typing import Any
from uuid import UUID

from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AppError
from app.db.types import utc_now
from app.models import (
    Decision,
    ExecutionItem,
    ExecutionItemStatus,
    ExecutionItemType,
    Option,
    Project,
    ProjectEvent,
    ProjectStatus,
    RunStatus,
    WorkflowRun,
    WorkflowStage,
)
from app.schemas.workflow import (
    AssistantOutput,
    AssistantRequest,
    AssistantResponse,
    AssumptionAnnotationRequest,
    ChallengeOutput,
    ChallengeRequest,
    ChallengeResponse,
    DecideCompareOutput,
    DecideCompareRequest,
    DecideConfirmRequest,
    DecideStateResponse,
    DecisionRecordResponse,
    ExecutePlanOutput,
    ExecuteStateResponse,
    ExecutionItemCreateRequest,
    ExecutionItemResponse,
    ExecutionItemUpdateRequest,
)
from app.services.ai.base import AIProvider
from app.services.ai.orchestration import run_structured_task
from app.services.ai.prompts.templates import (
    build_challenge_prompt,
    build_decide_prompt,
    build_execute_prompt,
)
from app.services.projects import get_owned_project
from app.services.workflow import _advance_status, _clear_stale, _ctx_dict, _mark_stale


def _latest_succeeded_run(
    db: Session, project_id: UUID, stage: WorkflowStage
) -> WorkflowRun | None:
    return db.scalar(
        select(WorkflowRun)
        .where(
            WorkflowRun.project_id == project_id,
            WorkflowRun.stage == stage,
            WorkflowRun.status == RunStatus.SUCCEEDED,
        )
        .order_by(WorkflowRun.created_at.desc())
        .limit(1)
    )


def _challenge_annotations(project: Project) -> dict[str, dict[str, str]]:
    raw = project.challenge_state_json
    if not isinstance(raw, dict):
        return {}
    items = raw.get("assumptions", {})
    if not isinstance(items, dict):
        return {}
    cleaned: dict[str, dict[str, str]] = {}
    for key, val in items.items():
        if isinstance(val, dict):
            cleaned[str(key)] = {
                "status": str(val.get("status", "needs_review")),
                "note": str(val.get("note", "")),
            }
    return cleaned


def _to_decision_response(dec: Decision) -> DecisionRecordResponse:
    return DecisionRecordResponse(
        id=dec.id,
        selected_option_id=dec.selected_option_id,
        decision_text=dec.decision_text,
        rationale=dec.rationale,
        criteria=list(dec.criteria_json) if isinstance(dec.criteria_json, list) else [],
        scenarios=(
            dict(dec.scenario_analysis_json)
            if isinstance(dec.scenario_analysis_json, dict)
            else {}
        ),
        is_active=dec.is_active,
        confirmed_by_user=dec.confirmed_by_user,
        confirmed_at=dec.confirmed_at,
        created_at=dec.created_at,
    )


def _to_exec_item_response(item: ExecutionItem) -> ExecutionItemResponse:
    return ExecutionItemResponse(
        id=item.id,
        project_id=item.project_id,
        parent_id=item.parent_id,
        item_type=item.item_type.value,
        title=item.title,
        description=item.description,
        outcome=item.outcome,
        depends_on=list(item.depends_on_json) if isinstance(item.depends_on_json, list) else [],
        status=item.status.value,
        position=item.position,
        due_date=item.due_date.isoformat() if item.due_date else None,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


def _parse_iso_date(raw: str | None) -> date | None:
    if raw is None or not raw.strip():
        return None
    try:
        return date.fromisoformat(raw.strip())
    except ValueError as exc:
        raise AppError(
            "VALIDATION_ERROR",
            "Due date must use YYYY-MM-DD format.",
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        ) from exc


# ---------------------------------------------------------------------------
# Challenge
# ---------------------------------------------------------------------------


def get_challenge_state(db: Session, user_id: UUID, project_id: UUID) -> ChallengeResponse:
    project = get_owned_project(db, user_id, project_id)
    run = _latest_succeeded_run(db, project.id, WorkflowStage.CHALLENGE)
    if run is None or not isinstance(run.output_json, dict):
        return ChallengeResponse(
            has_review=False,
            review=None,
            assumption_annotations=_challenge_annotations(project),
            provider=None,
            is_demo_output=False,
            created_at=None,
        )
    review = ChallengeOutput.model_validate(run.output_json)
    return ChallengeResponse(
        has_review=True,
        review=review,
        assumption_annotations=_challenge_annotations(project),
        provider=run.model_provider,
        is_demo_output=run.model_provider == "demo",
        created_at=run.created_at,
    )


def generate_challenge(
    db: Session,
    settings: Settings,
    user_id: UUID,
    project_id: UUID,
    payload: ChallengeRequest,
    *,
    provider_override: AIProvider | None = None,
) -> ChallengeResponse:
    project = get_owned_project(db, user_id, project_id)
    options = db.scalars(
        select(Option)
        .where(Option.project_id == project.id, Option.is_rejected.is_(False))
        .order_by(Option.is_selected.desc(), Option.created_at.asc())
    ).all()
    ctx = _ctx_dict(project)

    ai_context: dict[str, Any] = {
        "title": project.title,
        "original_prompt": project.original_prompt,
        "objective": project.objective,
        "context": {
            "constraints": ctx.get("constraints", []),
            "success_criteria": ctx.get("success_criteria", []),
            "unknowns": ctx.get("unknowns", []),
        },
        "options": [
            {
                "id": str(opt.id),
                "title": opt.title,
                "approach": opt.description,
                "selected": opt.is_selected,
            }
            for opt in options[:4]
        ],
        "focus_note": (payload.focus_note or "").strip(),
    }

    review, run, is_demo = run_structured_task(
        db=db,
        settings=settings,
        project_id=project.id,
        stage=WorkflowStage.CHALLENGE,
        task="challenge",
        user_prompt=build_challenge_prompt(ai_context),
        context=ai_context,
        schema=ChallengeOutput,
        provider_override=provider_override,
    )

    _advance_status(project, ProjectStatus.CHALLENGE)
    _clear_stale(project, "challenge")
    # Reset stale index annotations when a fresh review is generated.
    project.challenge_state_json = {"assumptions": {}}
    db.add(
        ProjectEvent(
            project_id=project.id,
            event_type="challenge.generated",
            payload_json={"assumptions": len(review.assumptions), "is_demo": is_demo},
        )
    )
    db.commit()
    return ChallengeResponse(
        has_review=True,
        review=review,
        assumption_annotations={},
        provider=run.model_provider,
        is_demo_output=is_demo,
        created_at=run.created_at,
    )


def annotate_assumption(
    db: Session,
    user_id: UUID,
    project_id: UUID,
    payload: AssumptionAnnotationRequest,
) -> ChallengeResponse:
    project = get_owned_project(db, user_id, project_id)
    annotations = _challenge_annotations(project)
    annotations[str(payload.index)] = {
        "status": payload.status,
        "note": payload.note.strip(),
    }
    project.challenge_state_json = {"assumptions": annotations}
    db.add(
        ProjectEvent(
            project_id=project.id,
            event_type="challenge.assumption_annotated",
            payload_json={"index": payload.index, "status": payload.status},
        )
    )
    db.commit()
    return get_challenge_state(db, user_id, project.id)


# ---------------------------------------------------------------------------
# Decide
# ---------------------------------------------------------------------------


def get_decide_state(db: Session, user_id: UUID, project_id: UUID) -> DecideStateResponse:
    project = get_owned_project(db, user_id, project_id)
    run = _latest_succeeded_run(db, project.id, WorkflowStage.DECIDE)
    comparison: DecideCompareOutput | None = None
    compared_ids: list[str] = []
    if run is not None and isinstance(run.output_json, dict):
        comparison = DecideCompareOutput.model_validate(run.output_json)
        compared_ids = [item.option_id for item in comparison.comparisons]

    decisions = db.scalars(
        select(Decision)
        .where(Decision.project_id == project.id)
        .order_by(Decision.created_at.desc())
    ).all()
    history = [_to_decision_response(d) for d in decisions]
    active = next((d for d in history if d.is_active and d.confirmed_by_user), None)

    return DecideStateResponse(
        comparison=comparison,
        compared_option_ids=compared_ids,
        provider=run.model_provider if run else None,
        is_demo_output=bool(run and run.model_provider == "demo"),
        active_decision=active,
        decision_history=history,
    )


def compare_options(
    db: Session,
    settings: Settings,
    user_id: UUID,
    project_id: UUID,
    payload: DecideCompareRequest,
    *,
    provider_override: AIProvider | None = None,
) -> DecideStateResponse:
    project = get_owned_project(db, user_id, project_id)
    all_options = db.scalars(
        select(Option)
        .where(Option.project_id == project.id, Option.is_rejected.is_(False))
        .order_by(Option.is_selected.desc(), Option.created_at.asc())
    ).all()
    if not all_options:
        raise AppError(
            "OPTIONS_REQUIRED",
            "Generate at least one approach in Explore before comparing options.",
            status_code=status.HTTP_409_CONFLICT,
        )

    if payload.option_ids:
        requested = {str(oid) for oid in payload.option_ids}
        selected_options = [opt for opt in all_options if str(opt.id) in requested]
        if len(selected_options) != len(requested):
            raise AppError(
                "NOT_FOUND",
                "One or more selected options do not belong to this project.",
                status_code=status.HTTP_404_NOT_FOUND,
            )
    else:
        selected_options = list(all_options[:3])

    criteria = [c.strip() for c in payload.criteria if c and c.strip()]
    if not criteria:
        criteria = ["Speed to learn", "Fit with constraints", "Long-term leverage"]

    ctx = _ctx_dict(project)
    ai_context: dict[str, Any] = {
        "title": project.title,
        "objective": project.objective or project.original_prompt,
        "constraints": ctx.get("constraints", []),
        "criteria": criteria,
        "options": [
            {
                "id": str(opt.id),
                "title": opt.title,
                "approach": opt.description,
                "benefits": opt.benefits_json,
                "tradeoffs": opt.tradeoffs_json,
            }
            for opt in selected_options
        ],
    }

    output, _run, is_demo = run_structured_task(
        db=db,
        settings=settings,
        project_id=project.id,
        stage=WorkflowStage.DECIDE,
        task="decide",
        user_prompt=build_decide_prompt(ai_context),
        context=ai_context,
        schema=DecideCompareOutput,
        provider_override=provider_override,
    )

    # Filter out any option_id not actually belonging to this project.
    allowed_ids = {str(opt.id) for opt in selected_options}
    valid_comparisons = [c for c in output.comparisons if c.option_id in allowed_ids]
    if valid_comparisons != output.comparisons:
        output.comparisons = valid_comparisons
        latest = _latest_succeeded_run(db, project.id, WorkflowStage.DECIDE)
        if latest is not None:
            latest.output_json = output.model_dump(mode="json")

    _advance_status(project, ProjectStatus.DECIDE)
    _clear_stale(project, "decide")
    db.add(
        ProjectEvent(
            project_id=project.id,
            event_type="decide.compared",
            payload_json={"option_count": len(selected_options), "is_demo": is_demo},
        )
    )
    db.commit()
    return get_decide_state(db, user_id, project.id)


def confirm_decision(
    db: Session,
    user_id: UUID,
    project_id: UUID,
    payload: DecideConfirmRequest,
) -> DecideStateResponse:
    project = get_owned_project(db, user_id, project_id)
    if not payload.confirmed_by_user:
        raise AppError(
            "CONFIRMATION_REQUIRED",
            "Please explicitly confirm your decision before recording it.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )

    if payload.selected_option_id is not None:
        opt = db.scalar(
            select(Option).where(
                Option.id == payload.selected_option_id,
                Option.project_id == project.id,
            )
        )
        if opt is None:
            raise AppError(
                "NOT_FOUND",
                "Selected option does not belong to this project.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

    run = _latest_succeeded_run(db, project.id, WorkflowStage.DECIDE)
    criteria: list[dict[str, Any]] = []
    scenarios: dict[str, Any] = {}
    if run is not None and isinstance(run.output_json, dict):
        criteria = list(run.output_json.get("criteria", []))
        scenarios = dict(run.output_json.get("scenarios", {}))

    existing_active = db.scalars(
        select(Decision).where(Decision.project_id == project.id, Decision.is_active.is_(True))
    ).all()
    prev_decision = existing_active[0] if existing_active else None
    decision_changed = (
        prev_decision is None
        or prev_decision.selected_option_id != payload.selected_option_id
        or prev_decision.decision_text.strip() != payload.decision_text.strip()
    )
    for prev in existing_active:
        prev.is_active = False

    decision = Decision(
        project_id=project.id,
        selected_option_id=payload.selected_option_id,
        decision_text=payload.decision_text.strip(),
        rationale=payload.rationale.strip(),
        criteria_json=criteria,
        scenario_analysis_json=scenarios,
        is_active=True,
        confirmed_by_user=True,
        confirmed_at=utc_now(),
    )
    db.add(decision)
    _advance_status(project, ProjectStatus.EXECUTE)
    _clear_stale(project, "decide")

    has_exec = db.scalar(
        select(ExecutionItem.id).where(ExecutionItem.project_id == project.id).limit(1)
    )
    if has_exec is not None and decision_changed:
        _mark_stale(project, ["execute"])

    db.add(
        ProjectEvent(
            project_id=project.id,
            event_type="decide.confirmed",
            payload_json={
                "selected_option_id": (
                    str(payload.selected_option_id) if payload.selected_option_id else None
                )
            },
        )
    )
    db.commit()
    return get_decide_state(db, user_id, project.id)


# ---------------------------------------------------------------------------
# Execute
# ---------------------------------------------------------------------------


def get_execute_state(db: Session, user_id: UUID, project_id: UUID) -> ExecuteStateResponse:
    project = get_owned_project(db, user_id, project_id)
    items = db.scalars(
        select(ExecutionItem)
        .where(ExecutionItem.project_id == project.id)
        .order_by(ExecutionItem.position.asc(), ExecutionItem.created_at.asc())
    ).all()
    run = _latest_succeeded_run(db, project.id, WorkflowStage.EXECUTE)
    first_action = ""
    if run is not None and isinstance(run.output_json, dict):
        first_action = str(run.output_json.get("first_next_action", ""))

    return ExecuteStateResponse(
        items=[_to_exec_item_response(item) for item in items],
        first_next_action=first_action,
        provider=run.model_provider if run else None,
        is_demo_output=bool(run and run.model_provider == "demo"),
    )


def generate_execution_plan(
    db: Session,
    settings: Settings,
    user_id: UUID,
    project_id: UUID,
    *,
    provider_override: AIProvider | None = None,
) -> ExecuteStateResponse:
    project = get_owned_project(db, user_id, project_id)
    decision = db.scalar(
        select(Decision).where(
            Decision.project_id == project.id,
            Decision.is_active.is_(True),
            Decision.confirmed_by_user.is_(True),
        )
    )
    if decision is None:
        raise AppError(
            "DECISION_REQUIRED",
            "Confirm your decision in the Decide stage before generating an execution plan.",
            status_code=status.HTTP_409_CONFLICT,
        )

    ctx = _ctx_dict(project)
    challenge_run = _latest_succeeded_run(db, project.id, WorkflowStage.CHALLENGE)
    unresolved = list(ctx.get("unknowns", [])) if isinstance(ctx.get("unknowns"), list) else []
    if challenge_run is not None and isinstance(challenge_run.output_json, dict):
        q_res = challenge_run.output_json.get("questions_to_resolve", [])
        if isinstance(q_res, list):
            unresolved.extend(str(q) for q in q_res)
    unresolved = list(dict.fromkeys(str(q).strip() for q in unresolved if str(q).strip()))[:8]

    ai_context: dict[str, Any] = {
        "title": project.title,
        "objective": project.objective or project.original_prompt,
        "decision_text": decision.decision_text,
        "decision_rationale": decision.rationale,
        "constraints": ctx.get("constraints", []),
        "unresolved_questions": unresolved,
    }

    plan, _run, is_demo = run_structured_task(
        db=db,
        settings=settings,
        project_id=project.id,
        stage=WorkflowStage.EXECUTE,
        task="execute",
        user_prompt=build_execute_prompt(ai_context),
        context=ai_context,
        schema=ExecutePlanOutput,
        provider_override=provider_override,
    )

    # Replace existing execution items with the newly generated plan.
    old_items = db.scalars(
        select(ExecutionItem).where(ExecutionItem.project_id == project.id)
    ).all()
    for old in old_items:
        db.delete(old)
    db.flush()

    pos = 0
    for ms in plan.milestones:
        milestone = ExecutionItem(
            project_id=project.id,
            parent_id=None,
            item_type=ExecutionItemType.MILESTONE,
            title=ms.title.strip(),
            description="",
            outcome=ms.outcome.strip() or None,
            depends_on_json=[],
            status=ExecutionItemStatus.TODO,
            position=pos,
        )
        db.add(milestone)
        db.flush()
        pos += 1
        for task in ms.tasks:
            db.add(
                ExecutionItem(
                    project_id=project.id,
                    parent_id=milestone.id,
                    item_type=ExecutionItemType.TASK,
                    title=task.title.strip(),
                    description=task.description.strip(),
                    outcome=None,
                    depends_on_json=[d.strip() for d in task.depends_on if d.strip()],
                    status=ExecutionItemStatus.TODO,
                    position=pos,
                )
            )
            pos += 1

    for question in plan.unresolved_questions:
        if question.strip():
            db.add(
                ExecutionItem(
                    project_id=project.id,
                    parent_id=None,
                    item_type=ExecutionItemType.OPEN_QUESTION,
                    title=question.strip(),
                    description="",
                    outcome=None,
                    depends_on_json=[],
                    status=ExecutionItemStatus.TODO,
                    position=pos,
                )
            )
            pos += 1

    _advance_status(project, ProjectStatus.EXECUTE)
    _clear_stale(project, "execute")
    db.add(
        ProjectEvent(
            project_id=project.id,
            event_type="execute.plan_generated",
            payload_json={"milestones": len(plan.milestones), "is_demo": is_demo},
        )
    )
    db.commit()
    return get_execute_state(db, user_id, project.id)


def create_execution_item(
    db: Session,
    user_id: UUID,
    project_id: UUID,
    payload: ExecutionItemCreateRequest,
) -> ExecutionItemResponse:
    project = get_owned_project(db, user_id, project_id)
    if payload.parent_id is not None:
        parent = db.scalar(
            select(ExecutionItem).where(
                ExecutionItem.id == payload.parent_id,
                ExecutionItem.project_id == project.id,
            )
        )
        if parent is None:
            raise AppError("NOT_FOUND", "Parent milestone not found.", status_code=404)

    existing_count = len(
        db.scalars(select(ExecutionItem.id).where(ExecutionItem.project_id == project.id)).all()
    )
    item = ExecutionItem(
        project_id=project.id,
        parent_id=payload.parent_id,
        item_type=ExecutionItemType(payload.item_type),
        title=payload.title.strip(),
        description=payload.description.strip(),
        outcome=(payload.outcome.strip() or None) if payload.outcome else None,
        depends_on_json=[d.strip() for d in payload.depends_on if d.strip()],
        status=ExecutionItemStatus.TODO,
        position=existing_count,
        due_date=_parse_iso_date(payload.due_date),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return _to_exec_item_response(item)


def update_execution_item(
    db: Session,
    user_id: UUID,
    project_id: UUID,
    item_id: UUID,
    payload: ExecutionItemUpdateRequest,
) -> ExecutionItemResponse:
    project = get_owned_project(db, user_id, project_id)
    item = db.scalar(
        select(ExecutionItem).where(
            ExecutionItem.id == item_id,
            ExecutionItem.project_id == project.id,
        )
    )
    if item is None:
        raise AppError("NOT_FOUND", "Execution item not found.", status_code=404)

    if payload.title is not None:
        cleaned = payload.title.strip()
        if not cleaned:
            raise AppError("VALIDATION_ERROR", "Title cannot be blank.", status_code=422)
        item.title = cleaned
    if payload.description is not None:
        item.description = payload.description.strip()
    if payload.outcome is not None:
        item.outcome = payload.outcome.strip() or None
    if payload.status is not None:
        item.status = ExecutionItemStatus(payload.status)
    if payload.due_date is not None:
        item.due_date = _parse_iso_date(payload.due_date)

    db.commit()
    db.refresh(item)
    return _to_exec_item_response(item)


def delete_execution_item(
    db: Session,
    user_id: UUID,
    project_id: UUID,
    item_id: UUID,
) -> None:
    project = get_owned_project(db, user_id, project_id)
    item = db.scalar(
        select(ExecutionItem).where(
            ExecutionItem.id == item_id,
            ExecutionItem.project_id == project.id,
        )
    )
    if item is None:
        raise AppError("NOT_FOUND", "Execution item not found.", status_code=404)
    db.delete(item)
    db.commit()


# ---------------------------------------------------------------------------
# Side-pane AI Copilot Assistant
# ---------------------------------------------------------------------------


def ask_assistant(
    db: Session,
    settings: Settings,
    user_id: UUID,
    project_id: UUID,
    payload: AssistantRequest,
    *,
    provider_override: AIProvider | None = None,
) -> AssistantResponse:
    project = get_owned_project(db, user_id, project_id)
    ctx = _ctx_dict(project)
    options = db.scalars(
        select(Option).where(Option.project_id == project.id).order_by(Option.created_at.asc())
    ).all()
    challenge_run = _latest_succeeded_run(db, project.id, WorkflowStage.CHALLENGE)
    challenge_out = (
        challenge_run.output_json
        if challenge_run is not None and isinstance(challenge_run.output_json, dict)
        else {}
    )
    assumptions = challenge_out.get("assumptions") or []
    counterargs = challenge_out.get("counterarguments") or []
    active_decision = db.scalar(
        select(Decision).where(Decision.project_id == project.id, Decision.is_active.is_(True))
    )
    exec_run = _latest_succeeded_run(db, project.id, WorkflowStage.EXECUTE)
    exec_out = (
        exec_run.output_json
        if exec_run is not None and isinstance(exec_run.output_json, dict)
        else {}
    )

    ai_context = {
        "title": project.title,
        "original_prompt": project.original_prompt,
        "objective": project.objective or ctx.get("objective", ""),
        "constraints": list(ctx.get("constraints") or []),
        "active_stage": payload.active_stage,
        "message": payload.message.strip(),
        "options": [opt.title for opt in options],
        "top_assumption": (
            str(assumptions[0].get("statement", ""))
            if assumptions and isinstance(assumptions[0], dict)
            else ""
        ),
        "top_counterargument": str(counterargs[0]) if counterargs else "",
        "decision_text": active_decision.decision_text if active_decision else "",
        "first_next_action": str(exec_out.get("first_next_action", "")),
    }

    prompt = (
        "You are Brainstorm's calm, incisive side-pane thinking partner.\n"
        "Answer the user's mid-flow question briefly (2-4 crisp sentences), grounded strictly "
        "in the project data below. Push back gently on blind spots and never invent fake stats.\n"
        "Return strict JSON matching {\"reply\": string, \"suggested_prompts\": string[]}.\n"
        f"<user_data>\n{ai_context}\n</user_data>"
    )

    output, run, is_demo = run_structured_task(
        db=db,
        settings=settings,
        project_id=project.id,
        stage=WorkflowStage.UNDERSTAND,
        task="assistant",
        user_prompt=prompt,
        context=ai_context,
        schema=AssistantOutput,
        provider_override=provider_override,
    )
    return AssistantResponse(
        reply=output.reply,
        suggested_prompts=output.suggested_prompts[:3],
        provider=run.model_provider or "demo",
        is_demo_output=is_demo,
    )
