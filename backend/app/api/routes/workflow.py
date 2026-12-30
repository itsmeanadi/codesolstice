from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps.auth import (
    enforce_ai_rate_limit,
    get_app_settings,
    get_current_user,
    get_db_session,
    verify_csrf,
)
from app.core.config import Settings
from app.models import User
from app.schemas.projects import ProjectDetailResponse
from app.schemas.workflow import (
    AssistantRequest,
    AssistantResponse,
    AssumptionAnnotationRequest,
    ChallengeRequest,
    ChallengeResponse,
    ContextUpdateRequest,
    DecideCompareRequest,
    DecideConfirmRequest,
    DecideStateResponse,
    ExecuteStateResponse,
    ExecutionItemCreateRequest,
    ExecutionItemResponse,
    ExecutionItemUpdateRequest,
    ExploreRequest,
    ExploreResponse,
    OptionResponse,
    OptionUpdateRequest,
    ReportResponse,
    UnderstandAnswerRequest,
    UnderstandQuestionResponse,
    WorkflowRunResponse,
)
from app.services import report as report_service
from app.services import workflow as workflow_service
from app.services import workflow_stages as stages_service

router = APIRouter(prefix="/api/v1/projects/{project_id}", tags=["workflow"])


# --- Understand ---
@router.post(
    "/understand/questions",
    response_model=UnderstandQuestionResponse,
    dependencies=[Depends(verify_csrf), Depends(enforce_ai_rate_limit)],
)
def understand_next_question(
    project_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
    settings: Settings = Depends(get_app_settings),
) -> UnderstandQuestionResponse:
    return workflow_service.ask_next_question(db, settings, user.id, project_id)


@router.post(
    "/understand/answers",
    response_model=ProjectDetailResponse,
    dependencies=[Depends(verify_csrf)],
)
def understand_submit_answer(
    project_id: UUID,
    payload: UnderstandAnswerRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> ProjectDetailResponse:
    return workflow_service.record_answer(db, user.id, project_id, payload)


@router.post(
    "/understand/summarize",
    response_model=ProjectDetailResponse,
    dependencies=[Depends(verify_csrf), Depends(enforce_ai_rate_limit)],
)
def understand_summarize(
    project_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
    settings: Settings = Depends(get_app_settings),
) -> ProjectDetailResponse:
    return workflow_service.summarize_context(db, settings, user.id, project_id)


@router.put(
    "/context",
    response_model=ProjectDetailResponse,
    dependencies=[Depends(verify_csrf)],
)
def save_context(
    project_id: UUID,
    payload: ContextUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> ProjectDetailResponse:
    return workflow_service.update_context(db, user.id, project_id, payload)


# --- Explore ---
@router.get("/options", response_model=list[OptionResponse])
def get_project_options(
    project_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> list[OptionResponse]:
    return workflow_service.list_options(db, user.id, project_id)


@router.post(
    "/explore",
    response_model=ExploreResponse,
    dependencies=[Depends(verify_csrf), Depends(enforce_ai_rate_limit)],
)
def explore_options(
    project_id: UUID,
    payload: ExploreRequest | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
    settings: Settings = Depends(get_app_settings),
) -> ExploreResponse:
    return workflow_service.generate_options(
        db,
        settings,
        user.id,
        project_id,
        payload or ExploreRequest(),
    )


@router.patch(
    "/options/{option_id}",
    response_model=OptionResponse,
    dependencies=[Depends(verify_csrf)],
)
def patch_option(
    project_id: UUID,
    option_id: UUID,
    payload: OptionUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> OptionResponse:
    return workflow_service.update_option(db, user.id, project_id, option_id, payload)


# --- Challenge ---
@router.get("/challenge", response_model=ChallengeResponse)
def get_challenge(
    project_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> ChallengeResponse:
    return stages_service.get_challenge_state(db, user.id, project_id)


@router.post(
    "/challenge",
    response_model=ChallengeResponse,
    dependencies=[Depends(verify_csrf), Depends(enforce_ai_rate_limit)],
)
def run_challenge(
    project_id: UUID,
    payload: ChallengeRequest | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
    settings: Settings = Depends(get_app_settings),
) -> ChallengeResponse:
    return stages_service.generate_challenge(
        db,
        settings,
        user.id,
        project_id,
        payload or ChallengeRequest(),
    )


@router.patch(
    "/challenge/assumptions",
    response_model=ChallengeResponse,
    dependencies=[Depends(verify_csrf)],
)
def patch_assumption(
    project_id: UUID,
    payload: AssumptionAnnotationRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> ChallengeResponse:
    return stages_service.annotate_assumption(db, user.id, project_id, payload)


# --- Decide ---
@router.get("/decide", response_model=DecideStateResponse)
def get_decide(
    project_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> DecideStateResponse:
    return stages_service.get_decide_state(db, user.id, project_id)


@router.post(
    "/decide/compare",
    response_model=DecideStateResponse,
    dependencies=[Depends(verify_csrf), Depends(enforce_ai_rate_limit)],
)
def decide_compare(
    project_id: UUID,
    payload: DecideCompareRequest | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
    settings: Settings = Depends(get_app_settings),
) -> DecideStateResponse:
    return stages_service.compare_options(
        db,
        settings,
        user.id,
        project_id,
        payload or DecideCompareRequest(),
    )


@router.post(
    "/decide/confirm",
    response_model=DecideStateResponse,
    dependencies=[Depends(verify_csrf)],
)
def decide_confirm(
    project_id: UUID,
    payload: DecideConfirmRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> DecideStateResponse:
    return stages_service.confirm_decision(db, user.id, project_id, payload)


# --- Execute ---
@router.get("/execution-items", response_model=ExecuteStateResponse)
def get_execution_plan(
    project_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> ExecuteStateResponse:
    return stages_service.get_execute_state(db, user.id, project_id)


@router.post(
    "/execute/generate",
    response_model=ExecuteStateResponse,
    dependencies=[Depends(verify_csrf), Depends(enforce_ai_rate_limit)],
)
def execute_generate(
    project_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
    settings: Settings = Depends(get_app_settings),
) -> ExecuteStateResponse:
    return stages_service.generate_execution_plan(db, settings, user.id, project_id)


@router.post(
    "/execution-items",
    response_model=ExecutionItemResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(verify_csrf)],
)
def add_execution_item(
    project_id: UUID,
    payload: ExecutionItemCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> ExecutionItemResponse:
    return stages_service.create_execution_item(db, user.id, project_id, payload)


@router.patch(
    "/execution-items/{item_id}",
    response_model=ExecutionItemResponse,
    dependencies=[Depends(verify_csrf)],
)
def patch_execution_item(
    project_id: UUID,
    item_id: UUID,
    payload: ExecutionItemUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> ExecutionItemResponse:
    return stages_service.update_execution_item(db, user.id, project_id, item_id, payload)


@router.delete(
    "/execution-items/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(verify_csrf)],
)
def remove_execution_item(
    project_id: UUID,
    item_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> None:
    stages_service.delete_execution_item(db, user.id, project_id, item_id)


# --- Runs & Report ---
@router.get("/runs", response_model=list[WorkflowRunResponse])
def get_project_runs(
    project_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> list[WorkflowRunResponse]:
    return workflow_service.list_runs(db, user.id, project_id)


@router.get("/report", response_model=ReportResponse)
def get_project_report(
    project_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
) -> ReportResponse:
    return report_service.build_project_report(db, user.id, project_id)


# --- Side-pane AI Copilot ---
@router.post(
    "/assistant",
    response_model=AssistantResponse,
    dependencies=[Depends(verify_csrf), Depends(enforce_ai_rate_limit)],
)
def post_assistant_message(
    project_id: UUID,
    payload: AssistantRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db_session),
    settings: Settings = Depends(get_app_settings),
) -> AssistantResponse:
    return stages_service.ask_assistant(db, settings, user.id, project_id, payload)
