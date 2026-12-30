import { useCallback, useEffect, useState } from "react";
import { Flag, Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react";

import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState, LoadingSkeleton } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import { ApiClientError } from "../../lib/api/client";
import {
  createExecutionItem,
  deleteExecutionItem,
  generateExecutionPlan,
  getExecutionState,
  updateExecutionItem,
} from "../../lib/api/workflow";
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

export interface ExecutePanelProps {
  project: ProjectDetail;
  onChanged: () => void;
  onOpenReport: () => void;
}

export function ExecutePanel({ project, onChanged, onOpenReport }: ExecutePanelProps) {
  const { pushToast } = useToast();
  const [state, setState] = useState<ExecuteStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addingForMilestone, setAddingForMilestone] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState("");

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

  async function handleGenerate() {
    setError(null);
    setGenerating(true);
    try {
      const next = await generateExecutionPlan(project.id);
      setState(next);
      onChanged();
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
  }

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
    } catch (err) {
      pushToast(
        err instanceof ApiClientError ? err.message : "Could not update task.",
        "error",
      );
    }
  }

  async function handleAddTask(milestoneId: string) {
    const title = newTaskTitle.trim();
    if (!title) return;
    try {
      const created = await createExecutionItem(project.id, {
        parent_id: milestoneId,
        item_type: "task",
        title,
      });
      setState((prev) => (prev ? { ...prev, items: [...prev.items, created] } : prev));
      setNewTaskTitle("");
      setAddingForMilestone(null);
      onChanged();
    } catch (err) {
      pushToast(err instanceof ApiClientError ? err.message : "Could not add task.", "error");
    }
  }

  async function handleDelete(itemId: string) {
    try {
      await deleteExecutionItem(project.id, itemId);
      setState((prev) =>
        prev ? { ...prev, items: prev.items.filter((row) => row.id !== itemId) } : prev,
      );
      onChanged();
    } catch (err) {
      pushToast(err instanceof ApiClientError ? err.message : "Could not delete item.", "error");
    }
  }

  const items = state?.items ?? [];
  const milestones = items.filter((i) => i.item_type === "milestone");
  const tasks = items.filter((i) => i.item_type === "task");
  const questions = items.filter((i) => i.item_type === "open_question");
  const doneTasks = tasks.filter((t) => t.status === "done").length;

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink-950">Execution plan</h2>
            <p className="mt-1 text-sm text-ink-700">
              Turn your confirmed decision into concrete milestones, tasks, and open questions. No
              dates are invented for you.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {state?.is_demo_output && <Badge tone="warning">Demo AI</Badge>}
            {tasks.length > 0 && (
              <Badge tone="brand">
                {doneTasks}/{tasks.length} done
              </Badge>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button loading={generating} onClick={() => void handleGenerate()}>
            {milestones.length > 0 ? (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {milestones.length > 0 ? "Regenerate plan" : "Generate execution plan"}
          </Button>
          <Button variant="secondary" onClick={onOpenReport}>
            View Thinking Map &amp; Report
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

      {!loading && milestones.length === 0 && (
        <EmptyState
          title="No plan generated yet"
          description="Confirm your decision in Decide, then generate practical milestones and tasks here."
          action={
            <Button loading={generating} onClick={() => void handleGenerate()}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Generate execution plan
            </Button>
          }
        />
      )}

      {!loading && state?.first_next_action && (
        <Card className="border-brand-600/40 bg-rose-50 p-5">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-900">
            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
            First next action
          </p>
          <p className="mt-1 text-sm font-medium text-ink-950">{state.first_next_action}</p>
        </Card>
      )}

      {!loading &&
        milestones.map((ms, idx) => {
          const msTasks = tasks.filter((t) => t.parent_id === ms.id);
          return (
            <Card key={ms.id} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-brand-700">Milestone {idx + 1}</p>
                  <h3 className="text-base font-semibold text-ink-950">{ms.title}</h3>
                  {ms.outcome && <p className="mt-1 text-xs text-ink-700">Outcome: {ms.outcome}</p>}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setAddingForMilestone(addingForMilestone === ms.id ? null : ms.id);
                    setNewTaskTitle("");
                  }}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add task
                </Button>
              </div>

              <ul className="space-y-2">
                {msTasks.map((task) => (
                  <li
                    key={task.id}
                    className="rounded-[10px] border border-border bg-canvas px-3.5 py-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-medium ${
                            task.status === "done" ? "text-ink-500 line-through" : "text-ink-950"
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="mt-0.5 text-xs text-ink-700">{task.description}</p>
                        )}
                        {task.depends_on.length > 0 && (
                          <p className="mt-1 text-[11px] text-ink-500">
                            Depends on: {task.depends_on.join(", ")}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={`Status for ${task.title}`}
                          value={task.status}
                          onChange={(e) =>
                            void handleStatusChange(task, e.target.value as ExecutionItemStatus)
                          }
                          className="rounded-[8px] border border-border bg-surface px-2 py-1 text-xs text-ink-950 focus:border-brand-600 focus:outline-none"
                        >
                          {(Object.keys(STATUS_LABEL) as ExecutionItemStatus[]).map((key) => (
                            <option key={key} value={key}>
                              {STATUS_LABEL[key]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleDelete(task.id)}
                          aria-label={`Delete ${task.title}`}
                          className="cursor-pointer rounded p-1 text-ink-500 hover:bg-rose-50 hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {addingForMilestone === ms.id && (
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="New task title..."
                    className="flex-1 rounded-[10px] border border-border bg-surface px-3 py-1.5 text-sm focus:border-brand-600 focus:outline-none"
                  />
                  <Button size="sm" onClick={() => void handleAddTask(ms.id)}>
                    Save
                  </Button>
                </div>
              )}
            </Card>
          );
        })}

      {!loading && questions.length > 0 && (
        <Card className="space-y-2.5">
          <h3 className="text-base font-semibold text-ink-950">Unresolved questions</h3>
          <ul className="list-disc space-y-1.5 pl-4 text-sm text-ink-700">
            {questions.map((q) => (
              <li key={q.id}>{q.title}</li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
