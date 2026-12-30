from __future__ import annotations

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import RunStatus, WorkflowStage

# ---------------------------------------------------------------------------
# Understand (Context Discovery)
# ---------------------------------------------------------------------------


class ClarificationQA(BaseModel):
    id: str = Field(min_length=1, max_length=64)
    question: str = Field(min_length=1, max_length=600)
    why_it_matters: str = Field(default="", max_length=400)
    answer: str | None = Field(default=None, max_length=2000)
    skipped: bool = False
    not_sure: bool = False
    answered_at: str | None = None


class UnderstandQuestionOutput(BaseModel):
    model_config = ConfigDict(extra="ignore")

    question: str | None = Field(default=None, max_length=600)
    why_it_matters: str = Field(default="", max_length=400)
    ready_for_summary: bool = False


class UnderstandAnswerRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question_id: str | None = Field(default=None, max_length=64)
    question: str = Field(min_length=1, max_length=600)
    why_it_matters: str = Field(default="", max_length=400)
    answer: str | None = Field(default=None, max_length=2000)
    skipped: bool = False
    not_sure: bool = False

    @field_validator("answer")
    @classmethod
    def clean_answer(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ContextSummaryOutput(BaseModel):
    model_config = ConfigDict(extra="ignore")

    objective: str = Field(min_length=1, max_length=1000)
    current_knowledge: list[str] = Field(default_factory=list, max_length=12)
    constraints: list[str] = Field(default_factory=list, max_length=12)
    prior_attempts: list[str] = Field(default_factory=list, max_length=12)
    success_criteria: list[str] = Field(default_factory=list, max_length=12)
    unknowns: list[str] = Field(default_factory=list, max_length=12)
    summary_for_user_confirmation: str = Field(min_length=1, max_length=2000)


class ContextUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    objective: str = Field(min_length=1, max_length=1000)
    current_knowledge: list[str] = Field(default_factory=list, max_length=20)
    constraints: list[str] = Field(default_factory=list, max_length=20)
    prior_attempts: list[str] = Field(default_factory=list, max_length=20)
    success_criteria: list[str] = Field(default_factory=list, max_length=20)
    unknowns: list[str] = Field(default_factory=list, max_length=20)
    summary_for_user_confirmation: str = Field(default="", max_length=2000)
    confirm: bool = False


class UnderstandQuestionResponse(BaseModel):
    question_id: str | None
    question: str | None
    why_it_matters: str
    ready_for_summary: bool
    asked_count: int
    provider: str
    is_demo_output: bool


# ---------------------------------------------------------------------------
# Explore
# ---------------------------------------------------------------------------


class ExploreOptionDraft(BaseModel):
    model_config = ConfigDict(extra="ignore")

    title: str = Field(min_length=1, max_length=200)
    approach: str = Field(min_length=1, max_length=2000)
    rationale: str = Field(min_length=1, max_length=1500)
    benefits: list[str] = Field(default_factory=list, max_length=8)
    tradeoffs: list[str] = Field(default_factory=list, max_length=8)
    prerequisites: list[str] = Field(default_factory=list, max_length=8)
    open_questions: list[str] = Field(default_factory=list, max_length=8)


class ExploreOutput(BaseModel):
    model_config = ConfigDict(extra="ignore")

    options: list[ExploreOptionDraft] = Field(default_factory=list, max_length=5)
    needs_more_context: bool = False
    message: str = Field(default="", max_length=600)


class ExploreRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    focus_note: str | None = Field(default=None, max_length=800)


class OptionResponse(BaseModel):
    id: UUID
    project_id: UUID
    title: str
    description: str
    rationale: str
    benefits: list[str]
    tradeoffs: list[str]
    prerequisites: list[str]
    open_questions: list[str]
    is_selected: bool
    is_rejected: bool
    is_user_edited: bool
    created_at: datetime
    updated_at: datetime


class OptionUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, min_length=1, max_length=2000)
    rationale: str | None = Field(default=None, max_length=1500)
    benefits: list[str] | None = Field(default=None, max_length=10)
    tradeoffs: list[str] | None = Field(default=None, max_length=10)
    prerequisites: list[str] | None = Field(default=None, max_length=10)
    open_questions: list[str] | None = Field(default=None, max_length=10)
    is_selected: bool | None = None
    is_rejected: bool | None = None


class ExploreResponse(BaseModel):
    options: list[OptionResponse]
    needs_more_context: bool
    message: str
    provider: str
    is_demo_output: bool


# ---------------------------------------------------------------------------
# Workflow Run History
# ---------------------------------------------------------------------------


class WorkflowRunResponse(BaseModel):
    id: UUID
    stage: WorkflowStage
    model_provider: str | None
    model_name: str | None
    prompt_tokens: int | None
    completion_tokens: int | None
    duration_ms: int | None
    status: RunStatus
    error_code: str | None
    created_at: datetime
    output_json: dict[str, Any] | None


# ---------------------------------------------------------------------------
# Challenge
# ---------------------------------------------------------------------------


SeverityLevel = Literal["low", "medium", "high"]
AssumptionUserStatus = Literal["needs_review", "accepted", "rejected", "needs_testing"]


class AssumptionItem(BaseModel):
    model_config = ConfigDict(extra="ignore")

    statement: str = Field(min_length=1, max_length=800)
    importance: SeverityLevel = "medium"
    test: str = Field(default="", max_length=600)
    evidence_status: Literal["unverified", "user_provided"] = "unverified"


class RiskItem(BaseModel):
    model_config = ConfigDict(extra="ignore")

    description: str = Field(min_length=1, max_length=800)
    likelihood: SeverityLevel = "medium"
    impact: SeverityLevel = "medium"
    mitigation: str = Field(default="", max_length=600)


class ChallengeOutput(BaseModel):
    model_config = ConfigDict(extra="ignore")

    assumptions: list[AssumptionItem] = Field(default_factory=list, max_length=10)
    evidence_gaps: list[str] = Field(default_factory=list, max_length=10)
    risks: list[RiskItem] = Field(default_factory=list, max_length=10)
    counterarguments: list[str] = Field(default_factory=list, max_length=8)
    questions_to_resolve: list[str] = Field(default_factory=list, max_length=8)


class ChallengeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    focus_note: str | None = Field(default=None, max_length=600)


class AssumptionAnnotationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    index: int = Field(ge=0, le=20)
    status: AssumptionUserStatus
    note: str = Field(default="", max_length=600)


class ChallengeResponse(BaseModel):
    has_review: bool
    review: ChallengeOutput | None
    assumption_annotations: dict[str, dict[str, str]]
    provider: str | None
    is_demo_output: bool
    created_at: datetime | None


# ---------------------------------------------------------------------------
# Decide
# ---------------------------------------------------------------------------


class DecisionCriterion(BaseModel):
    model_config = ConfigDict(extra="ignore")

    name: str = Field(min_length=1, max_length=120)
    note: str = Field(default="", max_length=300)


class OptionComparisonItem(BaseModel):
    model_config = ConfigDict(extra="ignore")

    option_id: str = Field(min_length=1, max_length=64)
    strengths: list[str] = Field(default_factory=list, max_length=8)
    weaknesses: list[str] = Field(default_factory=list, max_length=8)
    tradeoffs: list[str] = Field(default_factory=list, max_length=6)


class ScenarioAnalysis(BaseModel):
    model_config = ConfigDict(extra="ignore")

    best_case: str = Field(default="", max_length=1000)
    base_case: str = Field(default="", max_length=1000)
    worst_case: str = Field(default="", max_length=1000)


class DecideCompareOutput(BaseModel):
    model_config = ConfigDict(extra="ignore")

    criteria: list[DecisionCriterion] = Field(default_factory=list, max_length=8)
    comparisons: list[OptionComparisonItem] = Field(default_factory=list, max_length=5)
    scenarios: ScenarioAnalysis = Field(default_factory=ScenarioAnalysis)
    recommendation: str = Field(default="", max_length=1500)
    uncertainties: list[str] = Field(default_factory=list, max_length=8)


class DecideCompareRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    criteria: list[str] = Field(default_factory=list, max_length=6)
    option_ids: list[UUID] = Field(default_factory=list, max_length=3)


class DecideConfirmRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    selected_option_id: UUID | None = None
    decision_text: str = Field(min_length=5, max_length=2000)
    rationale: str = Field(default="", max_length=2000)
    confirmed_by_user: bool = False


class DecisionRecordResponse(BaseModel):
    id: UUID
    selected_option_id: UUID | None
    decision_text: str
    rationale: str
    criteria: list[dict[str, Any]]
    scenarios: dict[str, Any]
    is_active: bool
    confirmed_by_user: bool
    confirmed_at: datetime | None
    created_at: datetime


class DecideStateResponse(BaseModel):
    comparison: DecideCompareOutput | None
    compared_option_ids: list[str]
    provider: str | None
    is_demo_output: bool
    active_decision: DecisionRecordResponse | None
    decision_history: list[DecisionRecordResponse]


# ---------------------------------------------------------------------------
# Execute
# ---------------------------------------------------------------------------


class ExecuteTaskDraft(BaseModel):
    model_config = ConfigDict(extra="ignore")

    title: str = Field(min_length=1, max_length=300)
    description: str = Field(default="", max_length=1200)
    depends_on: list[str] = Field(default_factory=list, max_length=8)


class ExecuteMilestoneDraft(BaseModel):
    model_config = ConfigDict(extra="ignore")

    title: str = Field(min_length=1, max_length=300)
    outcome: str = Field(default="", max_length=1000)
    tasks: list[ExecuteTaskDraft] = Field(default_factory=list, max_length=10)


class ExecutePlanOutput(BaseModel):
    model_config = ConfigDict(extra="ignore")

    milestones: list[ExecuteMilestoneDraft] = Field(default_factory=list, max_length=6)
    unresolved_questions: list[str] = Field(default_factory=list, max_length=12)
    first_next_action: str = Field(default="", max_length=800)


class ExecutionItemResponse(BaseModel):
    id: UUID
    project_id: UUID
    parent_id: UUID | None
    item_type: str
    title: str
    description: str
    outcome: str | None
    depends_on: list[str]
    status: str
    position: int
    due_date: str | None
    created_at: datetime
    updated_at: datetime


class ExecutionItemCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    parent_id: UUID | None = None
    item_type: Literal["milestone", "task", "open_question"] = "task"
    title: str = Field(min_length=1, max_length=300)
    description: str = Field(default="", max_length=1200)
    outcome: str | None = Field(default=None, max_length=1000)
    depends_on: list[str] = Field(default_factory=list, max_length=10)
    due_date: str | None = None


class ExecutionItemUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=300)
    description: str | None = Field(default=None, max_length=1200)
    outcome: str | None = Field(default=None, max_length=1000)
    status: Literal["todo", "in_progress", "done", "blocked"] | None = None
    due_date: str | None = None


class ExecuteStateResponse(BaseModel):
    items: list[ExecutionItemResponse]
    first_next_action: str
    provider: str | None
    is_demo_output: bool


# ---------------------------------------------------------------------------
# Thinking Map / Report
# ---------------------------------------------------------------------------


class ReportResponse(BaseModel):
    project_id: UUID
    title: str
    status: str
    original_prompt: str
    objective: str | None
    context_confirmed: bool
    context_summary: dict[str, Any]
    options: list[OptionResponse]
    challenge: ChallengeResponse
    decision: DecisionRecordResponse | None
    execution: ExecuteStateResponse
    markdown: str


class AssistantRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=1, max_length=2000)
    active_stage: str = Field(default="understand", max_length=32)


class AssistantOutput(BaseModel):
    model_config = ConfigDict(extra="ignore")

    reply: str = Field(min_length=1, max_length=3000)
    suggested_prompts: list[str] = Field(default_factory=list, max_length=4)


class AssistantResponse(BaseModel):
    reply: str
    suggested_prompts: list[str]
    provider: str
    is_demo_output: bool


AIMode = Literal["openai", "demo"]
