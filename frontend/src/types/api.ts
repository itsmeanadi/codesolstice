export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    request_id: string;
  };
}

export interface HealthResponse {
  status: string;
  service: string;
  environment: string;
  demo_mode: boolean;
  ai_provider: "openai" | "demo";
}

export interface ReadinessResponse {
  status: string;
  database: string;
}

export interface User {
  id: string;
  email: string;
  display_name: string;
  is_demo: boolean;
  created_at: string;
}

export type ProjectStatus =
  | "understand"
  | "explore"
  | "challenge"
  | "decide"
  | "execute"
  | "completed"
  | "archived";

export interface ProjectSummary {
  id: string;
  title: string;
  original_prompt: string;
  objective: string | null;
  status: ProjectStatus;
  context_confirmed: boolean;
  stale_stages: string[];
  created_at: string;
  updated_at: string;
}

export interface ProjectCounts {
  options: number;
  decisions: number;
  execution_items: number;
  workflow_runs: number;
}

export interface ClarificationQA {
  id: string;
  question: string;
  why_it_matters: string;
  answer: string | null;
  skipped: boolean;
  not_sure: boolean;
  answered_at: string | null;
}

export interface ContextJson {
  objective?: string;
  current_knowledge?: string[];
  constraints?: string[];
  prior_attempts?: string[];
  success_criteria?: string[];
  unknowns?: string[];
  summary_for_user_confirmation?: string;
  clarification_history?: ClarificationQA[];
  is_demo_output?: boolean;
  user_edited?: boolean;
}

export interface UnderstandQuestionResponse {
  question_id: string | null;
  question: string | null;
  why_it_matters: string;
  ready_for_summary: boolean;
  asked_count: number;
  provider: string;
  is_demo_output: boolean;
}

export interface OptionItem {
  id: string;
  project_id: string;
  title: string;
  description: string;
  rationale: string;
  benefits: string[];
  tradeoffs: string[];
  prerequisites: string[];
  open_questions: string[];
  is_selected: boolean;
  is_rejected: boolean;
  is_user_edited: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExploreResponse {
  options: OptionItem[];
  needs_more_context: boolean;
  message: string;
  provider: string;
  is_demo_output: boolean;
}

export interface ProjectDetail extends ProjectSummary {
  context_json: ContextJson;
  challenge_state_json: Record<string, unknown>;
  counts: ProjectCounts;
}

export type SeverityLevel = "low" | "medium" | "high";
export type AssumptionUserStatus = "needs_review" | "accepted" | "rejected" | "needs_testing";

export interface AssumptionItem {
  statement: string;
  importance: SeverityLevel;
  test: string;
  evidence_status: "unverified" | "user_provided";
}

export interface RiskItem {
  description: string;
  likelihood: SeverityLevel;
  impact: SeverityLevel;
  mitigation: string;
}

export interface ChallengeOutput {
  assumptions: AssumptionItem[];
  evidence_gaps: string[];
  risks: RiskItem[];
  counterarguments: string[];
  questions_to_resolve: string[];
}

export interface ChallengeResponse {
  has_review: boolean;
  review: ChallengeOutput | null;
  assumption_annotations: Record<string, { status: AssumptionUserStatus; note: string }>;
  provider: string | null;
  is_demo_output: boolean;
  created_at: string | null;
}

export interface DecisionCriterion {
  name: string;
  note: string;
}

export interface OptionComparisonItem {
  option_id: string;
  strengths: string[];
  weaknesses: string[];
  tradeoffs: string[];
}

export interface ScenarioAnalysis {
  best_case: string;
  base_case: string;
  worst_case: string;
}

export interface DecideCompareOutput {
  criteria: DecisionCriterion[];
  comparisons: OptionComparisonItem[];
  scenarios: ScenarioAnalysis;
  recommendation: string;
  uncertainties: string[];
}

export interface DecisionRecord {
  id: string;
  selected_option_id: string | null;
  decision_text: string;
  rationale: string;
  criteria: Array<Record<string, unknown>>;
  scenarios: Record<string, unknown>;
  is_active: boolean;
  confirmed_by_user: boolean;
  confirmed_at: string | null;
  created_at: string;
}

export interface DecideStateResponse {
  comparison: DecideCompareOutput | null;
  compared_option_ids: string[];
  provider: string | null;
  is_demo_output: boolean;
  active_decision: DecisionRecord | null;
  decision_history: DecisionRecord[];
}

export type ExecutionItemType = "milestone" | "task" | "open_question";
export type ExecutionItemStatus = "todo" | "in_progress" | "done" | "blocked";

export interface ExecutionItemRecord {
  id: string;
  project_id: string;
  parent_id: string | null;
  item_type: ExecutionItemType;
  title: string;
  description: string;
  outcome: string | null;
  depends_on: string[];
  status: ExecutionItemStatus;
  position: number;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExecuteStateResponse {
  items: ExecutionItemRecord[];
  first_next_action: string;
  provider: string | null;
  is_demo_output: boolean;
}

export interface AssistantResponse {
  reply: string;
  suggested_prompts: string[];
  provider: string;
  is_demo_output: boolean;
}

export interface ReportResponse {
  project_id: string;
  title: string;
  status: string;
  original_prompt: string;
  objective: string | null;
  context_confirmed: boolean;
  context_summary: ContextJson;
  options: OptionItem[];
  challenge: ChallengeResponse;
  decision: DecisionRecord | null;
  execution: ExecuteStateResponse;
  markdown: string;
}
