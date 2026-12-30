import { AlertTriangle, Check, Lock } from "lucide-react";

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
  onSelectStage?: (stage: StageKey) => void;
}

export function StageStepper({
  currentStatus,
  activeStage,
  contextConfirmed,
  counts,
  staleStages = [],
  onSelectStage,
}: StageStepperProps) {
  const progress = computeWorkflowProgress({
    status: currentStatus,
    activeStage,
    contextConfirmed,
    counts,
    staleStages,
  });

  return (
    <nav aria-label="Thinking stages" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
        <span className="font-medium text-ink-700 tabular-nums">
          Stage {progress.activeStageNumber} of 5 · {progress.currentStageLabel}
        </span>
        <span className="tabular-nums">
          {progress.completedCount} of 5 completed · {progress.progressPct}%
        </span>
      </div>

      {/* Continuous workflow progress bar strictly tied to completedCount / 5 */}
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-[#eae2e4]"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full bg-brand-700 transition-[width] duration-300"
          style={{ width: `${progress.progressPct}%` }}
        />
      </div>

      <div className="overflow-x-auto pb-1">
        <ol className="grid min-w-[660px] grid-cols-5 gap-2">
          {progress.stages.map((stage, index) => {
            const isActive = stage.key === activeStage;
            const isCompleted = stage.state === "completed";
            const isUpcoming = stage.state === "upcoming";
            const clickable = Boolean(onSelectStage);

            return (
              <li key={stage.key}>
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => onSelectStage?.(stage.key)}
                  aria-current={isActive ? "step" : undefined}
                  className={cn(
                    "dt-btn group flex h-full w-full flex-col rounded-[12px] border px-3 py-2.5 text-left",
                    clickable && "cursor-pointer",
                    isActive
                      ? "border-brand-700 bg-surface text-ink-950"
                      : isCompleted
                        ? "border-[#cfe2d8] bg-[#f7fbf9] text-ink-950 hover:border-[#9ecbb5]"
                        : isUpcoming
                          ? "border-dashed border-border bg-subtle/60 text-ink-500 hover:border-line-strong hover:bg-surface hover:text-ink-950"
                          : "border-border bg-surface text-ink-700 hover:border-line-strong hover:text-ink-950",
                  )}
                  style={
                    isActive
                      ? { boxShadow: "0 3px 12px rgba(127, 24, 48, 0.08)" }
                      : undefined
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full tabular-nums text-[11px] font-medium transition-colors",
                          isActive
                            ? "bg-brand-700 text-[#faf8f7]"
                            : isCompleted
                              ? "bg-success text-[#faf8f7]"
                              : "border border-dashed border-[#c7bac0] bg-canvas text-ink-500",
                        )}
                      >
                        {isCompleted && !isActive ? (
                          <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
                        ) : isUpcoming && !isActive ? (
                          <Lock className="h-2.5 w-2.5" strokeWidth={1.75} aria-hidden="true" />
                        ) : (
                          index + 1
                        )}
                      </span>
                      <span
                        className={cn(
                          "text-[13.5px] font-medium",
                          isActive
                            ? "text-brand-700"
                            : isCompleted
                              ? "text-ink-950"
                              : "text-ink-500 group-hover:text-ink-950",
                        )}
                      >
                        {stage.label}
                      </span>
                    </span>
                    {stage.isStale && (
                      <AlertTriangle
                        className="h-3.5 w-3.5 shrink-0 text-warning"
                        strokeWidth={1.75}
                        aria-label="Needs refresh"
                      />
                    )}
                  </div>
                  <span className="mt-1 pl-7 text-[11.5px] leading-snug text-ink-500">
                    {stage.isStale
                      ? "Needs refresh"
                      : isCompleted
                        ? "Completed"
                        : isActive
                          ? stage.description
                          : "Not started"}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
