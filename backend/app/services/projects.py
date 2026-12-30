from __future__ import annotations

from uuid import UUID

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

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
from app.schemas.projects import (
    ProjectCounts,
    ProjectCreate,
    ProjectDetailResponse,
    ProjectSummaryResponse,
    ProjectUpdate,
)

ACTIVE_STAGE_ORDER: tuple[ProjectStatus, ...] = (
    ProjectStatus.UNDERSTAND,
    ProjectStatus.EXPLORE,
    ProjectStatus.CHALLENGE,
    ProjectStatus.DECIDE,
    ProjectStatus.EXECUTE,
    ProjectStatus.COMPLETED,
)


def _to_summary(project: Project) -> ProjectSummaryResponse:
    stale = project.stale_stages_json if isinstance(project.stale_stages_json, list) else []
    return ProjectSummaryResponse(
        id=project.id,
        title=project.title,
        original_prompt=project.original_prompt,
        objective=project.objective,
        status=project.status,
        context_confirmed=project.context_confirmed,
        stale_stages=[str(item) for item in stale],
        created_at=project.created_at,
        updated_at=project.updated_at,
    )


def get_owned_project(db: Session, user_id: UUID, project_id: UUID) -> Project:
    project = db.scalar(
        select(Project).where(Project.id == project_id, Project.user_id == user_id)
    )
    if project is None:
        raise AppError(
            code="NOT_FOUND",
            message="Project not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return project


def get_project_detail(db: Session, user_id: UUID, project_id: UUID) -> ProjectDetailResponse:
    project = get_owned_project(db, user_id, project_id)
    counts = ProjectCounts(
        options=int(
            db.scalar(select(func.count(Option.id)).where(Option.project_id == project.id)) or 0
        ),
        decisions=int(
            db.scalar(select(func.count(Decision.id)).where(Decision.project_id == project.id))
            or 0
        ),
        execution_items=int(
            db.scalar(
                select(func.count(ExecutionItem.id)).where(ExecutionItem.project_id == project.id)
            )
            or 0
        ),
        workflow_runs=int(
            db.scalar(
                select(func.count(WorkflowRun.id)).where(WorkflowRun.project_id == project.id)
            )
            or 0
        ),
    )
    summary = _to_summary(project)
    return ProjectDetailResponse(
        **summary.model_dump(),
        context_json=project.context_json if isinstance(project.context_json, dict) else {},
        challenge_state_json=(
            project.challenge_state_json if isinstance(project.challenge_state_json, dict) else {}
        ),
        counts=counts,
    )


def list_projects(
    db: Session,
    user_id: UUID,
    *,
    include_archived: bool = False,
    search: str | None = None,
) -> list[ProjectSummaryResponse]:
    stmt = select(Project).where(Project.user_id == user_id)
    if not include_archived:
        stmt = stmt.where(Project.status != ProjectStatus.ARCHIVED)
    if search and search.strip():
        needle = f"%{search.strip().lower()}%"
        stmt = stmt.where(
            func.lower(Project.title).like(needle)
            | func.lower(Project.original_prompt).like(needle)
        )
    stmt = stmt.order_by(Project.updated_at.desc())
    rows = db.scalars(stmt).all()
    return [_to_summary(project) for project in rows]


def create_project(db: Session, user_id: UUID, payload: ProjectCreate) -> ProjectDetailResponse:
    project = Project(
        user_id=user_id,
        title=payload.title,
        original_prompt=payload.original_prompt,
        objective=None,
        status=ProjectStatus.UNDERSTAND,
        context_json={},
        context_confirmed=False,
        stale_stages_json=[],
        challenge_state_json={"assumptions": {}},
    )
    db.add(project)
    db.flush()
    db.add(
        ProjectEvent(
            project_id=project.id,
            event_type="project.created",
            payload_json={"title": project.title},
        )
    )
    db.commit()
    db.refresh(project)
    return get_project_detail(db, user_id, project.id)


def _infer_restored_status(db: Session, project: Project) -> ProjectStatus:
    has_exec = (
        db.scalar(
            select(ExecutionItem.id).where(ExecutionItem.project_id == project.id).limit(1)
        )
        is not None
    )
    has_decision = (
        db.scalar(
            select(Decision.id)
            .where(Decision.project_id == project.id, Decision.is_active.is_(True))
            .limit(1)
        )
        is not None
    )
    if has_exec or has_decision:
        return ProjectStatus.EXECUTE
    has_decide_run = (
        db.scalar(
            select(WorkflowRun.id)
            .where(
                WorkflowRun.project_id == project.id,
                WorkflowRun.stage == WorkflowStage.DECIDE,
                WorkflowRun.status == RunStatus.SUCCEEDED,
            )
            .limit(1)
        )
        is not None
    )
    if has_decide_run:
        return ProjectStatus.DECIDE
    has_challenge_run = (
        db.scalar(
            select(WorkflowRun.id)
            .where(
                WorkflowRun.project_id == project.id,
                WorkflowRun.stage == WorkflowStage.CHALLENGE,
                WorkflowRun.status == RunStatus.SUCCEEDED,
            )
            .limit(1)
        )
        is not None
    )
    if has_challenge_run:
        return ProjectStatus.CHALLENGE
    has_options = (
        db.scalar(select(Option.id).where(Option.project_id == project.id).limit(1)) is not None
    )
    if has_options or project.context_confirmed:
        return ProjectStatus.EXPLORE
    return ProjectStatus.UNDERSTAND


def update_project(
    db: Session,
    user_id: UUID,
    project_id: UUID,
    payload: ProjectUpdate,
) -> ProjectDetailResponse:
    project = get_owned_project(db, user_id, project_id)
    changed_fields: list[str] = []
    event_type = "project.updated"

    if payload.title is not None and payload.title != project.title:
        project.title = payload.title
        changed_fields.append("title")

    if payload.objective is not None:
        cleaned_obj = payload.objective.strip() or None
        if cleaned_obj != project.objective:
            project.objective = cleaned_obj
            changed_fields.append("objective")

    if payload.status is not None and payload.status != project.status:
        prev_status = project.status
        if prev_status == ProjectStatus.ARCHIVED and payload.status != ProjectStatus.ARCHIVED:
            project.status = _infer_restored_status(db, project)
            event_type = "project.restored"
        else:
            project.status = payload.status
            if payload.status == ProjectStatus.ARCHIVED:
                event_type = "project.archived"
        changed_fields.append("status")

    if changed_fields:
        db.add(
            ProjectEvent(
                project_id=project.id,
                event_type=event_type,
                payload_json={"fields": changed_fields, "status": project.status.value},
            )
        )
        db.commit()
        db.refresh(project)

    return get_project_detail(db, user_id, project.id)


def delete_project(db: Session, user_id: UUID, project_id: UUID) -> None:
    project = get_owned_project(db, user_id, project_id)
    db.delete(project)
    db.commit()
