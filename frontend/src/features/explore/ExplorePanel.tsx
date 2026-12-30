import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Check, Pencil, RefreshCw, Sparkles, X } from "lucide-react";

import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { EmptyState, LoadingSkeleton } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import { ApiClientError } from "../../lib/api/client";
import {
  generateExploreOptions,
  listOptions,
  updateOption,
} from "../../lib/api/workflow";
import { cn } from "../../lib/utils";
import type { OptionItem, ProjectDetail } from "../../types/api";

export interface ExplorePanelProps {
  project: ProjectDetail;
  onOptionsChanged: () => void;
  onContinueToChallenge: () => void;
}

export function ExplorePanel({
  project,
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

  async function handleGenerate() {
    setError(null);
    setGenerating(true);
    try {
      const res = await generateExploreOptions(project.id, focusNote);
      setOptions(res.options);
      setInfoMessage(res.message || null);
      setIsDemoOutput(res.is_demo_output);
      onOptionsChanged();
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
  }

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
      pushToast("Option updated", "success");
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

  const selectedCount = options.filter((o) => o.is_selected).length;

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink-950">Explore directions</h2>
            <p className="mt-1 text-sm text-ink-700">
              Review materially different paths before committing. Selected or edited options are
              preserved when you regenerate.
            </p>
          </div>
          {isDemoOutput && <Badge tone="warning">Demo AI</Badge>}
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <input
            type="text"
            value={focusNote}
            maxLength={800}
            onChange={(e) => setFocusNote(e.target.value)}
            placeholder="Optional focus (e.g., low-cost ideas under 2 weeks)..."
            aria-label="Exploration focus note"
            className="min-w-[220px] flex-1 rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 placeholder:text-ink-500 focus:border-brand-600 focus:outline-none"
          />
          <Button loading={generating} onClick={() => void handleGenerate()}>
            {options.length > 0 ? (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {options.length > 0 ? "Generate fresh options" : "Generate approaches"}
          </Button>
        </div>

        {infoMessage && (
          <p className="mt-3 rounded-[10px] border border-border bg-rose-50 px-3 py-2 text-xs text-ink-700">
            {infoMessage}
          </p>
        )}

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

      {!loading && options.length === 0 && (
        <EmptyState
          title="No approaches explored yet"
          description="Generate 3–4 distinct directions based on your context, then select, edit, or set aside options."
          action={
            <Button loading={generating} onClick={() => void handleGenerate()}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Generate approaches
            </Button>
          }
        />
      )}

      {!loading && options.length > 0 && (
        <div className="space-y-4">
          {options.map((opt) => (
            <Card
              key={opt.id}
              className={cn(
                "space-y-4 transition-colors",
                opt.is_selected && "border-brand-600 bg-rose-50/40",
                opt.is_rejected && "opacity-65",
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-ink-950">{opt.title}</h3>
                    {opt.is_selected && <Badge tone="brand">Shortlisted</Badge>}
                    {opt.is_rejected && <Badge tone="neutral">Set aside</Badge>}
                    {opt.is_user_edited && <Badge tone="neutral">Edited</Badge>}
                  </div>
                  <p className="mt-1.5 text-sm text-ink-700">{opt.description}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  <Button
                    variant={opt.is_selected ? "primary" : "secondary"}
                    size="sm"
                    onClick={() => void handleToggleFlag(opt, "select")}
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    {opt.is_selected ? "Selected" : "Shortlist"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEdit(opt)}
                    aria-label={`Edit ${opt.title}`}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleToggleFlag(opt, "reject")}
                    aria-label={opt.is_rejected ? `Restore ${opt.title}` : `Set aside ${opt.title}`}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              {opt.rationale && (
                <div className="rounded-[10px] border border-border bg-canvas px-3.5 py-2.5 text-sm">
                  <span className="font-medium text-ink-950">Why this could work: </span>
                  <span className="text-ink-700">{opt.rationale}</span>
                </div>
              )}

              <div className="grid gap-4 text-sm sm:grid-cols-2">
                {opt.benefits.length > 0 && (
                  <div>
                    <p className="font-medium text-success">Benefits</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-ink-700">
                      {opt.benefits.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {opt.tradeoffs.length > 0 && (
                  <div>
                    <p className="font-medium text-warning">Trade-offs</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-ink-700">
                      {opt.tradeoffs.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {opt.prerequisites.length > 0 && (
                  <div>
                    <p className="font-medium text-ink-950">Prerequisites</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-ink-700">
                      {opt.prerequisites.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {opt.open_questions.length > 0 && (
                  <div>
                    <p className="font-medium text-ink-950">Open questions</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-ink-700">
                      {opt.open_questions.map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Card>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-ink-500">
              {selectedCount > 0
                ? `${selectedCount} option(s) shortlisted for Challenge.`
                : "Shortlist one or more approaches, or continue to pressure-test all active options."}
            </p>
            <Button onClick={onContinueToChallenge}>
              Continue to Challenge
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={Boolean(editing)}
        onClose={() => !savingEdit && setEditing(null)}
        title="Edit approach"
        description="Edited options are preserved when you regenerate directions."
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="edit-opt-title" className="block text-sm font-medium text-ink-950">
              Title
            </label>
            <input
              id="edit-opt-title"
              type="text"
              value={editTitle}
              maxLength={200}
              onChange={(e) => setEditTitle(e.target.value)}
              className="mt-1.5 w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="edit-opt-desc" className="block text-sm font-medium text-ink-950">
              Approach
            </label>
            <textarea
              id="edit-opt-desc"
              rows={3}
              value={editDescription}
              maxLength={2000}
              onChange={(e) => setEditDescription(e.target.value)}
              className="mt-1.5 w-full resize-y rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="edit-opt-rationale" className="block text-sm font-medium text-ink-950">
              Why this could work
            </label>
            <textarea
              id="edit-opt-rationale"
              rows={2}
              value={editRationale}
              maxLength={1500}
              onChange={(e) => setEditRationale(e.target.value)}
              className="mt-1.5 w-full resize-y rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(null)} disabled={savingEdit}>
              Cancel
            </Button>
            <Button loading={savingEdit} onClick={() => void saveEdit()}>
              Save changes
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
