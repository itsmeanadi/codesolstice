import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Flag,
  HelpCircle,
  Link2,
  Map as MapIcon,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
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
  createExecutionItem,
  deleteExecutionItem,
  generateExecutionPlan,
  getExecutionState,
  updateExecutionItem,
} from "../../lib/api/workflow";
import { cn } from "../../lib/utils";
import type {
  ExecuteStateResponse,
  ExecutionItemRecord,
  ExecutionItemStatus,
  ProjectDetail,
} from "../../types/api";

const STATUS_LABEL: Record<ExecutionItemStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
  blocked: "Blocked",
};

function statusDotClass(status: ExecutionItemStatus): string {
  if (status === "done") return "bg-success text-[#faf8f7]";
  if (status === "in_progress") return "bg-brand-700";
  if (status === "blocked") return "bg-danger";
  return "border border-[#b9aab0] bg-surface";
}

export interface ExecutePanelProps {
  project: ProjectDetail;
  autoTriggerTick?: number;
  onNotifyAI?: (text: string, stage: "understand" | "explore" | "challenge" | "decide" | "execute", thinking?: boolean) => void;
  onChanged: () => void;
  onOpenReport: () => void;
}

export function ExecutePanel({
  project,
  autoTriggerTick = 0,
  onNotifyAI,
  onChanged,
  onOpenReport,
}: ExecutePanelProps) {
  const { pushToast } = useToast();
  const [state, setState] = useState<ExecuteStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [addingForMilestone, setAddingForMilestone] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [savingTask, setSavingTask] = useState(false);

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<ExecutionItemRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setState(await getExecutionState(project.id));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load execution plan.");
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
    onNotifyAI?.("Turning your confirmed decision into milestones and tasks…", "execute", true);
    try {
      const next = await generateExecutionPlan(project.id);
      setState(next);
      onChanged();
      onNotifyAI?.(
        "Execution plan pushed into the workspace. Start with the First Next Action banner.",
        "execute",
      );
      pushToast("Execution plan generated", "success");
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not generate plan. Confirm a decision first.",
      );
    } finally {
      setGenerating(false);
    }
  }, [project.id, onChanged, onNotifyAI, pushToast]);

  const lastAutoTickRef = useRef(0);

  useEffect(() => {
    if (
      autoTriggerTick > lastAutoTickRef.current &&
      !loading &&
      (state?.items ?? []).length === 0 &&
      !generating
    ) {
      lastAutoTickRef.current = autoTriggerTick;
      void handleGenerate();
    }
  }, [autoTriggerTick, loading, state?.items, generating, handleGenerate]);

  async function handleStatusChange(item: ExecutionItemRecord, status: ExecutionItemStatus) {
    try {
      const updated = await updateExecutionItem(project.id, item.id, { status });
      setState((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((row) => (row.id === updated.id ? updated : row)),
            }
          : prev,
      );
      pushToast(`Marked "${item.title}" as ${STATUS_LABEL[status]}`, "info");
    } catch (err) {
      pushToast(
        err instanceof ApiClientError ? err.message : "Could not update task.",
        "error",
      );
    }
  }

  async function saveTaskTitle(item: ExecutionItemRecord) {
    const trimmed = editDraft.trim();
    if (!trimmed || trimmed === item.title) {
      setEditingTaskId(null);
      return;
    }
    try {
      const updated = await updateExecutionItem(project.id, item.id, { title: trimmed });
      setState((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((row) => (row.id === updated.id ? updated : row)),
            }
          : prev,
      );
      setEditingTaskId(null);
      pushToast("Task title updated", "success");
    } catch (err) {
      pushToast(
        err instanceof ApiClientError ? err.message : "Could not rename task.",
        "error",
      );
    }
  }

  async function handleAddTask(milestoneId: string) {
    const title = newTaskTitle.trim();
    if (!title) return;
    setSavingTask(true);
    try {
      const created = await createExecutionItem(project.id, {
        parent_id: milestoneId,
        item_type: "task",
        title,
      });
      setState((prev) => (prev ? { ...prev, items: [...prev.items, created] } : prev));
      setNewTaskTitle("");
      setAddingForMilestone(null);
      pushToast("Task added", "success");
      onChanged();
    } catch (err) {
      pushToast(err instanceof ApiClientError ? err.message : "Could not add task.", "error");
    } finally {
      setSavingTask(false);
    }
  }

  async function confirmDeleteTask() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteExecutionItem(project.id, deleteTarget.id);
      setState((prev) =>
        prev ? { ...prev, items: prev.items.filter((row) => row.id !== deleteTarget.id) } : prev,
      );
      setDeleteTarget(null);
      pushToast("Task removed", "success");
      onChanged();
    } catch (err) {
      pushToast(err instanceof ApiClientError ? err.message : "Could not delete item.", "error");
    } finally {
      setDeleting(false);
    }
  }

  const items = state?.items ?? [];
  const milestones = items.filter((i) => i.item_type === "milestone");
  const tasks = items.filter((i) => i.item_type === "task");
  const questions = items.filter((i) => i.item_type === "open_question");
  const doneTasks = tasks.filter((t) => t.status === "done").length;
  const pct = tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : 0;

  return (
    <div className="space-y-4">
      <Card className="space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[22px] leading-snug text-ink-950">Step 5 · Execution plan</h2>
            <p className="mt-1 text-[14.5px] text-ink-500">
              Follow the milestones and tasks built from your confirmed decision. Click any circle
              to mark done, double-click a title to rename it, or add your own tasks.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {state?.is_demo_output && <Badge tone="warning">Demo AI</Badge>}
            {tasks.length > 0 && (
              <Badge tone={doneTasks === tasks.length ? "success" : "neutral"}>
                {doneTasks}/{tasks.length} tasks done
              </Badge>
            )}
          </div>
        </div>

        {tasks.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-ink-500">
              <span>Plan progress</span>
              <span className="tabular-nums font-medium text-ink-700">{pct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#eae2e4]">
              <div
                className="h-full rounded-full bg-success transition-[width] duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant={milestones.length > 0 ? "secondary" : "primary"}
            loading={generating}
            onClick={() => void handleGenerate()}
          >
            {milestones.length > 0 ? (
              <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
            {milestones.length > 0 ? "Regenerate plan" : "Generate execution plan"}
          </Button>
          <Button variant="secondary" onClick={onOpenReport}>
            <MapIcon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Thinking Map &amp; Export
          </Button>
        </div>

        {generating && (
          <AILoadingBanner message="Drafting milestones, tasks, and dependencies..." />
        )}

        {error && (
          <ErrorState
            title="Could not generate execution plan"
            message={error}
            onRetry={() => void (milestones.length > 0 ? handleGenerate() : load())}
          />
        )}
      </Card>

      {loading && (
        <div className="min-h-[300px]">
          <LoadingSkeleton lines={3} />
        </div>
      )}

      {!loading && milestones.length === 0 && !generating && (
        <EmptyState
          icon={<Flag className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
          title="No execution plan yet"
          description="Confirm your direction in Stage 4 (Decide) first, then click below to generate milestones, tasks, and open questions."
          action={
            <Button size="lg" loading={generating} onClick={() => void handleGenerate()}>
              <Sparkles className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Generate execution plan
            </Button>
          }
        />
      )}

      {/* Prominent First Next Action banner */}
      {!loading && state?.first_next_action && (
        <div className="flex flex-col gap-3 rounded-[14px] border border-[#dfc0c7] bg-[#fbf6f7] p-4 sm:flex-row sm:items-start sm:p-5">
          <span
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-700 text-[#faf8f7]"
            aria-hidden="true"
          >
            <Flag className="h-4 w-4" strokeWidth={2} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-brand-700">First next action: start here</p>
            <p
              className="mt-1 text-[18px] leading-snug text-ink-950 sm:text-[19px]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {state.first_next_action}
            </p>
          </div>
        </div>
      )}

      {/* Grouped Milestones & Tasks */}
      {!loading &&
        milestones.map((ms, idx) => {
          const msTasks = tasks.filter((t) => t.parent_id === ms.id);
          const msDone = msTasks.filter((t) => t.status === "done").length;

          return (
            <Card
              key={ms.id}
              className="bs-ai-card-pop space-y-4"
              style={{ animationDelay: `${idx * 90}ms` }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-medium text-brand-700">
                      Milestone {idx + 1}
                    </span>
                    {msTasks.length > 0 && (
                      <Badge tone={msDone === msTasks.length ? "success" : "neutral"}>
                        {msDone}/{msTasks.length} done
                      </Badge>
                    )}
                  </div>
                  <h3 className="mt-1 text-[20px] leading-snug text-ink-950">{ms.title}</h3>
                  {ms.outcome && (
                    <p className="mt-1 text-[13.5px] text-ink-500">
                      Target outcome: <span className="text-ink-700">{ms.outcome}</span>
                    </p>
                  )}
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setAddingForMilestone(addingForMilestone === ms.id ? null : ms.id);
                    setNewTaskTitle("");
                  }}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  Add task
                </Button>
              </div>

              {msTasks.length === 0 && addingForMilestone !== ms.id ? (
                <p className="text-sm text-ink-500">
                  No tasks under this milestone yet. Add your first concrete step.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {msTasks.map((task) => {
                    const isEditing = editingTaskId === task.id;
                    const isDone = task.status === "done";
                    return (
                      <li
                        key={task.id}
                        className={cn(
                          "rounded-[12px] px-4 py-3 transition-colors",
                          isDone ? "bg-subtle/60" : "bg-subtle",
                        )}
                      >
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                          <div className="flex min-w-0 flex-1 items-start gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                void handleStatusChange(
                                  task,
                                  isDone ? "todo" : "done",
                                )
                              }
                              aria-label={isDone ? `Mark "${task.title}" to do` : `Mark "${task.title}" done`}
                              className={cn(
                                "mt-0.5 inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors",
                                statusDotClass(task.status),
                              )}
                            >
                              {isDone && (
                                <Check className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
                              )}
                            </button>

                            <div className="min-w-0 flex-1">
                              {isEditing ? (
                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    value={editDraft}
                                    autoFocus
                                    onChange={(e) => setEditDraft(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        void saveTaskTitle(task);
                                      }
                                      if (e.key === "Escape") {
                                        setEditingTaskId(null);
                                      }
                                    }}
                                    className="bs-input py-1.5 text-sm"
                                  />
                                  <Button size="sm" onClick={() => void saveTaskTitle(task)}>
                                    Save
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setEditingTaskId(null)}
                                    aria-label="Cancel rename"
                                  >
                                    <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                                  </Button>
                                </div>
                              ) : (
                                <p
                                  onDoubleClick={() => {
                                    setEditingTaskId(task.id);
                                    setEditDraft(task.title);
                                  }}
                                  className={cn(
                                    "text-[14.5px] font-medium leading-snug",
                                    isDone ? "text-ink-500 line-through" : "text-ink-950",
                                  )}
                                >
                                  {task.title}
                                </p>
                              )}
                              {task.description && (
                                <p className="mt-1 text-[13px] leading-relaxed text-ink-500">
                                  {task.description}
                                </p>
                              )}
                              {task.depends_on.length > 0 && (
                                <p className="mt-1.5 inline-flex flex-wrap items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-[11.5px] text-ink-700">
                                  <Link2 className="h-3 w-3 shrink-0 text-ink-500" strokeWidth={1.75} aria-hidden="true" />
                                  After: {task.depends_on.join(", ")}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5 pl-8 sm:pl-0">
                            <select
                              aria-label={`Status for ${task.title}`}
                              value={task.status}
                              onChange={(e) =>
                                void handleStatusChange(
                                  task,
                                  e.target.value as ExecutionItemStatus,
                                )
                              }
                              className="rounded-[8px] border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-950 focus:border-brand-700 focus:outline-none"
                            >
                              {(Object.keys(STATUS_LABEL) as ExecutionItemStatus[]).map((key) => (
                                <option key={key} value={key}>
                                  {STATUS_LABEL[key]}
                                </option>
                              ))}
                            </select>
                            {!isEditing && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTaskId(task.id);
                                  setEditDraft(task.title);
                                }}
                                aria-label={`Edit ${task.title}`}
                                className="cursor-pointer rounded-[8px] p-1.5 text-ink-500 hover:bg-surface hover:text-ink-950"
                              >
                                <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(task)}
                              aria-label={`Delete ${task.title}`}
                              className="cursor-pointer rounded-[8px] p-1.5 text-ink-500 hover:bg-[#fbecef] hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {addingForMilestone === ms.id && (
                <div className="flex flex-col gap-2 rounded-[12px] border border-dashed border-[#c9bcc0] bg-canvas p-3 sm:flex-row">
                  <input
                    type="text"
                    autoFocus
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        void handleAddTask(ms.id);
                      }
                      if (e.key === "Escape") {
                        setAddingForMilestone(null);
                      }
                    }}
                    placeholder="Write a concrete task title..."
                    aria-label="New task title"
                    className="bs-input flex-1 py-2 text-sm"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      loading={savingTask}
                      disabled={!newTaskTitle.trim()}
                      onClick={() => void handleAddTask(ms.id)}
                    >
                      Add task
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setAddingForMilestone(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          );
        })}

      {/* Unresolved questions clearly separated from actionable tasks */}
      {!loading && questions.length > 0 && (
        <Card className="space-y-3 border-dashed border-[#d4c6ca] bg-subtle/60">
          <div className="flex items-center gap-2 text-ink-950">
            <HelpCircle className="h-4 w-4 text-ink-500" strokeWidth={1.75} aria-hidden="true" />
            <h3 className="text-[19px] leading-snug">Unresolved questions</h3>
          </div>
          <p className="text-sm text-ink-500">
            Track open questions separately so they don&apos;t clutter your immediate task list.
          </p>
          <ul className="space-y-2 text-[14.5px] text-ink-700">
            {questions.map((q) => (
              <li key={q.id} className="rounded-[10px] bg-surface px-4 py-2.5">
                {q.title}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Remove task?"
        description="This removes the task from your execution plan."
      >
        <p className="text-sm text-ink-700">
          Task: <span className="font-medium text-ink-950">{deleteTarget?.title}</span>
        </p>
        <div className="mt-6 flex justify-end gap-2.5">
          <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={() => void confirmDeleteTask()}>
            Remove task
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
