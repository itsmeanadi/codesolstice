import { useState, type FormEvent, type RefObject } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  Sparkles,
} from "lucide-react";

import { BrandMark } from "../../components/ui/BrandMark";
import { Button } from "../../components/ui/Button";
import { STARTER_IDEAS, type StarterIdea } from "./starterIdeas";

export type DemoStageKey = "understand" | "explore" | "challenge" | "decide" | "execute";

export const DEMO_STAGE_ORDER: readonly {
  key: DemoStageKey;
  num: string;
  label: string;
  shortLabel: string;
}[] = [
  { key: "understand", num: "1", label: "Understand", shortLabel: "1  Understand" },
  { key: "explore", num: "2", label: "Explore", shortLabel: "2  Explore" },
  { key: "challenge", num: "3", label: "Challenge", shortLabel: "3  Challenge" },
  { key: "decide", num: "4", label: "Decide", shortLabel: "4  Decide" },
  { key: "execute", num: "5", label: "Execute", shortLabel: "5  Execute" },
] as const;

export interface InteractiveDemoStageProps {
  activeStage: DemoStageKey;
  onSelectStage: (stage: DemoStageKey) => void;
  canQuickStart: boolean;
  quickStartLoading: boolean;
  demoLoading: boolean;
  anyLoading: boolean;
  quickStartError: string | null;
  quickStartInputRef?: RefObject<HTMLInputElement | null>;
  onQuickStart: (prompt: string, title?: string) => Promise<void>;
  onOpenFullDemo: () => Promise<void>;
  onOpenAuth: () => void;
}

export function InteractiveDemoStage({
  activeStage,
  onSelectStage,
  canQuickStart,
  quickStartLoading,
  demoLoading,
  anyLoading,
  quickStartError,
  quickStartInputRef,
  onQuickStart,
  onOpenFullDemo,
  onOpenAuth,
}: InteractiveDemoStageProps) {
  const [ideaInput, setIdeaInput] = useState("");
  const [selectedStarter, setSelectedStarter] = useState<StarterIdea | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const stageIdx = DEMO_STAGE_ORDER.findIndex((s) => s.key === activeStage);
  const prevStage = stageIdx > 0 ? DEMO_STAGE_ORDER[stageIdx - 1] : null;
  const nextStage =
    stageIdx < DEMO_STAGE_ORDER.length - 1 ? DEMO_STAGE_ORDER[stageIdx + 1] : null;

  async function handleQuickStartSubmit(event: FormEvent) {
    event.preventDefault();
    setLocalError(null);

    if (!canQuickStart) {
      onOpenAuth();
      return;
    }

    const trimmed = ideaInput.trim();
    if (trimmed.length < 10) {
      setLocalError("Write at least one short sentence (10+ characters), or pick a starter below.");
      return;
    }

    const matchedTitle =
      selectedStarter && selectedStarter.prompt.trim() === trimmed
        ? selectedStarter.title
        : undefined;
    await onQuickStart(trimmed, matchedTitle);
  }

  function applyStarter(idea: StarterIdea) {
    setSelectedStarter(idea);
    setIdeaInput(idea.prompt);
    setLocalError(null);
    quickStartInputRef?.current?.focus();
  }

  return (
    <div
      id="demo"
      className="dt-enter-media dt-paper-stage mt-7 w-full scroll-mt-24 overflow-hidden rounded-t-[20px] border-x border-t border-[#e2d9d6] px-3 pt-5 pb-6 sm:mt-8 sm:px-7 sm:pt-7 sm:pb-8 lg:px-10 lg:pt-8 lg:pb-10"
    >
      {/* Interactive 5-stage preview card */}
      <div
        role="region"
        aria-label="Interactive walkthrough of Brainstorm showing Campus Textbook Exchange"
        className="mx-auto grid max-w-[1060px] overflow-hidden rounded-[14px] border border-border bg-surface text-left md:grid-cols-[232px_1fr]"
        style={{ boxShadow: "0 16px 44px rgba(23, 20, 23, 0.09)" }}
      >
        {/* Desktop left stage navigator */}
        <div className="hidden border-r border-border bg-[#fbf9f8] p-5 md:flex md:flex-col">
          <div className="flex items-center gap-2 text-[13.5px] font-medium text-ink-950">
            <BrandMark className="h-4 w-4" />
            <span>Brainstorm</span>
          </div>
          <p className="mt-5 text-[11px] font-medium text-ink-500">
            Interactive sample · click any step
          </p>
          <p className="mt-0.5 truncate text-[13.5px] font-medium text-ink-950">
            Campus Textbook Exchange
          </p>

          <div role="tablist" aria-label="Sample walkthrough stages" className="mt-4 space-y-1">
            {DEMO_STAGE_ORDER.map((stage, idx) => {
              const isActive = stage.key === activeStage;
              const isVisited = idx < stageIdx;
              return (
                <button
                  key={stage.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectStage(stage.key)}
                  className={`flex w-full cursor-pointer items-center justify-between rounded-[8px] px-2.5 py-2 text-left text-[13px] tabular-nums transition-colors ${
                    isActive
                      ? "bg-brand-100 font-medium text-brand-700"
                      : isVisited
                        ? "text-ink-950 hover:bg-subtle"
                        : "text-ink-500 hover:bg-subtle hover:text-ink-950"
                  }`}
                >
                  <span>{stage.shortLabel}</span>
                  {isVisited && (
                    <Check
                      className="h-3.5 w-3.5 text-success"
                      strokeWidth={2.25}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {canQuickStart && (
            <div className="mt-auto border-t border-border pt-4">
              <button
                type="button"
                disabled={anyLoading && !demoLoading}
                onClick={() => void onOpenFullDemo()}
                className="inline-flex w-full cursor-pointer items-center justify-between rounded-[8px] border border-border bg-surface px-3 py-2 text-xs font-medium text-ink-700 transition-colors hover:border-brand-700 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>{demoLoading ? "Opening sample..." : "Open full walkthrough"}</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* Right live stage canvas */}
        <div className="flex flex-col justify-between p-5 sm:p-7">
          <div>
            {/* Mobile compact stage tabs */}
            <div
              role="tablist"
              aria-label="Sample walkthrough stages (mobile)"
              className="mb-4 flex gap-1.5 overflow-x-auto pb-1 md:hidden"
            >
              {DEMO_STAGE_ORDER.map((stage) => {
                const isActive = stage.key === activeStage;
                return (
                  <button
                    key={stage.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onSelectStage(stage.key)}
                    className={`shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-brand-100 text-brand-700"
                        : "bg-subtle text-ink-700 hover:text-ink-950"
                    }`}
                  >
                    {stage.num}. {stage.label}
                  </button>
                );
              })}
            </div>

            {activeStage === "understand" && (
              <div className="bs-stage-enter">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <p className="text-[12.5px] font-medium text-brand-700">Stage 1 · Understand</p>
                    <p className="mt-0.5 text-[17px] font-medium text-ink-950">
                      Clarify the real constraints before generating ideas
                    </p>
                    <p className="mt-1 text-[13px] text-ink-500">
                      Original prompt: &ldquo;Help first-year students trade used textbooks before
                      classes start — web app or lightweight pilot?&rdquo;
                    </p>
                  </div>
                  <span className="rounded-full border border-[#bddccd] bg-[#eaf4ef] px-3 py-1 text-xs font-medium text-success">
                    Context confirmed
                  </span>
                </div>

                <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
                  <div className="rounded-[12px] border border-border bg-subtle p-4">
                    <p className="text-[11.5px] font-medium text-brand-700">
                      Clarifying question · Why this matters
                    </p>
                    <p className="mt-1 text-[13.5px] font-medium text-ink-950">
                      What is your biggest constraint right now?
                    </p>
                    <p className="mt-2 rounded-[8px] border border-border bg-surface px-3 py-2 text-[13px] text-ink-700">
                      &ldquo;Zero club budget, 2 weeks before classes start, and ~5 volunteer
                      hours/week.&rdquo;
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-[#dfc0c7] bg-[#fbf6f7] p-4">
                    <p className="text-[11.5px] font-medium text-brand-700">
                      Editable context summary
                    </p>
                    <ul className="mt-2 space-y-1.5 text-[13px] text-ink-700">
                      <li className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                        <span>Goal: 25+ completed swaps before week 2</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                        <span>Constraints: ₹0 upfront spend, 14-day window</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                        <span>Unknown: Best campus handoff spot to prevent no-shows</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {activeStage === "explore" && (
              <div className="bs-stage-enter">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <p className="text-[12.5px] font-medium text-brand-700">Stage 2 · Explore</p>
                    <p className="mt-0.5 text-[17px] font-medium text-ink-950">
                      Compare 3 materially different approaches
                    </p>
                    <p className="mt-1 text-[13px] text-ink-500">
                      Shortlist your strongest paths, edit wording inline, or set weak fits aside.
                    </p>
                  </div>
                  <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-medium text-brand-700">
                    2 shortlisted
                  </span>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-[12px] border border-[#dfc0c7] bg-[#fbf6f7] p-3.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="text-[13.5px] font-medium text-brand-700">
                        Concierge Swap Week
                      </p>
                      <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10.5px] font-medium text-brand-700">
                        Shortlisted
                      </span>
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-700">
                      Simple listing form + daily manual matching + one 2-hour library table
                      handoff.
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-[#dfc0c7] bg-[#fbf6f7] p-3.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="text-[13.5px] font-medium text-brand-700">Listing Web App</p>
                      <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10.5px] font-medium text-brand-700">
                        Shortlisted
                      </span>
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-700">
                      Searchable React catalog with course filters, reusable across future
                      semesters.
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-border bg-subtle p-3.5">
                    <p className="text-[13.5px] font-medium text-ink-950">WhatsApp Digest</p>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-500">
                      Daily structured post inside existing department groups—fast reach, but
                      scrolls away quickly.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeStage === "challenge" && (
              <div className="bs-stage-enter">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <p className="text-[12.5px] font-medium text-brand-700">Stage 3 · Challenge</p>
                    <p className="mt-0.5 text-[17px] font-medium text-ink-950">
                      Stress-test hidden assumptions before building
                    </p>
                    <p className="mt-1 text-[13px] text-ink-500">
                      Every high-importance assumption comes with a fast real-world test.
                    </p>
                  </div>
                  <span className="rounded-full border border-[#e8cd9f] bg-[#fbf3e6] px-3 py-1 text-xs font-medium text-warning">
                    1 needs test
                  </span>
                </div>

                <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
                  <div className="rounded-[12px] border border-[#e8cd9f] bg-[#fbf3e6]/60 p-4">
                    <div className="flex items-center gap-1.5 text-[12px] font-medium text-warning">
                      <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      High-importance assumption
                    </div>
                    <p className="mt-1.5 text-[13.5px] font-medium text-ink-950">
                      Seniors still have intact textbooks they want to sell.
                    </p>
                    <p className="mt-1.5 text-[12.5px] text-ink-700">
                      <span className="font-medium text-ink-950">Quick test:</span> Run a 24-hour
                      poll in 2 senior class groups before writing any code.
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-border bg-subtle p-4">
                    <p className="text-[12px] font-medium text-brand-700">
                      Top risk &amp; counterargument
                    </p>
                    <p className="mt-1.5 text-[13.5px] font-medium text-ink-950">
                      Empty marketplace effect — buyers arrive before listings.
                    </p>
                    <p className="mt-1.5 text-[12.5px] text-ink-700">
                      <span className="font-medium text-ink-950">Mitigation:</span> Seed 20 seller
                      listings first before inviting freshmen.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeStage === "decide" && (
              <div className="bs-stage-enter">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <p className="text-[12.5px] font-medium text-brand-700">Stage 4 · Decide</p>
                    <p className="mt-0.5 text-[17px] font-medium text-ink-950">
                      Compare approaches against your constraints
                    </p>
                    <p className="mt-1 text-[13px] text-ink-500">
                      Zero budget · 2 weeks before classes · 5 volunteer hrs/week
                    </p>
                  </div>
                  <span className="rounded-full border border-[#bddccd] bg-[#eaf4ef] px-3 py-1 text-xs font-medium text-success">
                    Confirmed decision
                  </span>
                </div>

                <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
                  <div className="rounded-[12px] border border-[#dfc0c7] bg-[#fbf6f7] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[14px] font-medium text-brand-700">Concierge Swap Week</p>
                      <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-medium text-brand-700">
                        Chosen
                      </span>
                    </div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink-700">
                      Launches in 48 hours at zero cost. Reveals real supply and handoff friction
                      before writing code.
                    </p>
                  </div>
                  <div className="rounded-[12px] border border-border bg-subtle p-4">
                    <p className="text-[14px] font-medium text-ink-950">Listing Web App</p>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-ink-500">
                      Reusable across semesters, but carries high risk of an empty catalog inside a
                      two-week deadline.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeStage === "execute" && (
              <div className="bs-stage-enter">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <p className="text-[12.5px] font-medium text-brand-700">Stage 5 · Execute</p>
                    <p className="mt-0.5 text-[17px] font-medium text-ink-950">
                      Turn your confirmed choice into concrete steps
                    </p>
                    <p className="mt-1 text-[13px] text-ink-500">
                      Milestones, tasks, dependencies, and 1-click Markdown export.
                    </p>
                  </div>
                  <span className="rounded-full border border-[#bddccd] bg-[#eaf4ef] px-3 py-1 text-xs font-medium text-success">
                    Ready to run
                  </span>
                </div>

                <div className="mt-4 rounded-[12px] border border-[#dfc0c7] bg-[#fbf6f7] px-4 py-3.5">
                  <p className="text-[11.5px] font-medium text-brand-700">First next action</p>
                  <p className="mt-0.5 text-[13.5px] font-medium text-ink-950">
                    Share the 4-field listing form in 2 senior branch groups to gather the first 10
                    books before inviting freshmen.
                  </p>
                </div>

                <ul className="mt-3 grid gap-2 text-[13px] text-ink-700 sm:grid-cols-2">
                  <li className="flex items-center gap-2 rounded-[8px] border border-border bg-subtle px-3 py-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                    <span>Book 2-hour library table slot</span>
                  </li>
                  <li className="flex items-center gap-2 rounded-[8px] border border-border bg-subtle px-3 py-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-ink-500" aria-hidden="true" />
                    <span>Match first 15 buyer-seller pairs</span>
                  </li>
                </ul>
              </div>
            )}
          </div>

          {/* Interactive footer bar inside preview */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <span className="text-xs text-ink-500">
              Previewing Stage {stageIdx + 1} of 5 ·{" "}
              <span className="font-medium text-ink-700">Campus Textbook Exchange</span>
            </span>
            <div className="flex items-center gap-2">
              {prevStage && (
                <button
                  type="button"
                  onClick={() => onSelectStage(prevStage.key)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-700 transition-colors hover:bg-subtle hover:text-ink-950"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  {prevStage.label}
                </button>
              )}
              {nextStage ? (
                <button
                  type="button"
                  onClick={() => onSelectStage(nextStage.key)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] bg-brand-100 px-3 py-1.5 text-xs font-medium text-brand-700 transition-colors hover:bg-[#edd4da]"
                >
                  Next: {nextStage.label}
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              ) : (
                canQuickStart && (
                  <button
                    type="button"
                    disabled={anyLoading && !demoLoading}
                    onClick={() => void onOpenFullDemo()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-[8px] bg-brand-700 px-3 py-1.5 text-xs font-medium text-action-ink transition-colors hover:bg-brand-900 disabled:opacity-50"
                  >
                    <Compass className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    {demoLoading ? "Opening..." : "Open interactive workspace"}
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Inline quick-start bar: lets new users launch their own idea while reading */}
      {canQuickStart && (
        <div className="mx-auto mt-4 max-w-[1060px] rounded-[14px] border border-border bg-surface p-4 text-left sm:p-5">
          <form onSubmit={(e) => void handleQuickStartSubmit(e)} noValidate>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <label htmlFor="landing-quick-idea" className="sr-only">
                  Try Brainstorm with your own rough idea
                </label>
                <Sparkles
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-brand-700"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  ref={quickStartInputRef}
                  id="landing-quick-idea"
                  type="text"
                  value={ideaInput}
                  onChange={(e) => {
                    setIdeaInput(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder="Start right now: type a rough idea or click a starter below..."
                  className="bs-input py-2.5 pr-3.5 pl-10 text-[14.5px]"
                />
              </div>
              <Button
                type="submit"
                size="md"
                loading={quickStartLoading}
                disabled={anyLoading && !quickStartLoading}
                className="w-full shrink-0 sm:w-auto"
              >
                Start with this idea
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-ink-500">Or try a 1-click starter:</span>
              {STARTER_IDEAS.map((idea) => (
                <button
                  key={idea.id}
                  type="button"
                  disabled={anyLoading}
                  onClick={() => applyStarter(idea)}
                  className={`cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                    selectedStarter?.id === idea.id && ideaInput.trim() === idea.prompt.trim()
                      ? "border-brand-700 bg-brand-100 text-brand-700"
                      : "border-border bg-subtle text-ink-700 hover:border-brand-700 hover:text-brand-700"
                  }`}
                >
                  {idea.label}
                </button>
              ))}
            </div>

            {(localError || quickStartError) && (
              <p role="alert" className="mt-2.5 text-xs font-medium text-danger">
                {localError || quickStartError}
              </p>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
