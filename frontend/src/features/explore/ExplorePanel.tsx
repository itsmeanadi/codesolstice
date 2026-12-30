import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  HelpCircle,
  KeyRound,
  Lightbulb,
  Pencil,
  RefreshCw,
  RotateCcw,
  Sparkles,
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
  generateExploreOptions,
  listOptions,
  updateOption,
} from "../../lib/api/workflow";
import { cn } from "../../lib/utils";
import type { OptionItem, ProjectDetail } from "../../types/api";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

export interface ExplorePanelProps {
  project: ProjectDetail;
  autoTriggerTick?: number;
  onNotifyAI?: (text: string, stage: "understand" | "explore" | "challenge" | "decide" | "execute", thinking?: boolean) => void;
  onOptionsChanged: () => void;
  onContinueToChallenge: () => void;
}

export function ExplorePanel({
  project,
  autoTriggerTick = 0,
  onNotifyAI,
  onOptionsChanged,
  onContinueToChallenge,
}: ExplorePanelProps) {
  const { pushToast } = useToast();

  const [options, setOptions] = useState<OptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [focusNote, setFocusNote] = useState("");
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isDemoOutput, setIsDemoOutput] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState<OptionItem | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editRationale, setEditRationale] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await listOptions(project.id);
      setOptions(items);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load options.");
    } finally {
      setLoading(false);
    }
  }, [project.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleGenerate = useCallback(async () => {
    setError(null);
    setGenerating(true);
    onNotifyAI?.("Generating distinct approaches from your context…", "explore", true);
    try {
      const res = await generateExploreOptions(project.id, focusNote);
      setOptions(res.options);
      setInfoMessage(res.message || null);
      setIsDemoOutput(res.is_demo_output);
      onOptionsChanged();
      onNotifyAI?.(
        res.needs_more_context
          ? "I need a bit more context before generating solid approaches."
          : `Sent ${res.options.length} exploration cards to the workspace. Shortlist what fits, then continue to Challenge.`,
        "explore",
      );
      pushToast(
        res.needs_more_context ? "More context recommended" : "Directions generated",
        res.needs_more_context ? "info" : "success",
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not generate approaches right now. Your saved options remain intact.",
      );
    } finally {
      setGenerating(false);
    }
  }, [project.id, focusNote, onOptionsChanged, onNotifyAI, pushToast]);

  const lastAutoTickRef = useRef(0);

  // Auto-generate once when arriving right after confirming context on an empty Explore stage
  useEffect(() => {
    if (
      autoTriggerTick > lastAutoTickRef.current &&
      !loading &&
      options.length === 0 &&
      !generating
    ) {
      lastAutoTickRef.current = autoTriggerTick;
      void handleGenerate();
    }
  }, [autoTriggerTick, loading, options.length, generating, handleGenerate]);

  async function handleToggleFlag(opt: OptionItem, flag: "select" | "reject") {
    try {
      const updated = await updateOption(
        project.id,
        opt.id,
        flag === "select"
          ? { is_selected: !opt.is_selected }
          : { is_rejected: !opt.is_rejected },
      );
      setOptions((prev) => prev.map((item) => (item.id === opt.id ? updated : item)));
      pushToast(
        flag === "select"
          ? updated.is_selected
            ? "Added to shortlist"
            : "Removed from shortlist"
          : updated.is_rejected
            ? "Option set aside"
            : "Option restored",
        "info",
      );
      onOptionsChanged();
    } catch (err) {
      pushToast(
        err instanceof ApiClientError ? err.message : "Could not update option.",
        "error",
      );
    }
  }

  function openEdit(opt: OptionItem) {
    setEditing(opt);
    setEditTitle(opt.title);
    setEditDescription(opt.description);
    setEditRationale(opt.rationale);
  }

  async function saveEdit() {
    if (!editing || !editTitle.trim() || !editDescription.trim()) {
      return;
    }
    setSavingEdit(true);
    try {
      const updated = await updateOption(project.id, editing.id, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        rationale: editRationale.trim(),
      });
      setOptions((prev) => prev.map((item) => (item.id === editing.id ? updated : item)));
      setEditing(null);
      pushToast("Approach updated", "success");
      onOptionsChanged();
    } catch (err) {
      pushToast(
        err instanceof ApiClientError ? err.message : "Could not save edits.",
        "error",
      );
    } finally {
      setSavingEdit(false);
    }
  }

  const selectedCount = options.filter((o) => o.is_selected && !o.is_rejected).length;
  const hasOptions = options.length > 0;

  return (
    <div className="space-y-4">
      <Card className="space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[22px] leading-snug text-ink-950">Step 2 · Explore directions</h2>
            <p className="mt-1 text-[14.5px] text-ink-500">
              Review 3 to 4 different ways to reach your goal. Shortlist your favorites, edit
              wording, or set aside weak fits. Shortlisted and edited cards stay saved when you
              regenerate.
            </p>
          </div>
          {isDemoOutput && <Badge tone="warning">Demo AI</Badge>}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            value={focusNote}
            maxLength={800}
            onChange={(e) => setFocusNote(e.target.value)}
            placeholder="Optional steer (e.g., zero budget, 2 weeks)..."
            aria-label="Exploration focus note"
            className="bs-input flex-1 text-[14.5px]"
          />
          <Button
            variant={hasOptions ? "secondary" : "primary"}
            loading={generating}
            onClick={() => void handleGenerate()}
          >
            {hasOptions ? (
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
            {hasOptions ? "Regenerate options" : "Generate approaches"}
          </Button>
        </div>

        {infoMessage && (
          <p className="rounded-[10px] bg-subtle px-3.5 py-2.5 text-xs text-ink-700">
            {infoMessage}
          </p>
        )}

        {generating && (
          <AILoadingBanner message="Generating distinct approaches based on your context..." />
        )}

        {error && (
          <ErrorState
            title="Could not generate options"
            message={error}
            onRetry={() => void (hasOptions ? handleGenerate() : load())}
          />
        )}
      </Card>

      {loading && (
        <div className="min-h-[320px]">
          <LoadingSkeleton lines={3} />
        </div>
      )}

      {!loading && !hasOptions && !generating && (
        <EmptyState
          icon={<Lightbulb className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
          title="No approaches explored yet"
          description="Generate 3–4 distinct directions anchored to your context, then shortlist, edit, or set aside options."
          action={
            <Button size="lg" loading={generating} onClick={() => void handleGenerate()}>
              <Sparkles className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Generate approaches
            </Button>
          }
        />
      )}

      {!loading && hasOptions && (
        <div className={cn("space-y-4 transition-opacity", generating && "pointer-events-none opacity-60")}>
          {options.map((opt, idx) => (
            <Card
              key={opt.id}
              className={cn(
                "bs-ai-card-pop space-y-4 transition-opacity",
                opt.is_selected && !opt.is_rejected && "border-brand-700 bg-[#fdf9fa]",
                opt.is_rejected && "border-dashed bg-subtle/60 opacity-70",
              )}
              style={{
                animationDelay: `${idx * 90}ms`,
                ...(opt.is_selected && !opt.is_rejected
                  ? { boxShadow: "0 6px 20px rgba(127, 24, 48, 0.06)" }
                  : {}),
              }}
            >
              {/* Option identity + intuitive actions */}
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="flex min-w-0 flex-1 gap-3.5">
                  <span
                    className={cn(
                      "mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] font-mono text-xs font-medium",
                      opt.is_selected && !opt.is_rejected
                        ? "bg-brand-700 text-[#faf8f7]"
                        : "bg-subtle text-ink-700",
                    )}
                    aria-hidden="true"
                  >
                    {LETTERS[idx] ?? idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[20px] leading-snug text-ink-950">{opt.title}</h3>
                      {opt.is_selected && !opt.is_rejected && (
                        <Badge tone="brand">Shortlisted</Badge>
                      )}
                      {opt.is_rejected && <Badge tone="neutral">Set aside</Badge>}
                      {opt.is_user_edited && <Badge tone="neutral">Edited</Badge>}
                    </div>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-ink-700">
                      {opt.description}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <Button
                    variant={opt.is_selected && !opt.is_rejected ? "primary" : "secondary"}
                    size="sm"
                    disabled={opt.is_rejected}
                    onClick={() => void handleToggleFlag(opt, "select")}
                  >
                    <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    {opt.is_selected ? "Shortlisted" : "Shortlist"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEdit(opt)}
                    aria-label={`Edit ${opt.title}`}
                  >
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleToggleFlag(opt, "reject")}
                    aria-label={opt.is_rejected ? `Restore ${opt.title}` : `Set aside ${opt.title}`}
                    className="text-ink-500 hover:text-ink-950"
                  >
                    {opt.is_rejected ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        Restore
                      </>
                    ) : (
                      <>
                        <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        Set aside
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Rationale callout */}
              {opt.rationale && (
                <div className="flex items-start gap-2.5 rounded-[12px] bg-subtle px-4 py-3 text-[14px]">
                  <Lightbulb
                    className="mt-0.5 h-4 w-4 shrink-0 text-brand-700"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <p className="leading-relaxed text-ink-700">
                    <span className="font-medium text-ink-950">Why this could work: </span>
                    {opt.rationale}
                  </p>
                </div>
              )}

              {/* Benefits, trade-offs, prerequisites, open questions */}
              <div className="grid gap-4 border-t border-border pt-4 text-[14px] sm:grid-cols-2">
                {opt.benefits.length > 0 && (
                  <div className="space-y-2">
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                      <ThumbsUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Benefits
                    </p>
                    <ul className="space-y-1.5 text-ink-700">
                      {opt.benefits.map((b, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-success" aria-hidden="true" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {opt.tradeoffs.length > 0 && (
                  <div className="space-y-2 rounded-[10px] bg-[#fbf6ef] p-3">
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-warning">
                      <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Key trade-offs
                    </p>
                    <ul className="space-y-1.5 text-ink-700">
                      {opt.tradeoffs.map((t, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-warning" aria-hidden="true" />
                          <span>{t}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {opt.prerequisites.length > 0 && (
                  <div className="space-y-2">
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-700">
                      <KeyRound className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Prerequisites
                    </p>
                    <ul className="space-y-1.5 text-ink-700">
                      {opt.prerequisites.map((p, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#b4a5aa]" aria-hidden="true" />
                          <span>{p}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {opt.open_questions.length > 0 && (
                  <div className="space-y-2">
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-700">
                      <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Open questions
                    </p>
                    <ul className="space-y-1.5 text-ink-700">
                      {opt.open_questions.map((q, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#b4a5aa]" aria-hidden="true" />
                          <span>{q}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Card>
          ))}

          {/* Clear transition bar to Challenge */}
          <div className="flex flex-col justify-between gap-3 rounded-[14px] bg-subtle p-4 sm:flex-row sm:items-center sm:px-5">
            <p className="text-[14px] text-ink-700">
              {selectedCount > 0
                ? `${selectedCount} direction${selectedCount === 1 ? "" : "s"} shortlisted. Next, click Continue to Challenge to test the assumptions behind your picks.`
                : "Shortlist the options you like best, or click Continue to Challenge to pressure-test all active options."}
            </p>
            <Button size="lg" onClick={onContinueToChallenge}>
              Continue to Challenge
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={Boolean(editing)}
        onClose={() => !savingEdit && setEditing(null)}
        size="lg"
        title="Edit approach"
        description="Your edited wording is preserved whenever you regenerate other options."
      >
        <div className="space-y-4">
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="edit-opt-title" className="text-sm font-medium text-ink-950">
                Title
              </label>
              <span className="tabular-nums text-xs text-ink-500">{editTitle.length}/200</span>
            </div>
            <input
              id="edit-opt-title"
              type="text"
              value={editTitle}
              maxLength={200}
              onChange={(e) => setEditTitle(e.target.value)}
              className="bs-input mt-1.5"
            />
          </div>
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="edit-opt-desc" className="text-sm font-medium text-ink-950">
                Approach description
              </label>
              <span className="tabular-nums text-xs text-ink-500">{editDescription.length}/2000</span>
            </div>
            <textarea
              id="edit-opt-desc"
              rows={4}
              value={editDescription}
              maxLength={2000}
              onChange={(e) => setEditDescription(e.target.value)}
              className="bs-input mt-1.5 resize-y"
            />
          </div>
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="edit-opt-rationale" className="text-sm font-medium text-ink-950">
                Why this could work
              </label>
              <span className="tabular-nums text-xs text-ink-500">{editRationale.length}/1500</span>
            </div>
            <textarea
              id="edit-opt-rationale"
              rows={3}
              value={editRationale}
              maxLength={1500}
              onChange={(e) => setEditRationale(e.target.value)}
              className="bs-input mt-1.5 resize-y"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-border pt-4">
            <Button variant="secondary" onClick={() => setEditing(null)} disabled={savingEdit}>
              Cancel
            </Button>
            <Button
              loading={savingEdit}
              disabled={!editTitle.trim() || !editDescription.trim()}
              onClick={() => void saveEdit()}
            >
              Save changes
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
