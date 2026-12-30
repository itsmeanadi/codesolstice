import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  Plus,
  Scale,
  ThumbsUp,
  X,
} from "lucide-react";

import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { AILoadingBanner, EmptyState, ErrorState, LoadingSkeleton } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import { ApiClientError } from "../../lib/api/client";
import {
  compareDecisionOptions,
  confirmDecision,
  getDecideState,
  listOptions,
} from "../../lib/api/workflow";
import { cn } from "../../lib/utils";
import type { DecideStateResponse, OptionItem, ProjectDetail } from "../../types/api";

const DEFAULT_CRITERIA = ["Speed to learn", "Fit with constraints", "Long-term leverage"];

export interface DecidePanelProps {
  project: ProjectDetail;
  onNotifyAI?: (text: string, stage: "understand" | "explore" | "challenge" | "decide" | "execute", thinking?: boolean) => void;
  onChanged: () => void;
  onContinueToExecute: () => void;
}

export function DecidePanel({
  project,
  onNotifyAI,
  onChanged,
  onContinueToExecute,
}: DecidePanelProps) {
  const { pushToast } = useToast();

  const [options, setOptions] = useState<OptionItem[]>([]);
  const [state, setState] = useState<DecideStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [criteria, setCriteria] = useState<string[]>(DEFAULT_CRITERIA);
  const [criterionDraft, setCriterionDraft] = useState("");
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedOptId, setSelectedOptId] = useState<string>("");
  const [decisionText, setDecisionText] = useState("");
  const [rationale, setRationale] = useState("");
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [opts, decide] = await Promise.all([
        listOptions(project.id),
        getDecideState(project.id),
      ]);
      const activeOpts = opts.filter((o) => !o.is_rejected);
      setOptions(activeOpts);
      setState(decide);
      const shortlisted = activeOpts.filter((o) => o.is_selected).map((o) => o.id);
      const initialIds =
        shortlisted.length > 0
          ? shortlisted.slice(0, 3)
          : activeOpts.slice(0, 3).map((o) => o.id);
      setPickedIds(initialIds);
      if (activeOpts.length > 0) {
        const defaultOpt =
          activeOpts.find((o) => o.id === decide.active_decision?.selected_option_id) ??
          activeOpts.find((o) => o.is_selected) ??
          activeOpts[0];
        setSelectedOptId(defaultOpt.id);
        setDecisionText(
          decide.active_decision?.decision_text ?? `Pursue: ${defaultOpt.title}`,
        );
        setRationale(decide.active_decision?.rationale ?? "");
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load decision state.");
    } finally {
      setLoading(false);
    }
  }, [project.id]);

  useEffect(() => {
    void load();
  }, [load]);

  function addCriterion() {
    const cleaned = criterionDraft.trim();
    if (!cleaned || criteria.length >= 6 || criteria.includes(cleaned)) {
      return;
    }
    setCriteria((prev) => [...prev, cleaned]);
    setCriterionDraft("");
  }

  function toggleOption(id: string) {
    setPickedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 3) {
        pushToast("Compare up to 3 options at a time", "info");
        return prev;
      }
      return [...prev, id];
    });
  }

  function openConfirmForOption(opt?: OptionItem) {
    if (opt) {
      setSelectedOptId(opt.id);
      setDecisionText(`Pursue: ${opt.title}`);
    }
    setError(null);
    setConfirmOpen(true);
  }

  async function handleCompare() {
    setError(null);
    setComparing(true);
    try {
      const next = await compareDecisionOptions(project.id, {
        criteria,
        option_ids: pickedIds,
      });
      setState(next);
      onChanged();
      pushToast("Comparison updated", "success");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not compare options.");
    } finally {
      setComparing(false);
    }
  }

  async function handleConfirm() {
    if (decisionText.trim().length < 5) {
      setError("Describe the decision you are confirming (at least 5 characters).");
      return;
    }
    setConfirming(true);
    setError(null);
    try {
      const next = await confirmDecision(project.id, {
        selected_option_id: selectedOptId || null,
        decision_text: decisionText.trim(),
        rationale: rationale.trim(),
        confirmed_by_user: true,
      });
      setState(next);
      setConfirmOpen(false);
      onChanged();
      onNotifyAI?.(
        `Decision recorded: "${decisionText.trim()}". Move to Execute when you're ready for milestones.`,
        "decide",
      );
      pushToast("Decision confirmed and saved", "success");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not confirm decision.");
    } finally {
      setConfirming(false);
    }
  }

  const comparison = state?.comparison;
  const activeDecision = state?.active_decision;
  const optionById = new Map(options.map((o) => [o.id, o]));

  if (loading) {
    return <LoadingSkeleton lines={3} />;
  }

  if (options.length === 0) {
    return (
      <EmptyState
        icon={<Scale className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
        title="No approaches to compare yet"
        description="Go back to Stage 2 (Explore) using the stage bar above to generate options first, then return here to weigh trade-offs and confirm your choice."
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Prominent saved decision banner */}
      {activeDecision && (
        <Card className="border-[#b8dcc9] bg-[#f4faf7] space-y-2.5 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Badge tone="success">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              Your confirmed decision
            </Badge>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => openConfirmForOption()}>
                Change decision
              </Button>
              <Button size="sm" onClick={onContinueToExecute}>
                Plan execution
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </div>
          </div>
          <p
            className="text-[22px] leading-snug text-ink-950"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {activeDecision.decision_text}
          </p>
          {activeDecision.rationale && (
            <p className="text-[14.5px] leading-relaxed text-ink-700">
              <span className="font-medium text-ink-950">Why you chose this: </span>
              {activeDecision.rationale}
            </p>
          )}
        </Card>
      )}

      {/* Setup criteria + option selection */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[22px] leading-snug text-ink-950">Step 4 · Decide your direction</h2>
            <p className="mt-1 text-[14.5px] text-ink-500">
              Pick up to 3 options and the criteria that matter most to you. AI summarizes
              qualitative trade-offs; nothing is finalized until you click confirm.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {state?.is_demo_output && <Badge tone="warning">Demo AI</Badge>}
            <Badge tone="neutral">Qualitative · no fake scores</Badge>
          </div>
        </div>

          <div>
            <p className="text-[13.5px] font-medium text-ink-950">
              Click to select options to compare ({pickedIds.length}/3)
            </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {options.map((opt) => {
              const checked = pickedIds.includes(opt.id);
              const isConfirmedChoice = activeDecision?.selected_option_id === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleOption(opt.id)}
                  aria-pressed={checked}
                  className={cn(
                    "dt-btn inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border px-3.5 py-2 text-[14px]",
                    checked
                      ? "border-brand-700 bg-brand-100 font-medium text-brand-700"
                      : "border-border bg-surface text-ink-700 hover:border-line-strong hover:text-ink-950",
                  )}
                >
                  {checked && <Check className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />}
                  <span>{opt.title}</span>
                  {isConfirmedChoice && (
                    <span className="ml-1 rounded-full bg-success px-2 py-0.5 text-[10.5px] font-medium text-[#faf8f7]">
                      Chosen
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-[13.5px] font-medium text-ink-950">Criteria that matter most</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {criteria.map((c) => (
              <span
                key={c}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-subtle px-3 py-1 text-xs font-medium text-ink-950"
              >
                {c}
                {criteria.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${c}`}
                    onClick={() => setCriteria((prev) => prev.filter((item) => item !== c))}
                    className="cursor-pointer rounded-full text-ink-500 hover:text-ink-950"
                  >
                    <X className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                  </button>
                )}
              </span>
            ))}
          </div>
          {criteria.length < 6 && (
            <div className="mt-3 flex max-w-sm gap-2">
              <input
                type="text"
                value={criterionDraft}
                maxLength={80}
                onChange={(e) => setCriterionDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCriterion();
                  }
                }}
                placeholder="Add custom criterion..."
                className="bs-input py-2 text-sm"
              />
              <Button variant="secondary" size="sm" onClick={addCriterion}>
                <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Add
              </Button>
            </div>
          )}
        </div>

        {comparing && (
          <AILoadingBanner message="Weighing selected options against your criteria..." />
        )}

        {error && (
          <ErrorState
            title="Could not update decision comparison"
            message={error}
            onRetry={pickedIds.length > 0 ? () => void handleCompare() : undefined}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <Button
            variant={comparison ? "secondary" : "primary"}
            loading={comparing}
            disabled={pickedIds.length === 0}
            onClick={() => void handleCompare()}
          >
            <Scale className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            {comparison ? "Refresh comparison" : "Compare selected options"}
          </Button>
          <Button
            variant={comparison ? "primary" : "secondary"}
            onClick={() => openConfirmForOption()}
          >
            Confirm my decision
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>
      </Card>

      {comparison && (
        <div className={cn("space-y-4 transition-opacity", comparing && "pointer-events-none opacity-60")}>
          {/* Side-by-side option comparison with aligned bottom actions */}
          <div
            className={cn(
              "grid items-stretch gap-4",
              comparison.comparisons.length >= 3
                ? "md:grid-cols-2 xl:grid-cols-3"
                : "md:grid-cols-2",
            )}
          >
            {comparison.comparisons.map((item) => {
              const opt = optionById.get(item.option_id);
              const isChosen = activeDecision?.selected_option_id === item.option_id;
              return (
                <Card
                  key={item.option_id}
                  className={cn(
                    "flex h-full flex-col justify-between gap-4 p-4 sm:p-5",
                    isChosen && "border-success bg-[#f7fbf9]",
                  )}
                >
                  <div className="flex flex-1 flex-col gap-3.5">
                    <div className="flex min-h-[44px] items-start justify-between gap-2 border-b border-border pb-3">
                      <h3 className="text-[18.5px] leading-snug text-ink-950">
                        {opt?.title ?? "Option"}
                      </h3>
                      {isChosen && <Badge tone="success">Selected</Badge>}
                    </div>

                    {item.strengths.length > 0 && (
                      <div className="space-y-1.5 text-[14px]">
                        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                          <ThumbsUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Strengths
                        </p>
                        <ul className="space-y-1 text-ink-700">
                          {item.strengths.map((s, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-success" aria-hidden="true" />
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {item.weaknesses.length > 0 && (
                      <div className="space-y-1.5 text-[14px]">
                        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-warning">
                          <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Weaknesses
                        </p>
                        <ul className="space-y-1 text-ink-700">
                          {item.weaknesses.map((w, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-warning" aria-hidden="true" />
                              <span>{w}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {item.tradeoffs.length > 0 && (
                      <div className="mt-auto rounded-[10px] bg-subtle px-3.5 py-2.5 text-[13px] leading-relaxed text-ink-700">
                        <span className="font-medium text-ink-950">Trade-off: </span>
                        {item.tradeoffs.join(" ")}
                      </div>
                    )}
                  </div>

                  {opt && (
                    <Button
                      variant={isChosen ? "secondary" : "primary"}
                      size="sm"
                      onClick={() => openConfirmForOption(opt)}
                      className="mt-auto w-full"
                    >
                      {isChosen ? "Update confirmed choice" : "Choose this option"}
                    </Button>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Qualitative scenarios */}
          <Card className="space-y-4">
            <div>
              <h3 className="text-[20px] leading-snug text-ink-950">Qualitative scenarios</h3>
              <p className="mt-0.5 text-sm text-ink-500">
                What could realistically happen in optimistic, typical, and difficult cases.
              </p>
            </div>
            <div className="grid items-stretch gap-3.5 md:grid-cols-3 text-[14px]">
              <div className="flex h-full flex-col rounded-[12px] border border-[#c4dfd1] bg-[#f7fbf9] p-4">
                <p className="text-xs font-medium text-success">Best case</p>
                <p className="mt-1.5 leading-relaxed text-ink-700">
                  {comparison.scenarios.best_case}
                </p>
              </div>
              <div className="flex h-full flex-col rounded-[12px] bg-subtle p-4">
                <p className="text-xs font-medium text-ink-950">Base case</p>
                <p className="mt-1.5 leading-relaxed text-ink-700">
                  {comparison.scenarios.base_case}
                </p>
              </div>
              <div className="flex h-full flex-col rounded-[12px] border border-[#e8cd9f] bg-[#fbf6ef] p-4">
                <p className="text-xs font-medium text-warning">Worst case</p>
                <p className="mt-1.5 leading-relaxed text-ink-700">
                  {comparison.scenarios.worst_case}
                </p>
              </div>
            </div>
          </Card>

          {/* Conditional framing — AI recommends, user decides */}
          <Card className="space-y-3 border-[#dfc0c7] bg-[#fbf6f7]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700">
                <Compass className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Conditional recommendation
              </span>
              <Badge tone="neutral">You decide</Badge>
            </div>
            <p className="text-[15px] leading-relaxed text-ink-950">{comparison.recommendation}</p>
            {comparison.uncertainties.length > 0 && (
              <div className="border-t border-[#e7d0d5] pt-3">
                <p className="text-xs font-medium text-ink-700">Remaining uncertainties</p>
                <ul className="mt-1.5 space-y-1 text-[13.5px] text-ink-700">
                  {comparison.uncertainties.map((u, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-brand-700" aria-hidden="true" />
                      <span>{u}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        </div>
      )}

      <Dialog
        open={confirmOpen}
        onClose={() => !confirming && setConfirmOpen(false)}
        size="lg"
        title="Confirm your decision"
        description="AI suggestions never become your decision automatically. Confirming records your explicit choice in project history."
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="decide-option" className="block text-sm font-medium text-ink-950">
              Anchor option
            </label>
            <select
              id="decide-option"
              value={selectedOptId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedOptId(nextId);
                const opt = optionById.get(nextId);
                if (opt) {
                  setDecisionText(`Pursue: ${opt.title}`);
                }
              }}
              className="bs-input mt-1.5"
            >
              {options.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.title}
                </option>
              ))}
              <option value="">Custom / combined direction</option>
            </select>
          </div>
          <div>
            <label htmlFor="decide-text" className="block text-sm font-medium text-ink-950">
              Your decision statement
            </label>
            <textarea
              id="decide-text"
              rows={2}
              value={decisionText}
              maxLength={2000}
              onChange={(e) => setDecisionText(e.target.value)}
              className="bs-input mt-1.5 resize-y"
            />
          </div>
          <div>
            <label htmlFor="decide-rationale" className="block text-sm font-medium text-ink-950">
              Why this choice (optional)
            </label>
            <textarea
              id="decide-rationale"
              rows={3}
              value={rationale}
              maxLength={2000}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="Note the key trade-off or priority behind your call..."
              className="bs-input mt-1.5 resize-y"
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2.5 border-t border-border pt-4">
            <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={confirming}>
              Cancel
            </Button>
            <Button loading={confirming} onClick={() => void handleConfirm()}>
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Confirm decision
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
