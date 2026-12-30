import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  FlaskConical,
  HelpCircle,
  MessageSquareWarning,
  RefreshCw,
  SearchX,
  ShieldAlert,
} from "lucide-react";

import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { AILoadingBanner, EmptyState, ErrorState, LoadingSkeleton } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import { ApiClientError } from "../../lib/api/client";
import {
  annotateAssumption,
  generateChallengeReview,
  getChallengeState,
} from "../../lib/api/workflow";
import { cn } from "../../lib/utils";
import type {
  AssumptionUserStatus,
  ChallengeResponse,
  ProjectDetail,
  SeverityLevel,
} from "../../types/api";

const STATUS_OPTIONS: Array<{
  value: AssumptionUserStatus;
  label: string;
  tone: "neutral" | "warning" | "success" | "danger";
}> = [
  { value: "needs_review", label: "Needs review", tone: "neutral" },
  { value: "needs_testing", label: "Needs testing", tone: "warning" },
  { value: "accepted", label: "Accepted", tone: "success" },
  { value: "rejected", label: "Rejected", tone: "danger" },
];

function severityTone(level: SeverityLevel): "danger" | "warning" | "neutral" {
  if (level === "high") return "danger";
  if (level === "medium") return "warning";
  return "neutral";
}

function statusMeta(status: AssumptionUserStatus) {
  return STATUS_OPTIONS.find((item) => item.value === status) ?? STATUS_OPTIONS[0];
}

export interface ChallengePanelProps {
  project: ProjectDetail;
  autoTriggerTick?: number;
  onNotifyAI?: (text: string, stage: "understand" | "explore" | "challenge" | "decide" | "execute", thinking?: boolean) => void;
  onChanged: () => void;
  onContinueToDecide: () => void;
}

export function ChallengePanel({
  project,
  autoTriggerTick = 0,
  onNotifyAI,
  onChanged,
  onContinueToDecide,
}: ChallengePanelProps) {
  const { pushToast } = useToast();
  const [state, setState] = useState<ChallengeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [updatingIdx, setUpdatingIdx] = useState<number | null>(null);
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

  const handleRun = useCallback(async () => {
    setError(null);
    setRunning(true);
    onNotifyAI?.("Pressure-testing your assumptions and surfacing counterarguments…", "challenge", true);
    try {
      const next = await generateChallengeReview(project.id, focusNote);
      setState(next);
      onChanged();
      onNotifyAI?.(
        `Sent ${next.review?.assumptions.length ?? 0} assumption cards and ${next.review?.counterarguments.length ?? 0} counterarguments into Challenge. Ask me if you want help testing any of them.`,
        "challenge",
      );
      pushToast("Critical review ready", "success");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not generate critical review.",
      );
    } finally {
      setRunning(false);
    }
  }, [project.id, focusNote, onChanged, onNotifyAI, pushToast]);

  const lastAutoTickRef = useRef(0);

  useEffect(() => {
    if (
      autoTriggerTick > lastAutoTickRef.current &&
      !loading &&
      !state?.review &&
      !running
    ) {
      lastAutoTickRef.current = autoTriggerTick;
      void handleRun();
    }
  }, [autoTriggerTick, loading, state?.review, running, handleRun]);

  async function handleAnnotate(index: number, status: AssumptionUserStatus) {
    setUpdatingIdx(index);
    try {
      const existingNote = state?.assumption_annotations[String(index)]?.note ?? "";
      const next = await annotateAssumption(project.id, { index, status, note: existingNote });
      setState(next);
      pushToast(`Marked as ${statusMeta(status).label}`, "info");
    } catch (err) {
      pushToast(
        err instanceof ApiClientError ? err.message : "Could not update assumption status.",
        "error",
      );
    } finally {
      setUpdatingIdx(null);
    }
  }

  const review = state?.review;

  const weakestAssumptions = review
    ? review.assumptions
        .map((a, idx) => ({
          ...a,
          idx,
          status: state?.assumption_annotations[String(idx)]?.status ?? "needs_review",
        }))
        .filter((a) => a.importance === "high" && a.status !== "accepted")
    : [];

  return (
    <div className="space-y-4">
      <Card className="space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[22px] leading-snug text-ink-950">
              Step 3 · Challenge &amp; pressure-test
            </h2>
            <p className="mt-1 text-[14.5px] text-ink-500">
              Check what has to be true for your plan to work. Start with high-importance
              assumptions, follow their validation steps, and update each status as you verify it.
            </p>
          </div>
          {state?.is_demo_output && <Badge tone="warning">Demo AI</Badge>}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            value={focusNote}
            maxLength={600}
            onChange={(e) => setFocusNote(e.target.value)}
            placeholder="Optional concern to scrutinize (e.g., user adoption, cost, deadline)..."
            aria-label="Challenge focus note"
            className="bs-input flex-1 text-[14.5px]"
          />
          <Button
            variant={review ? "secondary" : "primary"}
            loading={running}
            onClick={() => void handleRun()}
          >
            {review ? (
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
            {review ? "Run fresh review" : "Pressure-test idea"}
          </Button>
        </div>

        {running && (
          <AILoadingBanner message="Pressure-testing assumptions, risks, and counterarguments..." />
        )}

        {error && (
          <ErrorState
            title="Could not run critical review"
            message={error}
            onRetry={() => void (review ? handleRun() : load())}
          />
        )}
      </Card>

      {loading && (
        <div className="min-h-[320px]">
          <LoadingSkeleton lines={3} />
        </div>
      )}

      {!loading && !review && !running && (
        <EmptyState
          icon={<ShieldAlert className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
          title="Nothing has been challenged yet"
          description="Brainstorm will separate unverified assumptions, counterarguments, evidence gaps, and concrete validation tests before you decide."
          action={
            <Button size="lg" loading={running} onClick={() => void handleRun()}>
              <ShieldAlert className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Pressure-test idea
            </Button>
          }
        />
      )}

      {!loading && review && (
        <div className={cn("space-y-4 transition-opacity", running && "pointer-events-none opacity-60")}>
          {/* Weakest assumptions summary strip */}
          <div
            className={cn(
              "rounded-[14px] border p-4",
              weakestAssumptions.length > 0
                ? "border-[#ebbfc9] bg-[#fdf6f7]"
                : "border-[#c4dfd1] bg-[#f6fbf8]",
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <p
                  className={cn(
                    "inline-flex items-center gap-1.5 text-xs font-medium",
                    weakestAssumptions.length > 0 ? "text-danger" : "text-success",
                  )}
                >
                  <AlertTriangle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  {weakestAssumptions.length > 0
                    ? `${weakestAssumptions.length} weakest high-importance assumption${weakestAssumptions.length === 1 ? "" : "s"} unresolved`
                    : "All high-importance assumptions reviewed"}
                </p>
                <p className="text-[14px] font-medium text-ink-950">
                  {weakestAssumptions.length > 0
                    ? weakestAssumptions[0].statement
                    : "Inspect counterarguments and risks below before confirming your decision."}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {weakestAssumptions.length > 0 && (
                  <a
                    href="#assumptions-list"
                    className="dt-btn inline-flex min-h-[32px] items-center rounded-[8px] border border-[#e4b8c3] bg-surface px-3 text-xs font-medium text-brand-700 hover:bg-brand-100"
                  >
                    Validate now
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Distinct Section 1: Assumptions & Validation Tests */}
          <Card id="assumptions-list" className="space-y-3.5 scroll-mt-6">
            <div>
              <h3 className="text-[20px] leading-snug text-ink-950">Assumptions to test</h3>
              <p className="mt-0.5 text-sm text-ink-500">
                Click a status button below each card as you check it. High-importance unverified
                assumptions should be tested before writing code or spending money.
              </p>
            </div>

            <div className="space-y-3.5">
              {review.assumptions.map((assumption, idx) => {
                const currentStatus =
                  state?.assumption_annotations[String(idx)]?.status ?? "needs_review";
                const meta = statusMeta(currentStatus);
                const isHigh = assumption.importance === "high";

                return (
                  <div
                    key={idx}
                    style={{ animationDelay: `${idx * 90}ms` }}
                    className={cn(
                      "bs-ai-card-pop space-y-3 rounded-[12px] p-4 sm:p-5",
                      isHigh
                        ? "border border-[#ebbfc9] bg-[#fdf9fa]"
                        : "bg-subtle",
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={severityTone(assumption.importance)}>
                          {assumption.importance === "high"
                            ? "High importance"
                            : assumption.importance === "medium"
                              ? "Medium importance"
                              : "Low importance"}
                        </Badge>
                        <Badge tone="neutral">
                          {assumption.evidence_status === "user_provided"
                            ? "User-provided"
                            : "Unverified"}
                        </Badge>
                      </div>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>

                    <p className="text-[15.5px] font-medium leading-snug text-ink-950">
                      {assumption.statement}
                    </p>

                    {assumption.test && (
                      <div className="flex items-start gap-2.5 rounded-[10px] border border-[#e5cfd4] bg-surface px-3.5 py-2.5 text-[13.5px] text-ink-700">
                        <FlaskConical
                          className="mt-0.5 h-4 w-4 shrink-0 text-brand-700"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <p className="leading-relaxed">
                          <span className="font-medium text-brand-700">Validation step: </span>
                          {assumption.test}
                        </p>
                      </div>
                    )}

                    <div
                      className="flex flex-wrap items-center gap-1.5 pt-1"
                      role="group"
                      aria-label={`Status for assumption ${idx + 1}`}
                    >
                      <span className="mr-1 text-xs text-ink-500">Mark as:</span>
                      {STATUS_OPTIONS.map((opt) => {
                        const active = currentStatus === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={updatingIdx === idx}
                            onClick={() => void handleAnnotate(idx, opt.value)}
                            aria-pressed={active}
                            className={cn(
                              "dt-btn cursor-pointer rounded-[8px] border px-2.5 py-1 text-xs font-medium disabled:opacity-50",
                              active
                                ? "border-brand-700 bg-brand-100 text-brand-700"
                                : "border-border bg-surface text-ink-700 hover:border-line-strong hover:text-ink-950",
                            )}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Distinct Section 2: Counterarguments (deliberate dark editorial pushback) */}
          {review.counterarguments.length > 0 && (
            <section className="rounded-[16px] bg-[#1b1619] p-6 text-[#faf8f7]">
              <div className="flex items-center gap-2 text-xs font-medium text-[#e6a3b0]">
                <MessageSquareWarning className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Strongest pushback against this plan
              </div>
              <h3 className="mt-2 text-[22px] leading-snug text-[#faf8f7]">
                Counterarguments worth answering honestly
              </h3>
              <p className="mt-1 text-sm text-[#cfc5c9]">
                Brainstorm argues against your plan here so blind spots show up before you commit.
              </p>
              <ul className="mt-4 divide-y divide-[#332a2f]">
                {review.counterarguments.map((item, i) => (
                  <li key={i} className="flex items-start gap-3 py-3 text-[15px] leading-relaxed text-[#eae3e6]">
                    <span className="mt-1 font-mono text-xs text-[#e6a3b0]" aria-hidden="true">
                      0{i + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Distinct Section 3 & 4: Risks & Evidence Gaps */}
          <div className="grid gap-5 md:grid-cols-2">
            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-warning" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="text-[19px] leading-snug text-ink-950">Risks &amp; mitigations</h3>
              </div>
              <ul className="space-y-3">
                {review.risks.map((risk, idx) => (
                  <li key={idx} className="space-y-2 rounded-[12px] bg-subtle p-4 text-[14px]">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone={severityTone(risk.likelihood)}>
                        {risk.likelihood} likelihood
                      </Badge>
                      <Badge tone={severityTone(risk.impact)}>{risk.impact} impact</Badge>
                    </div>
                    <p className="font-medium text-ink-950">{risk.description}</p>
                    {risk.mitigation && (
                      <p className="border-t border-border pt-2 text-[13px] leading-relaxed text-ink-700">
                        <span className="font-medium text-ink-950">Mitigation: </span>
                        {risk.mitigation}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="space-y-4">
              <div className="flex items-center gap-2">
                <SearchX className="h-4 w-4 text-ink-700" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="text-[19px] leading-snug text-ink-950">Evidence gaps</h3>
              </div>
              <p className="text-sm text-ink-500">
                Facts that are currently missing from your context and shouldn&apos;t be assumed.
              </p>
              <ul className="divide-y divide-border text-[14.5px] text-ink-700">
                {review.evidence_gaps.map((gap, i) => (
                  <li key={i} className="py-3 leading-relaxed">
                    {gap}
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {/* Distinct Section 5: Disconfirming questions */}
          {review.questions_to_resolve.length > 0 && (
            <Card className="space-y-3 border-[#dfc0c7] bg-[#fbf6f7]">
              <div className="flex items-center gap-2 text-brand-700">
                <HelpCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="text-[19px] leading-snug text-brand-900">
                  Disconfirming questions
                </h3>
              </div>
              <p className="text-sm text-ink-700">
                If the answer to any of these turns out differently than expected, reconsider your
                direction before moving forward.
              </p>
              <ul className="space-y-2.5 text-[15px] text-ink-950">
                {review.questions_to_resolve.map((q, i) => (
                  <li key={i} className="flex items-start gap-2.5 rounded-[10px] bg-surface px-4 py-3">
                    <span className="font-mono text-xs font-medium text-brand-700 sm:pt-0.5">
                      ?
                    </span>
                    <span className="leading-snug">{q}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <div className="flex flex-col justify-between gap-3 rounded-[14px] bg-subtle p-4 sm:flex-row sm:items-center sm:px-5">
            <p className="text-[14px] text-ink-700">
              Done reviewing risks? Next, compare your options side by side and choose your path.
            </p>
            <Button size="lg" onClick={onContinueToDecide}>
              Continue to Decide
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
