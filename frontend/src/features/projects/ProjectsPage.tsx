import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Compass,
  Plus,
  Search,
  Trash2,
} from "lucide-react";

import { useActiveProject } from "../../app/providers/ActiveProjectProvider";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { EmptyState, ErrorState, LoadingSkeleton } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import { computeWorkflowProgress } from "../../lib/workflowProgress";
import { ApiClientError } from "../../lib/api/client";
import { deleteProject, listProjects, updateProject } from "../../lib/api/projects";
import { cn, formatRelativeDate } from "../../lib/utils";
import type { ProjectStatus, ProjectSummary } from "../../types/api";
import { CreateProjectDialog } from "./CreateProjectDialog";

const STATUS_LABELS: Record<ProjectStatus, string> = {
  understand: "Understand",
  explore: "Explore",
  challenge: "Challenge",
  decide: "Decide",
  execute: "Execute",
  completed: "Completed",
  archived: "Archived",
};

function isSampleProject(project: ProjectSummary): boolean {
  return project.title.trim().toLowerCase().startsWith("[sample]");
}

function cleanTitle(title: string): string {
  return title.replace(/^\[Sample\]\s*/i, "");
}

export function ProjectsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { pushToast } = useToast();
  const { setActiveProject } = useActiveProject();

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setActiveProject(null);
  }, [setActiveProject]);

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setCreateOpen(true);
    }
  }, [searchParams]);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listProjects({ includeArchived, search });
      setProjects(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load projects.");
    } finally {
      setLoading(false);
    }
  }, [includeArchived, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProjects();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [loadProjects]);

  function closeCreateDialog() {
    setCreateOpen(false);
    if (searchParams.get("new") === "1") {
      searchParams.delete("new");
      setSearchParams(searchParams, { replace: true });
    }
  }

  async function toggleArchive(project: ProjectSummary) {
    const nextStatus: ProjectStatus =
      project.status === "archived" ? "understand" : "archived";
    try {
      await updateProject(project.id, { status: nextStatus });
      pushToast(
        nextStatus === "archived" ? "Project archived" : "Project restored",
        "success",
      );
      await loadProjects();
    } catch (err) {
      pushToast(
        err instanceof ApiClientError ? err.message : "Could not update project.",
        "error",
      );
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) {
      return;
    }
    setDeleting(true);
    try {
      await deleteProject(deleteTarget.id);
      pushToast("Project deleted", "success");
      setDeleteTarget(null);
      await loadProjects();
    } catch (err) {
      pushToast(
        err instanceof ApiClientError ? err.message : "Could not delete project.",
        "error",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[32px] leading-tight tracking-tight text-ink-950 sm:text-[38px]">
            Projects
          </h1>
          <p className="mt-1.5 text-[15px] text-ink-500">
            Each project saves one idea across all five stages. Click Open to resume where you left
            off, or click Start thinking to begin a new session.
          </p>
        </div>
        <Button size="lg" onClick={() => setCreateOpen(true)} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          Start thinking
        </Button>
      </div>

      {/* Aligned search + filter toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-500"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project title or original idea..."
            aria-label="Search projects"
            className="bs-input py-2.5 pr-3.5 pl-10 text-[14.5px]"
          />
        </div>

        <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-[8px] border border-border bg-surface px-3.5 text-[14px] text-ink-700 hover:bg-subtle">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-brand-700"
          />
          Show archived
        </label>
      </div>

      {loading && <LoadingSkeleton lines={4} variant="grid" />}

      {!loading && error && (
        <ErrorState
          title="Could not load projects"
          message={error}
          onRetry={() => void loadProjects()}
        />
      )}

      {!loading && !error && projects.length === 0 && (
        <EmptyState
          icon={<Compass className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
          title="Start your first thinking session."
          description={
            search.trim()
              ? "No projects match that search. Clear the filter or start a new session."
              : "Click below to write down a rough idea. Brainstorm opens Stage 1 (Understand) and walks you step by step toward a concrete action plan."
          }
          action={
            <Button size="lg" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              New thinking session
            </Button>
          }
          secondaryAction={
            search.trim() ? (
              <Button variant="secondary" onClick={() => setSearch("")}>
                Clear search
              </Button>
            ) : undefined
          }
        />
      )}

      {!loading && !error && projects.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((project) => {
            const sample = isSampleProject(project);
            const progress = computeWorkflowProgress({
              status: project.status,
              contextConfirmed: project.context_confirmed,
              staleStages: project.stale_stages,
            });

            return (
              <Card
                key={project.id}
                className="dt-card-lift flex h-full flex-col justify-between gap-4 p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/projects/${project.id}`)}
                        className="cursor-pointer text-left text-[19px] leading-snug text-ink-950 hover:text-brand-700"
                        style={{ fontFamily: "var(--font-display)" }}
                      >
                        {cleanTitle(project.title)}
                      </button>
                      {sample && (
                        <p className="mt-1 text-xs font-medium text-ink-500">
                          Example project · click Open to tour all 5 finished stages
                        </p>
                      )}
                    </div>
                    <Badge
                      tone={
                        project.status === "archived"
                          ? "neutral"
                          : project.status === "completed"
                            ? "success"
                            : "neutral"
                      }
                    >
                      {STATUS_LABELS[project.status]}
                    </Badge>
                  </div>

                  <p className="line-clamp-2 text-[14.5px] leading-relaxed text-ink-700">
                    {project.objective || project.original_prompt}
                  </p>

                  {/* Compact 5-stage progress strip synced to computeWorkflowProgress */}
                  {project.status !== "archived" && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs text-ink-500">
                        <span className="tabular-nums">
                          {progress.completedCount} of 5 completed ·{" "}
                          <span className="font-medium text-ink-700">
                            {STATUS_LABELS[project.status]}
                          </span>
                        </span>
                        <span className="tabular-nums">{progress.progressPct}%</span>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5" aria-hidden="true">
                        {progress.stages.map((stage) => (
                          <span
                            key={stage.key}
                            className={cn(
                              "h-1.5 rounded-full transition-colors",
                              stage.state === "completed"
                                ? "bg-success"
                                : stage.state === "active"
                                  ? "bg-brand-700"
                                  : "bg-[#ebe4e2]",
                            )}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5">
                  <span className="text-xs text-ink-500">
                    Updated {formatRelativeDate(project.updated_at)}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void toggleArchive(project)}
                      aria-label={
                        project.status === "archived"
                          ? `Restore ${cleanTitle(project.title)}`
                          : `Archive ${cleanTitle(project.title)}`
                      }
                      title={project.status === "archived" ? "Restore" : "Archive"}
                      className="px-2"
                    >
                      {project.status === "archived" ? (
                        <ArchiveRestore className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <Archive className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(project)}
                      aria-label={`Delete ${cleanTitle(project.title)}`}
                      title="Delete"
                      className="px-2 text-danger hover:bg-[#fbecef] hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => navigate(`/projects/${project.id}`)}
                    >
                      Open
                      <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <CreateProjectDialog
        open={createOpen}
        onClose={closeCreateDialog}
        onCreated={(created) => {
          closeCreateDialog();
          pushToast("Project created", "success");
          navigate(`/projects/${created.id}`);
        }}
      />

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete project?"
        description="This permanently deletes the project along with its saved context, options, decisions, and tasks."
      >
        <p className="text-sm text-ink-700">
          Project:{" "}
          <span className="font-medium text-ink-950">
            {deleteTarget ? cleanTitle(deleteTarget.title) : ""}
          </span>
        </p>
        <div className="mt-6 flex justify-end gap-2.5">
          <Button
            variant="secondary"
            onClick={() => setDeleteTarget(null)}
            disabled={deleting}
          >
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={() => void confirmDelete()}>
            Delete project
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
