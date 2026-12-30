import { AlertTriangle, Check } from "lucide-react";

import { cn } from "../../lib/utils";
import type { ProjectStatus } from "../../types/api";

export const WORKFLOW_STAGES = [
  { key: "understand", label: "Understand", description: "Clarify goals and constraints" },
  { key: "explore", label: "Explore", description: "Compare distinct directions" },
  { key: "challenge", label: "Challenge", description: "Test assumptions and risks" },
  { key: "decide", label: "Decide", description: "Weigh trade-offs and confirm" },
  { key: "execute", label: "Execute", description: "Turn choice into milestones" },
] as const;

export type StageKey = (typeof WORKFLOW_STAGES)[number]["key"];

const STAGE_ORDER: Record<ProjectStatus, number> = {
  understand: 0,
  explore: 1,
  challenge: 2,
  decide: 3,
  execute: 4,
  completed: 5,
  archived: -1,
};

export interface StageStepperProps {
  currentStatus: ProjectStatus;
  activeStage: StageKey;
  staleStages?: string[];
  onSelectStage?: (stage: StageKey) => void;
}

export function StageStepper({
  currentStatus,
  activeStage,
  staleStages = [],
  onSelectStage,
}: StageStepperProps) {
  const reachedIndex = STAGE_ORDER[currentStatus] ?? 0;

  return (
    <nav aria-label="Thinking stages" className="overflow-x-auto pb-1">
      <ol className="flex min-w-[600px] items-stretch gap-2">
        {WORKFLOW_STAGES.map((stage, index) => {
          const isCurrent = stage.key === activeStage;
          const isCompleted = reachedIndex > index;
          const isStale = staleStages.includes(stage.key);
          const clickable = Boolean(onSelectStage);

          return (
            <li key={stage.key} className="flex-1">
              <button
                type="button"
                disabled={!clickable}
                onClick={() => onSelectStage?.(stage.key)}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "flex h-full w-full flex-col rounded-[12px] border px-3.5 py-2.5 text-left transition-colors",
                  clickable && "cursor-pointer",
                  isCurrent
                    ? "border-brand-600 bg-brand-100/70 text-brand-900"
                    : "border-border bg-surface text-ink-700 hover:bg-rose-50",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-medium">
                    <span
                      className={cn(
                        "inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold",
                        isCurrent
                          ? "bg-brand-600 text-surface"
                          : isCompleted
                            ? "bg-success text-surface"
                            : "bg-canvas text-ink-500 border border-border",
                      )}
                    >
                      {isCompleted && !isCurrent ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span className={cn("font-semibold", isCurrent ? "text-brand-900" : "text-ink-950")}>
                      {stage.label}
                    </span>
                  </span>
                  {isStale && (
                    <AlertTriangle
                      className="h-3.5 w-3.5 shrink-0 text-warning"
                      aria-label="May need review"
                    />
                  )}
                </div>
                <span className="mt-1 pl-6 text-xs text-ink-500">{stage.description}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
