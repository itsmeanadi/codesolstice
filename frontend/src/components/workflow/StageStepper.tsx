import { AlertTriangle, Check } from "lucide-react";

import { cn } from "../../lib/utils";
import type { ProjectStatus } from "../../types/api";

export const WORKFLOW_STAGES = [
  { key: "understand", label: "Understand", description: "Goals & constraints" },
  { key: "explore", label: "Explore", description: "Distinct directions" },
  { key: "challenge", label: "Challenge", description: "Assumptions & risks" },
  { key: "decide", label: "Decide", description: "Trade-offs & choice" },
  { key: "execute", label: "Execute", description: "Milestones & tasks" },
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
      <ol className="flex min-w-[620px] items-stretch gap-2">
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
                  "dt-btn flex h-full w-full flex-col rounded-[12px] border px-3.5 py-3 text-left",
                  clickable && "cursor-pointer",
                  isCurrent
                    ? "border-brand-700 bg-[#f6e8eb] text-ink-950"
                    : "border-border bg-surface text-ink-500 hover:border-[#c9bcc0] hover:text-ink-950",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-medium">
                    <span
                      className={cn(
                        "inline-flex h-5 w-5 items-center justify-center rounded-full tabular-nums text-[11px] font-medium",
                        isCurrent
                          ? "bg-brand-700 text-[#faf8f7]"
                          : isCompleted
                            ? "bg-success text-[#faf8f7]"
                            : "border border-border bg-canvas text-ink-500",
                      )}
                    >
                      {isCompleted && !isCurrent ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <span className={cn("font-medium", isCurrent ? "text-brand-700" : "text-ink-950")}>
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
                <span className="mt-1.5 pl-7 text-xs text-ink-500">{stage.description}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
