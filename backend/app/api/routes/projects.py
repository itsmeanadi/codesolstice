from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps.auth import get_current_user, get_db_session, verify_csrf
from app.models import User
from app.schemas.projects import (
    ProjectCreate,
    ProjectDetailResponse,
    ProjectSummaryResponse,
    ProjectUpdate,
)
from app.services import projects as project_service

router = APIRouter(prefix="/api/v1/projects", tags=["projects"])


@router.get("", response_model=list[ProjectSummaryResponse])
def list_user_projects(
    include_archived: bool = Query(default=False),
    search: str | None = Query(default=None, max_length=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> list[ProjectSummaryResponse]:
    return project_service.list_projects(
        db,
        user.id,
        include_archived=include_archived,
        search=search,
    )


@router.post(
    "",
    response_model=ProjectDetailResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(verify_csrf)],
)
def create_user_project(
    payload: ProjectCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> ProjectDetailResponse:
    return project_service.create_project(db, user.id, payload)


@router.get("/{project_id}", response_model=ProjectDetailResponse)
def read_user_project(
    project_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> ProjectDetailResponse:
    return project_service.get_project_detail(db, user.id, project_id)


@router.patch(
    "/{project_id}",
    response_model=ProjectDetailResponse,
    dependencies=[Depends(verify_csrf)],
)
def update_user_project(
    project_id: UUID,
    payload: ProjectUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> ProjectDetailResponse:
    return project_service.update_project(db, user.id, project_id, payload)


@router.delete(
    "/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(verify_csrf)],
)
def delete_user_project(
    project_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> None:
    project_service.delete_project(db, user.id, project_id)
