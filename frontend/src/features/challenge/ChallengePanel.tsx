import { useCallback, useEffect, useState } from "react";
import { ArrowRight, RefreshCw, ShieldAlert } from "lucide-react";

import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState, LoadingSkeleton } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import { ApiClientError } from "../../lib/api/client";
import {
  annotateAssumption,
  generateChallengeReview,
  getChallengeState,
} from "../../lib/api/workflow";
import type {
  AssumptionUserStatus,
  ChallengeResponse,
  ProjectDetail,
  SeverityLevel,
} from "../../types/api";

const STATUS_OPTIONS: Array<{ value: AssumptionUserStatus; label: string }> = [
  { value: "needs_review", label: "Review" },
  { value: "needs_testing", label: "Needs test" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
];

function severityTone(level: SeverityLevel): "danger" | "warning" | "neutral" {
  if (level === "high") return "danger";
  if (level === "medium") return "warning";
  return "neutral";
}

export interface ChallengePanelProps {
  project: ProjectDetail;
  onChanged: () => void;
  onContinueToDecide: () => void;
}

export function ChallengePanel({
  project,
  onChanged,
  onContinueToDecide,
}: ChallengePanelProps) {
  const { pushToast } = useToast();
  const [state, setState] = useState<ChallengeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [focusNote, setFocusNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setState(await getChallengeState(project.id));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load critical review.");
    } finally {
      setLoading(false);
    }
  }, [project.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleRun() {
    setError(null);
    setRunning(true);
    try {
      const next = await generateChallengeReview(project.id, focusNote);
      setState(next);
      onChanged();
      pushToast("Critical review ready", "success");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not generate critical review.",
      );
    } finally {
      setRunning(false);
    }
  }

  async function handleAnnotate(index: number, status: AssumptionUserStatus) {
    try {
      const existingNote = state?.assumption_annotations[String(index)]?.note ?? "";
      const next = await annotateAssumption(project.id, { index, status, note: existingNote });
      setState(next);
    } catch (err) {
      pushToast(
        err instanceof ApiClientError ? err.message : "Could not update assumption status.",
        "error",
      );
    }
  }

  const review = state?.review;

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink-950">Challenge &amp; pressure-test</h2>
            <p className="mt-1 text-sm text-ink-700">
              Let&apos;s inspect what could break before committing. Assumptions are separated from
              verified facts.
            </p>
          </div>
          {state?.is_demo_output && <Badge tone="warning">Demo AI</Badge>}
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <input
            type="text"
            value={focusNote}
            maxLength={600}
            onChange={(e) => setFocusNote(e.target.value)}
            placeholder="Optional concern to scrutinize (e.g., user adoption, time)..."
            aria-label="Challenge focus note"
            className="min-w-[220px] flex-1 rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 placeholder:text-ink-500 focus:border-brand-600 focus:outline-none"
          />
          <Button loading={running} onClick={() => void handleRun()}>
            {review ? (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            )}
            {review ? "Run fresh review" : "Pressure-test idea"}
          </Button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-[10px] border border-danger/30 bg-rose-50 px-3 py-2 text-sm text-danger"
          >
            {error}
          </div>
        )}
      </Card>

      {loading && <LoadingSkeleton lines={3} />}

      {!loading && !review && (
        <EmptyState
          title="No critical review yet"
          description="Surface key assumptions, evidence gaps, risks, and counterarguments before choosing a path."
          action={
            <Button loading={running} onClick={() => void handleRun()}>
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              Pressure-test idea
            </Button>
          }
        />
      )}

      {!loading && review && (
        <div className="space-y-4">
          <Card className="space-y-4">
            <h3 className="text-base font-semibold text-ink-950">Key assumptions</h3>
            <div className="space-y-3">
              {review.assumptions.map((assumption, idx) => {
                const currentStatus =
                  state?.assumption_annotations[String(idx)]?.status ?? "needs_review";
                return (
                  <div
                    key={idx}
                    className="rounded-[12px] border border-border bg-canvas p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={severityTone(assumption.importance)}>
                        {assumption.importance} importance
                      </Badge>
                      <Badge tone="neutral">
                        {assumption.evidence_status === "user_provided"
                          ? "User-provided"
                          : "Unverified"}
                      </Badge>
                    </div>
                    <p className="text-sm font-medium text-ink-950">{assumption.statement}</p>
                    {assumption.test && (
                      <p className="text-xs text-ink-700">
                        <span className="font-semibold text-ink-950">How to test: </span>
                        {assumption.test}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-1" role="group" aria-label="Assumption status">
                      {STATUS_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => void handleAnnotate(idx, opt.value)}
                          aria-pressed={currentStatus === opt.value}
                          className={`cursor-pointer rounded-[8px] border px-2.5 py-1 text-xs font-medium transition-colors ${
                            currentStatus === opt.value
                              ? "border-brand-600 bg-brand-100 text-brand-900"
                              : "border-border bg-surface text-ink-700 hover:bg-rose-50"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="space-y-2.5">
              <h3 className="text-base font-semibold text-ink-950">Risks &amp; mitigations</h3>
              <ul className="space-y-3 text-sm">
                {review.risks.map((risk, idx) => (
                  <li key={idx} className="rounded-[10px] border border-border bg-canvas p-3">
                    <div className="flex flex-wrap gap-1.5 mb-1.5">
                      <Badge tone={severityTone(risk.likelihood)}>{risk.likelihood} likelihood</Badge>
                      <Badge tone={severityTone(risk.impact)}>{risk.impact} impact</Badge>
                    </div>
                    <p className="font-medium text-ink-950">{risk.description}</p>
                    {risk.mitigation && (
                      <p className="mt-1 text-xs text-ink-700">Mitigation: {risk.mitigation}</p>
                    )}
                  </li>
                ))}
              </ul>
            </Card>

            <div className="space-y-4">
              <Card className="space-y-2">
                <h3 className="text-base font-semibold text-ink-950">Counterarguments</h3>
                <ul className="list-disc space-y-1.5 pl-4 text-sm text-ink-700">
                  {review.counterarguments.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </Card>

              <Card className="space-y-2">
                <h3 className="text-base font-semibold text-ink-950">Evidence gaps</h3>
                <ul className="list-disc space-y-1.5 pl-4 text-sm text-ink-700">
                  {review.evidence_gaps.map((gap, i) => (
                    <li key={i}>{gap}</li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>

          {review.questions_to_resolve.length > 0 && (
            <Card className="space-y-2 bg-rose-50/70">
              <h3 className="text-base font-semibold text-brand-900">Disconfirming questions</h3>
              <ul className="list-disc space-y-1.5 pl-4 text-sm text-ink-950">
                {review.questions_to_resolve.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </Card>
          )}

          <div className="flex justify-end">
            <Button onClick={onContinueToDecide}>
              Continue to Decide
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
