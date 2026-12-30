import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Sparkles,
  User,
  X,
} from "lucide-react";

import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState, ErrorState, LoadingSkeleton } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import { ApiClientError } from "../../lib/api/client";
import { getProjectReport } from "../../lib/api/workflow";
import { cn } from "../../lib/utils";
import type { ReportResponse } from "../../types/api";

type MapStageKey = "understand" | "explore" | "challenge" | "decide" | "execute";

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/^sample-/, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "brainstorm-report"
  );
}

export interface ThinkingMapPanelProps {
  projectId: string;
  onClose: () => void;
}

export function ThinkingMapPanel({ projectId, onClose }: ThinkingMapPanelProps) {
  const { pushToast } = useToast();
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedStage, setExpandedStage] = useState<MapStageKey>("decide");
  const [showMarkdown, setShowMarkdown] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getProjectReport(projectId);
      setReport(data);
      if (data.decision) {
        setExpandedStage("decide");
      } else if (data.execution.items.length > 0) {
        setExpandedStage("execute");
      } else if (data.challenge.has_review) {
        setExpandedStage("challenge");
      } else if (data.options.length > 0) {
        setExpandedStage("explore");
      } else {
        setExpandedStage("understand");
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load Thinking Map.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCopy() {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(report.markdown);
      pushToast("Markdown report copied to clipboard", "success");
    } catch {
      pushToast("Clipboard blocked — use Download .md instead", "error");
    }
  }

  function handleDownload() {
    if (!report) return;
    const blob = new Blob([report.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slugify(report.title)}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast("Markdown report downloaded", "success");
  }

  if (loading) {
    return <LoadingSkeleton lines={2} />;
  }
  if (error || !report) {
    return <ErrorState message={error ?? "Report unavailable."} onRetry={() => void load()} />;
  }

  const tasks = report.execution.items.filter((i) => i.item_type === "task");
  const milestones = report.execution.items.filter((i) => i.item_type === "milestone");
  const doneTasks = tasks.filter((t) => t.status === "done").length;
  const shortlisted = report.options.filter((o) => o.is_selected && !o.is_rejected);
  const assumptions = report.challenge.review?.assumptions ?? [];
  const reviewedCount = Object.values(report.challenge.assumption_annotations).filter(
    (a) => a.status !== "needs_review",
  ).length;
  const hasAnyContent =
    report.context_confirmed ||
    report.options.length > 0 ||
    report.challenge.has_review ||
    Boolean(report.decision) ||
    report.execution.items.length > 0;

  const nodes: Array<{
    key: MapStageKey;
    step: string;
    label: string;
    title: string;
    summary: string;
    done: boolean;
    owner: "user" | "ai" | "both";
  }> = [
    {
      key: "understand",
      step: "01",
      label: "Understand",
      title: report.context_confirmed ? "Context confirmed" : "Draft context",
      summary: report.objective || report.original_prompt,
      done: report.context_confirmed,
      owner: "both",
    },
    {
      key: "explore",
      step: "02",
      label: "Explore",
      title:
        report.options.length > 0
          ? `${report.options.length} direction${report.options.length === 1 ? "" : "s"}`
          : "No options yet",
      summary:
        shortlisted.length > 0
          ? `${shortlisted.length} shortlisted: ${shortlisted.map((o) => o.title).join(" · ")}`
          : "Generate approaches to compare paths",
      done: report.options.length > 0,
      owner: "ai",
    },
    {
      key: "challenge",
      step: "03",
      label: "Challenge",
      title: report.challenge.has_review
        ? `${assumptions.length} assumption${assumptions.length === 1 ? "" : "s"}`
        : "Not challenged",
      summary: report.challenge.has_review
        ? `${reviewedCount} reviewed · ${report.challenge.review?.risks.length ?? 0} risks mapped`
        : "Pressure-test risks and blind spots",
      done: report.challenge.has_review,
      owner: "both",
    },
    {
      key: "decide",
      step: "04",
      label: "Decide",
      title: report.decision ? "Confirmed by you" : "Pending choice",
      summary: report.decision
        ? report.decision.decision_text
        : "Compare options and record your final call",
      done: Boolean(report.decision),
      owner: "user",
    },
    {
      key: "execute",
      step: "05",
      label: "Execute",
      title:
        tasks.length > 0
          ? `${doneTasks}/${tasks.length} tasks done`
          : "No plan yet",
      summary:
        report.execution.first_next_action ||
        "Generate milestones after confirming your choice",
      done: milestones.length > 0,
      owner: "both",
    },
  ];

  const completedCount = nodes.filter((n) => n.done).length;
  const activeNode = nodes.find((n) => n.key === expandedStage) ?? nodes[0];

  return (
    <Card className="w-full space-y-6 border-[#dfc0c7] p-6 sm:p-7">
      {/* Header + prominent export controls */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[24px] leading-tight text-ink-950">Thinking Map &amp; Report</h2>
            <Badge tone={completedCount === 5 ? "success" : "brand"}>
              {completedCount}/5 stages completed
            </Badge>
          </div>
          <p className="mt-1 text-[14.5px] text-ink-500">
            Overview of everything saved across all 5 stages. Click any stage card below to
            inspect user decisions vs AI analysis, or export the full journey as Markdown.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" onClick={() => void handleCopy()}>
            <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Copy Markdown
          </Button>
          <Button onClick={handleDownload}>
            <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Download .md
          </Button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Thinking Map"
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[8px] text-ink-500 hover:bg-subtle hover:text-ink-950"
          >
            <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Journey Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-ink-500">
        <span className="inline-flex items-center gap-1.5">
          <User className="h-3.5 w-3.5 text-brand-700" strokeWidth={1.75} aria-hidden="true" />
          User decision / confirmed input
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-ink-700" strokeWidth={1.75} aria-hidden="true" />
          AI-generated analysis
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-success" strokeWidth={2} aria-hidden="true" />
          Completed stage
        </span>
      </div>

      {/* Spacious connected 5-stage horizontal map */}
      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[820px] grid-cols-5 gap-4">
          {nodes.map((node, idx) => {
            const isSelected = node.key === expandedStage;
            return (
              <div key={node.key} className="relative flex flex-col">
                <button
                  type="button"
                  onClick={() => setExpandedStage(node.key)}
                  aria-expanded={isSelected}
                  className={cn(
                    "dt-btn flex h-full w-full cursor-pointer flex-col justify-between rounded-[14px] border p-4 text-left",
                    isSelected
                      ? "border-brand-700 bg-[#fdf7f8]"
                      : node.done
                        ? "border-[#cfe2d8] bg-[#f7fbf9] hover:border-[#9ecbb5]"
                        : "border-dashed border-[#d4c6ca] bg-canvas hover:border-line-strong hover:bg-surface",
                  )}
                  style={
                    isSelected
                      ? { boxShadow: "0 6px 20px rgba(127, 24, 48, 0.08)" }
                      : undefined
                  }
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-brand-700">
                        {node.step} · {node.label}
                      </span>
                      {node.done ? (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-success"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      ) : (
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#b9aab0]"
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <p className="mt-2.5 text-[15.5px] font-medium leading-snug text-ink-950">
                      {node.title}
                    </p>
                    <p className="mt-1.5 line-clamp-3 text-[13px] leading-relaxed text-ink-500">
                      {node.summary}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-2.5 text-[11.5px] font-medium">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1",
                        node.owner === "user"
                          ? "text-brand-700"
                          : "text-ink-500",
                      )}
                    >
                      {node.owner === "user" ? (
                        <>
                          <User className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          Your decision
                        </>
                      ) : node.owner === "ai" ? (
                        <>
                          <Sparkles className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                          AI options
                        </>
                      ) : (
                        "You + AI"
                      )}
                    </span>
                    {isSelected ? (
                      <ChevronDown className="h-3.5 w-3.5 text-brand-700" strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-ink-500" strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </div>
                </button>

                {idx < nodes.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 -right-4 z-10 hidden w-4 -translate-y-1/2 items-center justify-center lg:flex"
                  >
                    <ChevronRight
                      className={cn(
                        "h-4 w-4 rounded-full bg-surface",
                        node.done ? "text-success" : "text-[#c2b5ba]",
                      )}
                      strokeWidth={2.25}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Expanded Stage Detail Inspector */}
      {!hasAnyContent ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
          title="Your thinking journey is just starting"
          description="As you answer discovery questions, explore options, test assumptions, and confirm a decision, every step populates automatically here."
        />
      ) : (
        <div className="bs-stage-enter rounded-[14px] bg-subtle p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <p className="font-mono text-xs text-brand-700">
                Stage {activeNode.step} · {activeNode.label}
              </p>
              <h3 className="mt-0.5 text-[20px] leading-snug text-ink-950">
                {activeNode.title}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={activeNode.owner === "user" ? "brand" : "neutral"}>
                {activeNode.owner === "user"
                  ? "User decision"
                  : activeNode.owner === "ai"
                    ? "AI-generated"
                    : "User + AI"}
              </Badge>
              <Badge tone={activeNode.done ? "success" : "neutral"}>
                {activeNode.done ? "Completed" : "Incomplete"}
              </Badge>
            </div>
          </div>

          <div className="mt-4 space-y-4 text-[14.5px]">
            {expandedStage === "understand" && (
              <>
                <div>
                  <p className="text-xs font-medium text-ink-500">Original prompt (User)</p>
                  <p className="mt-1 leading-relaxed text-ink-950">{report.original_prompt}</p>
                </div>
                {report.objective && (
                  <div>
                    <p className="text-xs font-medium text-ink-500">Confirmed objective</p>
                    <p className="mt-1 font-medium text-ink-950">{report.objective}</p>
                  </div>
                )}
                {report.context_summary.constraints &&
                  report.context_summary.constraints.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-ink-500">Constraints</p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-5 text-ink-700">
                        {report.context_summary.constraints.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
              </>
            )}

            {expandedStage === "explore" && (
              <>
                {report.options.length === 0 ? (
                  <p className="text-ink-500">No directions generated yet in Explore.</p>
                ) : (
                  <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {report.options.map((opt) => (
                      <div key={opt.id} className="rounded-[12px] bg-surface p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-medium text-ink-950">{opt.title}</p>
                          {opt.is_selected && <Badge tone="brand">Shortlisted</Badge>}
                          {opt.is_rejected && <Badge tone="neutral">Set aside</Badge>}
                        </div>
                        <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-700">
                          {opt.rationale || opt.description}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {expandedStage === "challenge" && (
              <>
                {!report.challenge.has_review ? (
                  <p className="text-ink-500">
                    Run Challenge to map assumptions, risks, and counterarguments here.
                  </p>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-ink-500">Assumptions tested</p>
                      <ul className="space-y-2">
                        {assumptions.map((a, i) => {
                          const st =
                            report.challenge.assumption_annotations[String(i)]?.status ??
                            "needs_review";
                          return (
                            <li key={i} className="rounded-[10px] bg-surface p-3 text-[13.5px]">
                              <p className="font-medium text-ink-950">{a.statement}</p>
                              <p className="mt-1 text-xs text-ink-500">
                                Status: {st.replace("_", " ")} · {a.importance} importance
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-ink-500">Counterarguments</p>
                      <ul className="space-y-2">
                        {(report.challenge.review?.counterarguments ?? []).map((c, i) => (
                          <li key={i} className="rounded-[10px] bg-[#1b1619] p-3 text-[13.5px] text-[#eae3e6]">
                            {c}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </>
            )}

            {expandedStage === "decide" && (
              <>
                {!report.decision ? (
                  <p className="text-ink-500">
                    No decision confirmed yet. Review trade-offs in Decide and confirm your choice.
                  </p>
                ) : (
                  <div className="rounded-[12px] bg-surface p-5 space-y-2.5">
                    <Badge tone="success">Confirmed by user</Badge>
                    <p
                      className="text-[20px] leading-snug text-ink-950"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {report.decision.decision_text}
                    </p>
                    {report.decision.rationale && (
                      <p className="text-[14px] leading-relaxed text-ink-700">
                        {report.decision.rationale}
                      </p>
                    )}
                  </div>
                )}
              </>
            )}

            {expandedStage === "execute" && (
              <>
                {milestones.length === 0 ? (
                  <p className="text-ink-500">No execution plan generated yet.</p>
                ) : (
                  <div className="space-y-3">
                    {report.execution.first_next_action && (
                      <div className="rounded-[12px] bg-surface p-4">
                        <p className="text-xs font-medium text-brand-700">First next action</p>
                        <p className="mt-1 font-medium text-ink-950">
                          {report.execution.first_next_action}
                        </p>
                      </div>
                    )}
                    <div className="grid gap-3 md:grid-cols-2">
                      {milestones.map((ms, idx) => {
                        const msTasks = tasks.filter((t) => t.parent_id === ms.id);
                        return (
                          <div key={ms.id} className="rounded-[12px] bg-surface p-4">
                            <p className="font-mono text-xs text-brand-700">
                              Milestone {idx + 1}
                            </p>
                            <p className="mt-1 font-medium text-ink-950">{ms.title}</p>
                            <p className="mt-1 text-xs text-ink-500">
                              {msTasks.filter((t) => t.status === "done").length}/{msTasks.length}{" "}
                              tasks complete
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Markdown Report Preview toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <span className="inline-flex items-center gap-1.5 text-xs text-ink-500">
          <FileText className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          Plain Markdown export for Notion, GitHub, or any notes app
        </span>
        <Button variant="ghost" size="sm" onClick={() => setShowMarkdown((v) => !v)}>
          {showMarkdown ? "Hide Markdown preview" : "Preview Markdown report"}
        </Button>
      </div>

      {showMarkdown && (
        <pre className="max-h-[420px] overflow-auto rounded-[12px] border border-border bg-subtle p-5 font-mono text-[12.5px] leading-relaxed text-ink-950">
          {report.markdown}
        </pre>
      )}
    </Card>
  );
}
