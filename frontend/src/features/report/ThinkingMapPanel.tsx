import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Copy, Download, X } from "lucide-react";

import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ErrorState, LoadingSkeleton } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import { ApiClientError } from "../../lib/api/client";
import { getProjectReport } from "../../lib/api/workflow";
import type { ReportResponse } from "../../types/api";

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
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
  const [showMarkdown, setShowMarkdown] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setReport(await getProjectReport(projectId));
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
      pushToast("Markdown report copied", "success");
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
    pushToast("Report downloaded", "success");
  }

  if (loading) {
    return <LoadingSkeleton lines={3} />;
  }
  if (error || !report) {
    return <ErrorState message={error ?? "Report unavailable."} onRetry={() => void load()} />;
  }

  const tasks = report.execution.items.filter((i) => i.item_type === "task");
  const doneTasks = tasks.filter((t) => t.status === "done").length;
  const shortlisted = report.options.filter((o) => o.is_selected);
  const assumptionsCount = report.challenge.review?.assumptions.length ?? 0;
  const testedCount = Object.values(report.challenge.assumption_annotations).filter(
    (a) => a.status !== "needs_review",
  ).length;

  const nodes = [
    {
      label: "1. Understand",
      title: report.context_confirmed ? "Context confirmed" : "In progress",
      detail: report.objective || report.original_prompt,
      done: report.context_confirmed,
    },
    {
      label: "2. Explore",
      title: `${report.options.length} direction(s)`,
      detail:
        shortlisted.length > 0
          ? `Shortlisted: ${shortlisted.map((o) => o.title).join(", ")}`
          : "No option shortlisted yet",
      done: report.options.length > 0,
    },
    {
      label: "3. Challenge",
      title: report.challenge.has_review
        ? `${assumptionsCount} assumption(s)`
        : "Not reviewed yet",
      detail: report.challenge.has_review
        ? `${testedCount} annotated, ${report.challenge.review?.risks.length ?? 0} risk(s) mapped`
        : "Run critical review to inspect blind spots",
      done: report.challenge.has_review,
    },
    {
      label: "4. Decide",
      title: report.decision ? "Confirmed by you" : "Pending choice",
      detail: report.decision ? report.decision.decision_text : "No confirmed decision yet",
      done: Boolean(report.decision),
    },
    {
      label: "5. Execute",
      title: tasks.length > 0 ? `${doneTasks}/${tasks.length} tasks done` : "No plan yet",
      detail: report.execution.first_next_action || "Generate milestones after confirming",
      done: tasks.length > 0,
    },
  ];

  return (
    <Card className="space-y-5 border-brand-600/30">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink-950">Thinking Map &amp; Report</h2>
          <p className="mt-1 text-sm text-ink-700">
            Visual journey from initial prompt to confirmed action plan. Export anytime as plain
            Markdown.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => void handleCopy()}>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Markdown
          </Button>
          <Button size="sm" onClick={handleDownload}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download .md
          </Button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Thinking Map"
            className="cursor-pointer rounded-[8px] p-1.5 text-ink-500 hover:bg-rose-50 hover:text-ink-950"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Connected node journey */}
      <div className="grid gap-3 md:grid-cols-5">
        {nodes.map((node, idx) => (
          <div key={node.label} className="relative flex flex-col">
            <div
              className={`flex-1 rounded-[12px] border p-3.5 ${
                node.done
                  ? "border-[#dfc0c7] bg-[#fbf6f7]"
                  : "border-dashed border-border bg-canvas"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[11px] font-medium text-brand-700">
                  {node.label}
                </span>
                {node.done && (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                )}
              </div>
              <p className="mt-1.5 text-sm font-medium text-ink-950">{node.title}</p>
              <p className="mt-1 line-clamp-3 text-xs text-ink-500">{node.detail}</p>
            </div>
            {idx < nodes.length - 1 && (
              <ArrowRight
                className="hidden md:block absolute top-1/2 -right-2.5 z-10 h-4 w-4 -translate-y-1/2 rounded-full bg-surface text-brand-700"
                aria-hidden="true"
              />
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-border pt-4">
        <Badge tone="neutral">Plain Markdown export (no external dependencies)</Badge>
        <Button variant="ghost" size="sm" onClick={() => setShowMarkdown((v) => !v)}>
          {showMarkdown ? "Hide Markdown preview" : "Preview Markdown"}
        </Button>
      </div>

      {showMarkdown && (
        <pre className="max-h-80 overflow-auto rounded-[12px] border border-border bg-canvas p-4 font-mono text-xs leading-relaxed text-ink-700">
          {report.markdown}
        </pre>
      )}
    </Card>
  );
}
