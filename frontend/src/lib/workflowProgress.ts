import type { ProjectCounts, ProjectStatus } from "../types/api";

export const WORKFLOW_STAGES = [
  { key: "understand", label: "Understand", description: "Goals & constraints" },
  { key: "explore", label: "Explore", description: "Distinct directions" },
  { key: "challenge", label: "Challenge", description: "Assumptions & risks" },
  { key: "decide", label: "Decide", description: "Trade-offs & choice" },
  { key: "execute", label: "Execute", description: "Milestones & tasks" },
] as const;

export type StageKey = (typeof WORKFLOW_STAGES)[number]["key"];

export const STAGE_ORDER: Record<ProjectStatus, number> = {
  understand: 0,
  explore: 1,
  challenge: 2,
  decide: 3,
  execute: 4,
  completed: 5,
  archived: -1,
};

export interface StageStateItem {
  key: StageKey;
  label: string;
  description: string;
  state: "completed" | "active" | "upcoming";
  isStale: boolean;
}

export interface WorkflowProgress {
  activeStageNumber: number;
  completedCount: number;
  progressPct: number;
  currentStageLabel: string;
  stages: StageStateItem[];
}

export function computeWorkflowProgress(params: {
  status: ProjectStatus;
  activeStage?: StageKey;
  contextConfirmed?: boolean;
  staleStages?: string[];
  counts?: ProjectCounts;
}): WorkflowProgress {
  const { status, activeStage, contextConfirmed = false, staleStages = [], counts } = params;
  const reachedIndex = Math.max(0, STAGE_ORDER[status] ?? 0);
  const effectiveActive: StageKey =
    activeStage ??
    (status === "completed" || status === "execute"
      ? "execute"
      : status === "archived"
        ? "understand"
        : status);
  const activeIdx = Math.max(
    0,
    WORKFLOW_STAGES.findIndex((stage) => stage.key === effectiveActive),
  );

  // Determine genuine completion per stage from saved artifacts when counts are available,
  // otherwise derive strictly from status. Always keep completedCount and progressPct consistent.
  const completedFlags: Record<StageKey, boolean> =
    status === "completed"
      ? { understand: true, explore: true, challenge: true, decide: true, execute: true }
      : status === "archived"
        ? { understand: false, explore: false, challenge: false, decide: false, execute: false }
        : {
            understand: contextConfirmed || reachedIndex > 0,
            explore: counts ? counts.options > 0 : reachedIndex > 1,
            challenge: counts
              ? reachedIndex > 2 || counts.decisions > 0
              : reachedIndex > 2,
            decide: counts ? counts.decisions > 0 : reachedIndex > 3,
            execute: false,
          };

  const stages: StageStateItem[] = WORKFLOW_STAGES.map((stage, idx) => {
    const isCompleted = completedFlags[stage.key];
    const isActive = idx === activeIdx && status !== "archived";
    return {
      ...stage,
      state: isCompleted ? "completed" : isActive ? "active" : "upcoming",
      isStale: staleStages.includes(stage.key),
    };
  });

  const completedCount = WORKFLOW_STAGES.filter((s) => completedFlags[s.key]).length;
  const progressPct = Math.round((completedCount / WORKFLOW_STAGES.length) * 100);

  return {
    activeStageNumber: activeIdx + 1,
    completedCount,
    progressPct,
    currentStageLabel: WORKFLOW_STAGES[activeIdx]?.label ?? "Understand",
    stages,
  };
}
