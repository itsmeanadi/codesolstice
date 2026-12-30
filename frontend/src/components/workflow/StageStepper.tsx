import { Check, ChevronRight } from "lucide-react";

import {
  computeWorkflowProgress,
  STAGE_ORDER,
  WORKFLOW_STAGES,
  type StageKey,
} from "../../lib/workflowProgress";
import { cn } from "../../lib/utils";
import type { ProjectCounts, ProjectStatus } from "../../types/api";

export { STAGE_ORDER, WORKFLOW_STAGES, type StageKey };

export interface StageStepperProps {
  currentStatus: ProjectStatus;
  activeStage: StageKey;
  contextConfirmed?: boolean;
  counts?: ProjectCounts;
  staleStages?: string[];
  /** Explicit steps completed during the current walkthrough (overrides pre-ticked DB state). */
  completedStages?: StageKey[];
  onSelectStage?: (stage: StageKey) => void;
}

export function StageStepper({
  currentStatus,
  activeStage,
  contextConfirmed,
  counts,
  staleStages = [],
  completedStages,
  onSelectStage,
}: StageStepperProps) {
  const computed = computeWorkflowProgress({
    status: currentStatus,
    activeStage,
    contextConfirmed,
    counts,
    staleStages,
  });

  const activeIdx = Math.max(
    0,
    WORKFLOW_STAGES.findIndex((s) => s.key === activeStage),
  );
  const completedSet = completedStages
    ? new Set(completedStages)
    : new Set(computed.stages.filter((s) => s.state === "completed").map((s) => s.key));
  const completedCount = WORKFLOW_STAGES.filter((s) => completedSet.has(s.key)).length;
  const progressPct = Math.round((completedCount / WORKFLOW_STAGES.length) * 100);

  return (
    <nav
      aria-label="Thinking stages"
      className="relative overflow-hidden rounded-[11px] border border-border bg-surface px-2 py-1.5"
    >
      <div className="flex items-center justify-between gap-2 overflow-x-auto">
        <ol className="flex items-center gap-0.5 whitespace-nowrap">
          {WORKFLOW_STAGES.map((stage, index) => {
            const isActive = stage.key === activeStage;
            const isCompleted = completedSet.has(stage.key);
            const clickable = Boolean(onSelectStage);

            return (
              <li key={stage.key} className="flex items-center gap-0.5">
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => onSelectStage?.(stage.key)}
                  aria-current={isActive ? "step" : undefined}
                  title={`Step ${index + 1}: ${stage.description}`}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-[7px] px-2.5 py-1.5 text-[12.5px] transition-colors",
                    clickable && "cursor-pointer",
                    isActive
                      ? "bg-brand-100/85 font-medium text-brand-700"
                      : isCompleted
                        ? "font-medium text-ink-950 hover:bg-subtle"
                        : "text-ink-500 hover:bg-subtle hover:text-ink-950",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full tabular-nums text-[10.5px] font-medium transition-colors",
                      isActive
                        ? "bg-brand-700 text-[#faf8f7]"
                        : isCompleted
                          ? "bg-success text-[#faf8f7]"
                          : "bg-subtle text-ink-500",
                    )}
                  >
                    {isCompleted && !isActive ? (
                      <Check className="h-2.5 w-2.5" strokeWidth={2.75} aria-hidden="true" />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span>{stage.label}</span>
                </button>
                {index < WORKFLOW_STAGES.length - 1 && (
                  <ChevronRight
                    className="h-3 w-3 shrink-0 text-[#cfc4c8]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
              </li>
            );
          })}
        </ol>

        <span
          className="hidden shrink-0 pr-1.5 tabular-nums text-[11.5px] text-ink-500 sm:inline"
          aria-live="polite"
        >
          {activeIdx + 1}/5 · {progressPct}%
        </span>
      </div>

      {/* Hairline progress rail synced strictly to completedSteps */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[#efe9eb]"
        aria-hidden="true"
      >
        <div
          className="h-full bg-brand-700 transition-[width] duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </nav>
  );
}
