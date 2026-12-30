import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Archive, ArchiveRestore, Plus, Search, Trash2 } from "lucide-react";

import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { EmptyState, ErrorState, LoadingSkeleton } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import { ApiClientError } from "../../lib/api/client";
import { deleteProject, listProjects, updateProject } from "../../lib/api/projects";
import { formatRelativeDate } from "../../lib/utils";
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

export function ProjectsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { pushToast } = useToast();

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [includeArchived, setIncludeArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] leading-tight tracking-tight text-ink-950 sm:text-[38px]">
            Projects
          </h1>
          <p className="mt-1.5 text-sm text-ink-500">
            Reopen an active thinking session or begin with a rough idea.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Start thinking
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-500"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            aria-label="Search projects"
            className="w-full rounded-[10px] border border-border bg-surface py-2 pr-3 pl-9 text-sm text-ink-950 placeholder:text-ink-500 focus:border-brand-600 focus:outline-none"
          />
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-700">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="h-4 w-4 rounded border-border accent-brand-600"
          />
          Show archived
        </label>
      </div>

      {loading && <LoadingSkeleton lines={3} />}

      {!loading && error && (
        <ErrorState title="Could not load projects" message={error} onRetry={() => void loadProjects()} />
      )}

      {!loading && !error && projects.length === 0 && (
        <EmptyState
          title="A rough idea is enough to begin."
          description={
            search.trim()
              ? "No projects match that search. Clear the filter or start a new thinking session."
              : "Create your first project to capture a problem, explore directions, challenge assumptions, and plan next steps."
          }
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New thinking session
            </Button>
          }
        />
      )}

      {!loading && !error && projects.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {projects.map((project) => (
            <Card key={project.id} className="dt-card-lift flex flex-col justify-between gap-4 p-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => navigate(`/projects/${project.id}`)}
                    className="cursor-pointer text-left text-base font-semibold text-ink-950 hover:text-brand-700"
                  >
                    {project.title}
                  </button>
                  <Badge
                    tone={
                      project.status === "archived"
                        ? "neutral"
                        : project.status === "completed"
                          ? "success"
                          : "brand"
                    }
                  >
                    {STATUS_LABELS[project.status]}
                  </Badge>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-ink-700">{project.original_prompt}</p>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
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
                        ? `Restore ${project.title}`
                        : `Archive ${project.title}`
                    }
                    title={project.status === "archived" ? "Restore" : "Archive"}
                  >
                    {project.status === "archived" ? (
                      <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Archive className="h-4 w-4" aria-hidden="true" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteTarget(project)}
                    aria-label={`Delete ${project.title}`}
                    title="Delete"
                    className="text-danger hover:bg-rose-50 hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/projects/${project.id}`)}
                  >
                    Open
                  </Button>
                </div>
              </div>
            </Card>
          ))}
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
          Project: <span className="font-semibold text-ink-950">{deleteTarget?.title}</span>
        </p>
        <div className="mt-5 flex justify-end gap-2">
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
