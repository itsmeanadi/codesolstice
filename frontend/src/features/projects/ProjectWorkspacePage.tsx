import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Map as MapIcon,
  Trash2,
} from "lucide-react";

import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { SaveIndicator, type SaveState } from "../../components/ui/SaveIndicator";
import { ErrorState, LoadingSkeleton } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import { StageStepper, type StageKey } from "../../components/workflow/StageStepper";
import { ChallengePanel } from "../challenge/ChallengePanel";
import { DecidePanel } from "../decide/DecidePanel";
import { ExecutePanel } from "../execute/ExecutePanel";
import { ExplorePanel } from "../explore/ExplorePanel";
import { ThinkingMapPanel } from "../report/ThinkingMapPanel";
import { UnderstandPanel } from "../understand/UnderstandPanel";
import { ApiClientError } from "../../lib/api/client";
import { deleteProject, getProject, updateProject } from "../../lib/api/projects";
import type { ProjectDetail, ProjectStatus } from "../../types/api";

function statusToStage(status: ProjectStatus): StageKey {
  if (
    status === "understand" ||
    status === "explore" ||
    status === "challenge" ||
    status === "decide" ||
    status === "execute"
  ) {
    return status;
  }
  return status === "completed" ? "execute" : "understand";
}

export function ProjectWorkspacePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [activeStage, setActiveStage] = useState<StageKey>("understand");
  const [showMap, setShowMap] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadProject = useCallback(async (preserveStage = false) => {
    if (!projectId) {
      return;
    }
    if (!preserveStage) {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await getProject(projectId);
      setProject(data);
      setTitleDraft(data.title);
      if (!preserveStage) {
        setActiveStage(statusToStage(data.status));
      }
      setSaveState("idle");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load project.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadProject(false);
  }, [loadProject]);

  async function saveTitle(nextTitle: string) {
    if (!project) {
      return;
    }
    const trimmed = nextTitle.trim();
    if (!trimmed) {
      setSaveState("error");
      return;
    }
    if (trimmed === project.title) {
      return;
    }
    setSaveState("saving");
    try {
      const updated = await updateProject(project.id, { title: trimmed });
      setProject(updated);
      setTitleDraft(updated.title);
      setSaveState("saved");
    } catch (err) {
      setSaveState("error");
      pushToast(
        err instanceof ApiClientError ? err.message : "Could not save title.",
        "error",
      );
    }
  }

  async function toggleArchive() {
    if (!project) {
      return;
    }
    const nextStatus: ProjectStatus =
      project.status === "archived" ? "understand" : "archived";
    try {
      const updated = await updateProject(project.id, { status: nextStatus });
      setProject(updated);
      pushToast(
        nextStatus === "archived" ? "Project archived" : "Project restored",
        "success",
      );
    } catch (err) {
      pushToast(
        err instanceof ApiClientError ? err.message : "Could not update project status.",
        "error",
      );
    }
  }

  async function handleDelete() {
    if (!project) {
      return;
    }
    setDeleting(true);
    try {
      await deleteProject(project.id);
      pushToast("Project deleted", "success");
      navigate("/projects", { replace: true });
    } catch (err) {
      pushToast(
        err instanceof ApiClientError ? err.message : "Could not delete project.",
        "error",
      );
      setDeleting(false);
    }
  }

  if (loading) {
    return <LoadingSkeleton lines={4} />;
  }

  if (error || !project) {
    return (
      <div className="space-y-4">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to projects
        </Link>
        <ErrorState
          title="Project unavailable"
          message={error ?? "This project could not be found."}
          onRetry={() => void loadProject(false)}
        />
      </div>
    );
  }

  const isActiveStageStale = project.stale_stages.includes(activeStage);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Projects
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <SaveIndicator state={saveState} />
          <Button
            variant={showMap ? "primary" : "secondary"}
            size="sm"
            onClick={() => setShowMap((v) => !v)}
          >
            <MapIcon className="h-4 w-4" aria-hidden="true" />
            Thinking Map
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void toggleArchive()}>
            {project.status === "archived" ? (
              <>
                <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                Restore
              </>
            ) : (
              <>
                <Archive className="h-4 w-4" aria-hidden="true" />
                Archive
              </>
            )}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDeleteOpen(true)}
            className="text-danger hover:bg-rose-50 hover:text-danger"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="workspace-title" className="sr-only">
          Project title
        </label>
        <input
          id="workspace-title"
          type="text"
          value={titleDraft}
          maxLength={200}
          onChange={(e) => setTitleDraft(e.target.value)}
          onBlur={() => void saveTitle(titleDraft)}
          className="min-w-[240px] flex-1 rounded-[10px] border border-transparent bg-transparent px-1 py-1 text-[28px] font-normal tracking-tight text-ink-950 hover:border-border focus:border-brand-700 focus:bg-surface focus:outline-none"
          style={{ fontFamily: "var(--font-display)" }}
        />
        {project.status === "archived" && <Badge tone="neutral">Archived</Badge>}
      </div>

      {showMap && (
        <ThinkingMapPanel projectId={project.id} onClose={() => setShowMap(false)} />
      )}

      <StageStepper
        currentStatus={project.status}
        activeStage={activeStage}
        staleStages={project.stale_stages}
        onSelectStage={setActiveStage}
      />

      {isActiveStageStale && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[12px] border border-warning/35 bg-rose-50 px-4 py-3 text-sm text-ink-950"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <p>
            An earlier stage changed after this output was created. Regenerate when you want updated
            suggestions — your edited items remain preserved.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_0.9fr] lg:items-start">
        <div className="min-w-0">
          {activeStage === "understand" && (
            <UnderstandPanel
              project={project}
              onProjectUpdated={(next) => {
                setProject(next);
                setTitleDraft(next.title);
              }}
              onContinueToExplore={() => setActiveStage("explore")}
            />
          )}

          {activeStage === "explore" && (
            <ExplorePanel
              project={project}
              onOptionsChanged={() => void loadProject(true)}
              onContinueToChallenge={() => setActiveStage("challenge")}
            />
          )}

          {activeStage === "challenge" && (
            <ChallengePanel
              project={project}
              onChanged={() => void loadProject(true)}
              onContinueToDecide={() => setActiveStage("decide")}
            />
          )}

          {activeStage === "decide" && (
            <DecidePanel
              project={project}
              onChanged={() => void loadProject(true)}
              onContinueToExecute={() => setActiveStage("execute")}
            />
          )}

          {activeStage === "execute" && (
            <ExecutePanel
              project={project}
              onChanged={() => void loadProject(true)}
              onOpenReport={() => setShowMap(true)}
            />
          )}
        </div>

        <aside aria-label="Thinking map summary" className="space-y-4 lg:sticky lg:top-6">
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-ink-950">Original prompt</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink-700">
              {project.original_prompt}
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-ink-950">Thinking snapshot</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-ink-500">Objective</dt>
                <dd className="max-w-[65%] truncate text-right font-medium text-ink-950">
                  {project.objective || "Not set yet"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Context confirmed</dt>
                <dd className="font-medium text-ink-950">
                  {project.context_confirmed ? "Yes" : "Not yet"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Options explored</dt>
                <dd className="font-medium text-ink-950">{project.counts.options}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Confirmed decisions</dt>
                <dd className="font-medium text-ink-950">{project.counts.decisions}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Execution items</dt>
                <dd className="font-medium text-ink-950">{project.counts.execution_items}</dd>
              </div>
            </dl>
          </Card>
        </aside>
      </div>

      <Dialog
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        title="Delete project?"
        description="This permanently removes this project and all associated records."
      >
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={() => void handleDelete()}>
            Delete project
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
