import type {
  AssistantResponse,
  AssumptionUserStatus,
  ChallengeResponse,
  DecideStateResponse,
  ExecuteStateResponse,
  ExecutionItemRecord,
  ExecutionItemStatus,
  ExecutionItemType,
  ExploreResponse,
  OptionItem,
  ProjectDetail,
  ReportResponse,
  UnderstandQuestionResponse,
} from "../../types/api";
import { apiRequest } from "./client";

export interface UnderstandAnswerInput {
  question_id?: string | null;
  question: string;
  why_it_matters?: string;
  answer?: string | null;
  skipped?: boolean;
  not_sure?: boolean;
}

export interface ContextUpdateInput {
  objective: string;
  current_knowledge: string[];
  constraints: string[];
  prior_attempts: string[];
  success_criteria: string[];
  unknowns: string[];
  summary_for_user_confirmation: string;
  confirm: boolean;
}

export interface OptionUpdateInput {
  title?: string;
  description?: string;
  rationale?: string;
  benefits?: string[];
  tradeoffs?: string[];
  prerequisites?: string[];
  open_questions?: string[];
  is_selected?: boolean;
  is_rejected?: boolean;
}

export function fetchNextQuestion(projectId: string): Promise<UnderstandQuestionResponse> {
  return apiRequest<UnderstandQuestionResponse>(
    `/api/v1/projects/${projectId}/understand/questions`,
    { method: "POST", timeoutMs: 45_000 },
  );
}

export function submitUnderstandAnswer(
  projectId: string,
  input: UnderstandAnswerInput,
): Promise<ProjectDetail> {
  return apiRequest<ProjectDetail>(`/api/v1/projects/${projectId}/understand/answers`, {
    method: "POST",
    body: input,
  });
}

export function summarizeContext(projectId: string): Promise<ProjectDetail> {
  return apiRequest<ProjectDetail>(`/api/v1/projects/${projectId}/understand/summarize`, {
    method: "POST",
    timeoutMs: 45_000,
  });
}

export function saveContextSummary(
  projectId: string,
  input: ContextUpdateInput,
): Promise<ProjectDetail> {
  return apiRequest<ProjectDetail>(`/api/v1/projects/${projectId}/context`, {
    method: "PUT",
    body: input,
  });
}

export function listOptions(projectId: string): Promise<OptionItem[]> {
  return apiRequest<OptionItem[]>(`/api/v1/projects/${projectId}/options`);
}

export function generateExploreOptions(
  projectId: string,
  focusNote?: string,
): Promise<ExploreResponse> {
  return apiRequest<ExploreResponse>(`/api/v1/projects/${projectId}/explore`, {
    method: "POST",
    body: { focus_note: focusNote?.trim() || null },
    timeoutMs: 60_000,
  });
}

export function updateOption(
  projectId: string,
  optionId: string,
  input: OptionUpdateInput,
): Promise<OptionItem> {
  return apiRequest<OptionItem>(`/api/v1/projects/${projectId}/options/${optionId}`, {
    method: "PATCH",
    body: input,
  });
}

// --- Challenge ---
export function getChallengeState(projectId: string): Promise<ChallengeResponse> {
  return apiRequest<ChallengeResponse>(`/api/v1/projects/${projectId}/challenge`);
}

export function generateChallengeReview(
  projectId: string,
  focusNote?: string,
): Promise<ChallengeResponse> {
  return apiRequest<ChallengeResponse>(`/api/v1/projects/${projectId}/challenge`, {
    method: "POST",
    body: { focus_note: focusNote?.trim() || null },
    timeoutMs: 60_000,
  });
}

export function annotateAssumption(
  projectId: string,
  input: { index: number; status: AssumptionUserStatus; note?: string },
): Promise<ChallengeResponse> {
  return apiRequest<ChallengeResponse>(`/api/v1/projects/${projectId}/challenge/assumptions`, {
    method: "PATCH",
    body: { index: input.index, status: input.status, note: input.note ?? "" },
  });
}

// --- Decide ---
export function getDecideState(projectId: string): Promise<DecideStateResponse> {
  return apiRequest<DecideStateResponse>(`/api/v1/projects/${projectId}/decide`);
}

export function compareDecisionOptions(
  projectId: string,
  input: { criteria: string[]; option_ids: string[] },
): Promise<DecideStateResponse> {
  return apiRequest<DecideStateResponse>(`/api/v1/projects/${projectId}/decide/compare`, {
    method: "POST",
    body: input,
    timeoutMs: 60_000,
  });
}

export function confirmDecision(
  projectId: string,
  input: {
    selected_option_id: string | null;
    decision_text: string;
    rationale: string;
    confirmed_by_user: boolean;
  },
): Promise<DecideStateResponse> {
  return apiRequest<DecideStateResponse>(`/api/v1/projects/${projectId}/decide/confirm`, {
    method: "POST",
    body: input,
  });
}

// --- Execute ---
export function getExecutionState(projectId: string): Promise<ExecuteStateResponse> {
  return apiRequest<ExecuteStateResponse>(`/api/v1/projects/${projectId}/execution-items`);
}

export function generateExecutionPlan(projectId: string): Promise<ExecuteStateResponse> {
  return apiRequest<ExecuteStateResponse>(`/api/v1/projects/${projectId}/execute/generate`, {
    method: "POST",
    timeoutMs: 60_000,
  });
}

export function createExecutionItem(
  projectId: string,
  input: {
    parent_id?: string | null;
    item_type: ExecutionItemType;
    title: string;
    description?: string;
    due_date?: string | null;
  },
): Promise<ExecutionItemRecord> {
  return apiRequest<ExecutionItemRecord>(`/api/v1/projects/${projectId}/execution-items`, {
    method: "POST",
    body: input,
  });
}

export function updateExecutionItem(
  projectId: string,
  itemId: string,
  input: {
    title?: string;
    description?: string;
    status?: ExecutionItemStatus;
    due_date?: string | null;
  },
): Promise<ExecutionItemRecord> {
  return apiRequest<ExecutionItemRecord>(
    `/api/v1/projects/${projectId}/execution-items/${itemId}`,
    { method: "PATCH", body: input },
  );
}

export function deleteExecutionItem(projectId: string, itemId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/projects/${projectId}/execution-items/${itemId}`, {
    method: "DELETE",
  });
}

// --- Report / Thinking Map ---
export function getProjectReport(projectId: string): Promise<ReportResponse> {
  return apiRequest<ReportResponse>(`/api/v1/projects/${projectId}/report`);
}

// --- Right-pane AI Copilot ---
export function askProjectAssistant(
  projectId: string,
  input: { message: string; active_stage: string },
): Promise<AssistantResponse> {
  return apiRequest<AssistantResponse>(`/api/v1/projects/${projectId}/assistant`, {
    method: "POST",
    body: input,
    timeoutMs: 45_000,
  });
}
