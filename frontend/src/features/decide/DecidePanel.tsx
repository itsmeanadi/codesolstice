import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Plus, Scale, X } from "lucide-react";

import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { EmptyState, LoadingSkeleton } from "../../components/ui/States";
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
  onChanged: () => void;
  onContinueToExecute: () => void;
}

export function DecidePanel({
  project,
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
          decide.active_decision?.decision_text ??
            `Pursue: ${defaultOpt.title}`,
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
        return prev;
      }
      return [...prev, id];
    });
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
      setError(
        err instanceof ApiClientError ? err.message : "Could not compare options.",
      );
    } finally {
      setComparing(false);
    }
  }

  async function handleConfirm() {
    if (decisionText.trim().length < 5) {
      setError("Describe the decision you are confirming.");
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
      pushToast("Decision confirmed", "success");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not confirm decision.",
      );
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
        title="No approaches to compare yet"
        description="Generate directions in Explore first, then return here to compare trade-offs and confirm your choice."
      />
    );
  }

  return (
    <div className="space-y-5">
      {activeDecision && (
        <Card className="border-success/40 bg-surface space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-success">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Confirmed decision
            </span>
            <Button size="sm" onClick={onContinueToExecute}>
              Turn this decision into a plan
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          <p className="text-base font-medium text-ink-950">{activeDecision.decision_text}</p>
          {activeDecision.rationale && (
            <p className="text-sm text-ink-700">{activeDecision.rationale}</p>
          )}
        </Card>
      )}

      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink-950">Compare options</h2>
            <p className="mt-1 text-sm text-ink-700">
              Pick up to 3 approaches and the criteria that matter to you. Trade-offs stay
              qualitative — no artificial scores.
            </p>
          </div>
          {state?.is_demo_output && <Badge tone="warning">Demo AI</Badge>}
        </div>

        <div>
          <p className="text-sm font-medium text-ink-950">Options to compare ({pickedIds.length}/3)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {options.map((opt) => {
              const checked = pickedIds.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleOption(opt.id)}
                  aria-pressed={checked}
                  className={cn(
                    "cursor-pointer rounded-[10px] border px-3 py-1.5 text-sm transition-colors",
                    checked
                      ? "border-brand-600 bg-brand-100 text-brand-900 font-medium"
                      : "border-border bg-canvas text-ink-700 hover:bg-rose-50",
                  )}
                >
                  {opt.title}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-sm font-medium text-ink-950">Your criteria</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {criteria.map((c) => (
              <span
                key={c}
                className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-canvas px-2.5 py-1 text-xs font-medium text-ink-950"
              >
                {c}
                {criteria.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${c}`}
                    onClick={() => setCriteria((prev) => prev.filter((item) => item !== c))}
                    className="cursor-pointer text-ink-500 hover:text-ink-950"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </span>
            ))}
          </div>
          {criteria.length < 6 && (
            <div className="mt-2 flex max-w-sm gap-2">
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
                placeholder="Add criterion..."
                className="flex-1 rounded-[10px] border border-border bg-surface px-3 py-1.5 text-sm focus:border-brand-600 focus:outline-none"
              />
              <Button variant="secondary" size="sm" onClick={addCriterion}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add
              </Button>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[10px] border border-danger/30 bg-rose-50 px-3 py-2 text-sm text-danger"
          >
            {error}
          </div>
        )}

        <div className="flex flex-wrap justify-between gap-2">
          <Button
            loading={comparing}
            disabled={pickedIds.length === 0}
            onClick={() => void handleCompare()}
          >
            <Scale className="h-4 w-4" aria-hidden="true" />
            Compare selected options
          </Button>
          <Button variant="secondary" onClick={() => setConfirmOpen(true)}>
            Confirm my decision
          </Button>
        </div>
      </Card>

      {comparison && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {comparison.comparisons.map((item) => {
              const opt = optionById.get(item.option_id);
              return (
                <Card key={item.option_id} className="space-y-3 p-5">
                  <h3 className="text-base font-semibold text-ink-950">
                    {opt?.title ?? "Option"}
                  </h3>
                  {item.strengths.length > 0 && (
                    <div className="text-sm">
                      <p className="font-medium text-success">Strengths</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-700">
                        {item.strengths.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {item.weaknesses.length > 0 && (
                    <div className="text-sm">
                      <p className="font-medium text-warning">Weaknesses</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink-700">
                        {item.weaknesses.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {item.tradeoffs.length > 0 && (
                    <p className="rounded-[10px] border border-border bg-canvas px-3 py-2 text-xs text-ink-700">
                      {item.tradeoffs.join(" ")}
                    </p>
                  )}
                </Card>
              );
            })}
          </div>

          <Card className="space-y-3">
            <h3 className="text-base font-semibold text-ink-950">Qualitative scenarios</h3>
            <div className="grid gap-3 md:grid-cols-3 text-sm">
              <div className="rounded-[12px] border border-success/30 bg-canvas p-3.5">
                <p className="font-semibold text-success">Best case</p>
                <p className="mt-1 text-ink-700">{comparison.scenarios.best_case}</p>
              </div>
              <div className="rounded-[12px] border border-border bg-canvas p-3.5">
                <p className="font-semibold text-ink-950">Base case</p>
                <p className="mt-1 text-ink-700">{comparison.scenarios.base_case}</p>
              </div>
              <div className="rounded-[12px] border border-warning/35 bg-rose-50/60 p-3.5">
                <p className="font-semibold text-warning">Worst case</p>
                <p className="mt-1 text-ink-700">{comparison.scenarios.worst_case}</p>
              </div>
            </div>
          </Card>

          <Card className="space-y-2 bg-rose-50/70">
            <h3 className="text-sm font-semibold text-brand-900">
              Conditional framing (you decide)
            </h3>
            <p className="text-sm text-ink-950">{comparison.recommendation}</p>
            {comparison.uncertainties.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-ink-700">
                {comparison.uncertainties.map((u, i) => (
                  <li key={i}>{u}</li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <Dialog
        open={confirmOpen}
        onClose={() => !confirming && setConfirmOpen(false)}
        title="Is this the direction you want to pursue?"
        description="AI suggestions never become your decision automatically. Confirming records your choice in project history."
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
              className="mt-1.5 w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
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
              Your decision
            </label>
            <textarea
              id="decide-text"
              rows={2}
              value={decisionText}
              maxLength={2000}
              onChange={(e) => setDecisionText(e.target.value)}
              className="mt-1.5 w-full resize-y rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="decide-rationale" className="block text-sm font-medium text-ink-950">
              Why this choice (optional)
            </label>
            <textarea
              id="decide-rationale"
              rows={2}
              value={rationale}
              maxLength={2000}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="Note the key trade-off or priority behind your call..."
              className="mt-1.5 w-full resize-y rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={confirming}>
              Cancel
            </Button>
            <Button loading={confirming} onClick={() => void handleConfirm()}>
              Confirm decision
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
