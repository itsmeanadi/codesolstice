import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  CheckCircle2,
  Map as MapIcon,
  PanelRightClose,
  PanelRightOpen,
  Trash2,
} from "lucide-react";

import { useActiveProject } from "../../app/providers/ActiveProjectProvider";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { SaveIndicator, type SaveState } from "../../components/ui/SaveIndicator";
import { ErrorState, LoadingSkeleton } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import {
  StageStepper,
  type StageKey,
} from "../../components/workflow/StageStepper";
import { computeWorkflowProgress } from "../../lib/workflowProgress";
import { ChallengePanel } from "../challenge/ChallengePanel";
import { DecidePanel } from "../decide/DecidePanel";
import { ExecutePanel } from "../execute/ExecutePanel";
import { ExplorePanel } from "../explore/ExplorePanel";
import { ThinkingMapPanel } from "../report/ThinkingMapPanel";
import { UnderstandPanel } from "../understand/UnderstandPanel";
import { ApiClientError } from "../../lib/api/client";
import { deleteProject, getProject, updateProject } from "../../lib/api/projects";
import type { ProjectDetail, ProjectStatus } from "../../types/api";

const SNAPSHOT_KEY = "brainstorm_snapshot_open";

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

function isSampleTitle(title: string): boolean {
  return title.trim().toLowerCase().startsWith("[sample]");
}

export function ProjectWorkspacePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { setActiveProject } = useActiveProject();

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [activeStage, setActiveStage] = useState<StageKey>("understand");
  const [showMap, setShowMap] = useState(false);
  const [snapshotOpen, setSnapshotOpen] = useState(() => {
    try {
      const saved = window.localStorage.getItem(SNAPSHOT_KEY);
      return saved === null ? true : saved === "1";
    } catch {
      return true;
    }
  });
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function toggleSnapshot() {
    setSnapshotOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SNAPSHOT_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }

  const loadProject = useCallback(
    async (preserveStage = false) => {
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
    },
    [projectId],
  );

  useEffect(() => {
    void loadProject(false);
  }, [loadProject]);

  // Keep sidebar context card synced with current project using the single progress helper
  useEffect(() => {
    if (!project) {
      return;
    }
    const progress = computeWorkflowProgress({
      status: project.status,
      activeStage,
      contextConfirmed: project.context_confirmed,
      counts: project.counts,
      staleStages: project.stale_stages,
    });
    setActiveProject({
      id: project.id,
      title: project.title,
      status: project.status,
      stageLabel: progress.currentStageLabel,
      progressPct: progress.progressPct,
    });
  }, [project, activeStage, setActiveProject]);

  useEffect(() => {
    return () => setActiveProject(null);
  }, [setActiveProject]);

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
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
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
  const sample = isSampleTitle(project.title);

  return (
    <div className="space-y-4">
      {/* Compact aligned header: back link, title, utility actions */}
      <div className="space-y-2.5 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-brand-700"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Projects
            </Link>
            <span className="text-border" aria-hidden="true">
              /
            </span>
            <SaveIndicator state={saveState} />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              variant={showMap ? "primary" : "secondary"}
              size="sm"
              onClick={() => setShowMap((v) => !v)}
            >
              <MapIcon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              {showMap ? "Hide map" : "Thinking Map"}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={toggleSnapshot}
              aria-expanded={snapshotOpen}
              aria-controls="thinking-snapshot-panel"
            >
              {snapshotOpen ? (
                <>
                  <PanelRightClose className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">Hide snapshot</span>
                </>
              ) : (
                <>
                  <PanelRightOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">Show snapshot</span>
                </>
              )}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void toggleArchive()}>
              {project.status === "archived" ? (
                <>
                  <ArchiveRestore className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">Restore</span>
                </>
              ) : (
                <>
                  <Archive className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  <span className="hidden sm:inline">Archive</span>
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDeleteOpen(true)}
              aria-label="Delete project"
              className="text-danger hover:bg-[#fbecef] hover:text-danger"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Delete</span>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.currentTarget.blur();
              }
            }}
            className="min-w-[200px] flex-1 rounded-[8px] border border-transparent bg-transparent px-1 py-0.5 text-[24px] leading-tight tracking-tight text-ink-950 transition-colors hover:border-border focus:border-brand-700 focus:bg-surface focus:outline-none sm:text-[30px]"
            style={{ fontFamily: "var(--font-display)" }}
          />
          <div className="flex items-center gap-2">
            {sample && <Badge tone="neutral">Walkthrough example</Badge>}
            {project.status === "archived" && <Badge tone="neutral">Archived</Badge>}
          </div>
        </div>
      </div>

      {/* Full-width spacious Thinking Map panel when opened */}
      {showMap && (
        <div className="bs-stage-enter">
          <ThinkingMapPanel projectId={project.id} onClose={() => setShowMap(false)} />
        </div>
      )}

      {/* Prominent 5-stage progress stepper */}
      <StageStepper
        currentStatus={project.status}
        activeStage={activeStage}
        contextConfirmed={project.context_confirmed}
        counts={project.counts}
        staleStages={project.stale_stages}
        onSelectStage={setActiveStage}
      />

      {isActiveStageStale && (
        <div
          role="status"
          className="flex flex-wrap items-start justify-between gap-3 rounded-[12px] border border-[#e8cd9f] bg-[#fbf3e6] px-4 py-2.5 text-[13.5px] text-ink-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <p className="leading-snug">
              <span className="font-medium text-warning">Context changed upstream.</span>{" "}
              Regenerate this stage when you want refreshed suggestions — your edited items stay
              safe.
            </p>
          </div>
          <Badge tone="warning">Needs refresh</Badge>
        </div>
      )}

      {/* Balanced main content + collapsible right-side Thinking Snapshot */}
      <div
        className={
          snapshotOpen
            ? "grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start xl:grid-cols-[minmax(0,1fr)_328px]"
            : "grid grid-cols-1"
        }
      >
        <div key={activeStage} className="bs-stage-enter min-w-0">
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

        {snapshotOpen && (
          <aside
            id="thinking-snapshot-panel"
            aria-label="Thinking snapshot"
            className="space-y-3 lg:sticky lg:top-5"
          >
            <Card className="space-y-3.5 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[13.5px] font-medium text-ink-950">Thinking snapshot</h2>
                <button
                  type="button"
                  onClick={toggleSnapshot}
                  aria-label="Collapse thinking snapshot"
                  className="cursor-pointer rounded-[6px] p-1 text-ink-500 hover:bg-subtle hover:text-ink-950"
                >
                  <PanelRightClose className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>

              <div className="rounded-[10px] bg-subtle px-3 py-2.5">
                <p className="text-[11px] font-medium text-ink-500">Original prompt</p>
                <p className="mt-1 line-clamp-5 whitespace-pre-wrap text-[13px] leading-relaxed text-ink-700">
                  {project.original_prompt}
                </p>
              </div>

              <dl className="space-y-2 border-t border-border pt-3 text-[13px]">
                <div className="space-y-0.5">
                  <dt className="text-[11.5px] text-ink-500">Objective</dt>
                  <dd className="leading-snug text-ink-950">
                    {project.objective || "Not confirmed yet"}
                  </dd>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <dt className="text-ink-500">Context</dt>
                  <dd className="inline-flex items-center gap-1 font-medium text-ink-950">
                    {project.context_confirmed ? (
                      <>
                        <CheckCircle2
                          className="h-3.5 w-3.5 text-success"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                        Confirmed
                      </>
                    ) : (
                      "Draft"
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-500">Options explored</dt>
                  <dd className="tabular-nums font-medium text-ink-950">
                    {project.counts.options}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-500">Confirmed decisions</dt>
                  <dd className="tabular-nums font-medium text-ink-950">
                    {project.counts.decisions}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-ink-500">Execution items</dt>
                  <dd className="tabular-nums font-medium text-ink-950">
                    {project.counts.execution_items}
                  </dd>
                </div>
              </dl>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setShowMap(true);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="w-full"
              >
                <MapIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Open Thinking Map
              </Button>
            </Card>
          </aside>
        )}
      </div>

      <Dialog
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        title="Delete project?"
        description="This permanently removes this project along with its context, options, decisions, and tasks."
      >
        <div className="flex justify-end gap-2.5">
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
