import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  Compass,
  Map as MapIcon,
  MessageSquareText,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

import { useActiveProject } from "../../app/providers/ActiveProjectProvider";
import { useAuth } from "../../app/providers/AuthProvider";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { SaveIndicator, type SaveState } from "../../components/ui/SaveIndicator";
import { ErrorState, LoadingSkeleton } from "../../components/ui/States";
import { useToast } from "../../components/ui/Toast";
import {
  StageStepper,
  WORKFLOW_STAGES,
  type StageKey,
} from "../../components/workflow/StageStepper";
import { AICopilotPane, type CopilotEvent } from "../assistant/AICopilotPane";
import { ChallengePanel } from "../challenge/ChallengePanel";
import { DecidePanel } from "../decide/DecidePanel";
import { ExecutePanel } from "../execute/ExecutePanel";
import { ExplorePanel } from "../explore/ExplorePanel";
import { ThinkingMapPanel } from "../report/ThinkingMapPanel";
import { UnderstandPanel } from "../understand/UnderstandPanel";
import { ApiClientError } from "../../lib/api/client";
import { deleteProject, getProject, updateProject } from "../../lib/api/projects";
import type { ProjectDetail, ProjectStatus } from "../../types/api";

const COPILOT_KEY = "brainstorm_copilot_open";

function isSampleTitle(title: string): boolean {
  return title.trim().toLowerCase().startsWith("[sample]");
}

const SAMPLE_TOUR_TIPS: Record<StageKey, string> = {
  understand:
    "Stage 1 shows how a vague idea is narrowed with short Q&A into an editable context summary before any options are generated.",
  explore:
    "Stage 2 compares 3 distinct approaches with trade-offs and prerequisites—shortlist favorites or edit any option inline.",
  challenge:
    "Stage 3 surfaces hidden assumptions, risks, and counterarguments, each paired with a quick real-world test.",
  decide:
    "Stage 4 puts shortlisted paths side by side against your criteria and best/base/worst outcomes—you confirm the final call.",
  execute:
    "Stage 5 turns your confirmed decision into a concrete first next action, milestones, and tasks—open Thinking Map to export Markdown.",
};

export function ProjectWorkspacePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { aiProvider } = useAuth();
  const { setActiveProject } = useActiveProject();

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [activeStage, setActiveStage] = useState<StageKey>("understand");
  const [completedSteps, setCompletedSteps] = useState<StageKey[]>([]);
  const [showMap, setShowMap] = useState(false);
  const [tourDismissed, setTourDismissed] = useState(false);

  // Persistent IDE right-pane AI Copilot toggle (desktop) + drawer (mobile/tablet)
  const [copilotOpen, setCopilotOpen] = useState(() => {
    try {
      const saved = window.localStorage.getItem(COPILOT_KEY);
      return saved === null ? true : saved === "1";
    } catch {
      return true;
    }
  });
  const [mobileCopilotOpen, setMobileCopilotOpen] = useState(false);
  const [copilotEvent, setCopilotEvent] = useState<CopilotEvent | null>(null);
  const eventSeqRef = useRef(1);

  // Signals to auto-generate when advancing cleanly from the prior stage on empty stages
  const [autoExploreTick, setAutoExploreTick] = useState(0);
  const [autoChallengeTick, setAutoChallengeTick] = useState(0);
  const [autoExecuteTick, setAutoExecuteTick] = useState(0);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const notifyAI = useCallback((text: string, stage: StageKey, thinking = false) => {
    const id = eventSeqRef.current++;
    setCopilotEvent({ id, text, stage, thinking });
  }, []);

  function toggleCopilot() {
    if (window.matchMedia?.("(max-width: 1023px)").matches) {
      setMobileCopilotOpen((prev) => !prev);
      return;
    }
    setCopilotOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COPILOT_KEY, next ? "1" : "0");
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
          // Always begin smoothly at Understand (Stage 1) with nothing pre-ticked
          setActiveStage("understand");
          setCompletedSteps([]);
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

  useEffect(() => {
    if (!project) {
      return;
    }
    const label = WORKFLOW_STAGES.find((s) => s.key === activeStage)?.label ?? "Understand";
    setActiveProject({
      id: project.id,
      title: project.title,
      status: project.status,
      stageLabel: label,
      progressPct: Math.round((completedSteps.length / WORKFLOW_STAGES.length) * 100),
    });
  }, [project, activeStage, completedSteps, setActiveProject]);

  useEffect(() => {
    return () => setActiveProject(null);
  }, [setActiveProject]);

  async function saveTitle(nextTitle: string) {
    if (!project) return;
    const trimmed = nextTitle.trim();
    if (!trimmed) {
      setSaveState("error");
      return;
    }
    if (trimmed === project.title) return;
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
    if (!project) return;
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
    if (!project) return;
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

  const sample = isSampleTitle(project.title);
  const isActiveStageStale = !sample && project.stale_stages.includes(activeStage);
  const stageIdx = Math.max(
    0,
    WORKFLOW_STAGES.findIndex((s) => s.key === activeStage),
  );
  const prevStage = stageIdx > 0 ? WORKFLOW_STAGES[stageIdx - 1] : null;
  const nextStage = stageIdx < WORKFLOW_STAGES.length - 1 ? WORKFLOW_STAGES[stageIdx + 1] : null;

  function goToStage(stage: StageKey, autoChain = false, completeCurrent = false) {
    if (completeCurrent) {
      setCompletedSteps((prev) => (prev.includes(activeStage) ? prev : [...prev, activeStage]));
    }
    setActiveStage(stage);
    if (autoChain) {
      if (stage === "explore") setAutoExploreTick((t) => t + 1);
      if (stage === "challenge") setAutoChallengeTick((t) => t + 1);
      if (stage === "execute") setAutoExecuteTick((t) => t + 1);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div
      className={
        copilotOpen
          ? "grid gap-5 lg:grid-cols-[minmax(0,1fr)_348px] lg:items-start xl:grid-cols-[minmax(0,1fr)_384px]"
          : "grid grid-cols-1"
      }
    >
      {/* CENTER PANE: Clean IDE Stage Canvas */}
      <div className="min-w-0 space-y-3">
        {/* Minimized single-line IDE toolbar */}
        <div className="flex items-center justify-between gap-2 pb-0.5">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <Link
              to="/projects"
              className="inline-flex shrink-0 items-center gap-1 rounded-[7px] px-1.5 py-1 text-[13px] font-medium text-ink-700 hover:bg-subtle hover:text-brand-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Projects</span>
            </Link>
            <span className="shrink-0 text-border" aria-hidden="true">
              /
            </span>
            <label htmlFor="workspace-title" className="sr-only">
              Project title
            </label>
            <input
              id="workspace-title"
              type="text"
              value={titleDraft}
              maxLength={200}
              title={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => void saveTitle(titleDraft)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur();
                }
              }}
              className="min-w-0 flex-1 truncate rounded-[7px] border border-transparent bg-transparent px-1.5 py-0.5 text-[16px] leading-tight tracking-tight text-ink-950 transition-colors hover:border-border focus:border-brand-700 focus:bg-surface focus:outline-none sm:text-[18px]"
              style={{ fontFamily: "var(--font-display)" }}
            />
            {sample && (
              <span className="hidden shrink-0 sm:inline-flex">
                <Badge tone="neutral">Sample</Badge>
              </span>
            )}
            {project.status === "archived" && (
              <span className="shrink-0">
                <Badge tone="neutral">Archived</Badge>
              </span>
            )}
            {(saveState === "saving" || saveState === "error") && (
              <span className="hidden shrink-0 lg:inline-flex">
                <SaveIndicator state={saveState} />
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Button
              variant={showMap ? "primary" : "secondary"}
              size="sm"
              title="View all 5 stages on one screen and export Markdown"
              onClick={() => setShowMap((v) => !v)}
              className="px-2.5"
            >
              <MapIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden xl:inline">
                {showMap ? "Hide map" : "Thinking Map"}
              </span>
              <span className="hidden sm:inline xl:hidden">{showMap ? "Hide" : "Map"}</span>
            </Button>
            <Button
              variant={copilotOpen ? "secondary" : "primary"}
              size="sm"
              title="Show or hide the right-side Brainstorm AI copilot pane"
              onClick={toggleCopilot}
              aria-expanded={copilotOpen}
              className="px-2.5"
            >
              <MessageSquareText className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">{copilotOpen ? "AI Chat" : "Open AI"}</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void toggleArchive()}
              aria-label={project.status === "archived" ? "Restore project" : "Archive project"}
              title={project.status === "archived" ? "Restore project" : "Archive project"}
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
              onClick={() => setDeleteOpen(true)}
              aria-label="Delete project"
              className="px-2 text-danger hover:bg-[#fbecef] hover:text-danger"
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </div>
        </div>

        {showMap && (
          <div className="bs-stage-enter">
            <ThinkingMapPanel projectId={project.id} onClose={() => setShowMap(false)} />
          </div>
        )}

        {sample && !tourDismissed && (
          <div
            role="region"
            aria-label="Guided walkthrough banner"
            className="flex flex-col gap-3 rounded-[14px] border border-[#dfc0c7] bg-[#fbf6f7] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <Compass
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-700"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="space-y-0.5 text-[13.5px]">
                <p className="font-medium text-ink-950">
                  Interactive sample walkthrough · Stage {stageIdx + 1} of 5 ({WORKFLOW_STAGES[stageIdx]?.label})
                </p>
                <p className="leading-snug text-ink-700">{SAMPLE_TOUR_TIPS[activeStage]}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              {activeStage !== "understand" && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => goToStage("understand", false, false)}
                >
                  Start at Stage 1
                </Button>
              )}
              <Button size="sm" onClick={() => navigate("/projects?new=1")}>
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Try your own idea
              </Button>
              <button
                type="button"
                onClick={() => setTourDismissed(true)}
                aria-label="Dismiss walkthrough banner"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-ink-500 transition-colors hover:bg-brand-100 hover:text-ink-950"
              >
                <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <StageStepper
          currentStatus={project.status}
          activeStage={activeStage}
          contextConfirmed={project.context_confirmed}
          counts={project.counts}
          staleStages={sample ? [] : project.stale_stages}
          completedStages={completedSteps}
          onSelectStage={(stage) => goToStage(stage, false, false)}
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
                <span className="font-medium text-warning">Earlier context changed.</span>{" "}
                Regenerate this stage when you want updated suggestions. Anything you edited
                yourself stays saved.
              </p>
            </div>
            <Badge tone="warning">Needs refresh</Badge>
          </div>
        )}

        {/* Active Stage View */}
        <div key={activeStage} className="bs-stage-enter min-w-0">
          {activeStage === "understand" && (
            <UnderstandPanel
              project={project}
              onProjectUpdated={(next) => {
                setProject(next);
                setTitleDraft(next.title);
              }}
              onNotifyAI={notifyAI}
              onContinueToExplore={() => goToStage("explore", true, true)}
            />
          )}

          {activeStage === "explore" && (
            <ExplorePanel
              project={project}
              autoTriggerTick={autoExploreTick}
              onNotifyAI={notifyAI}
              onOptionsChanged={() => void loadProject(true)}
              onContinueToChallenge={() => goToStage("challenge", true, true)}
            />
          )}

          {activeStage === "challenge" && (
            <ChallengePanel
              project={project}
              autoTriggerTick={autoChallengeTick}
              onNotifyAI={notifyAI}
              onChanged={() => void loadProject(true)}
              onContinueToDecide={() => goToStage("decide", false, true)}
            />
          )}

          {activeStage === "decide" && (
            <DecidePanel
              project={project}
              onNotifyAI={notifyAI}
              onChanged={() => void loadProject(true)}
              onContinueToExecute={() => goToStage("execute", true, true)}
            />
          )}

          {activeStage === "execute" && (
            <ExecutePanel
              project={project}
              autoTriggerTick={autoExecuteTick}
              onNotifyAI={notifyAI}
              onChanged={() => void loadProject(true)}
              onOpenReport={() => {
                setCompletedSteps((prev) =>
                  prev.includes("execute") ? prev : [...prev, "execute"],
                );
                setShowMap(true);
              }}
            />
          )}
        </div>

        {/* Simple IDE Prev / Next stage navigation bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-border bg-surface px-4 py-3">
          {prevStage ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => goToStage(prevStage.key, false, false)}
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Previous: {prevStage.label}
            </Button>
          ) : (
            <span className="text-xs text-ink-500">
              Stage 1 of 5: review or edit your context, then click Next
            </span>
          )}

          {nextStage ? (
            <Button size="sm" onClick={() => goToStage(nextStage.key, true, true)}>
              Next: {nextStage.label}
              <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setCompletedSteps((prev) =>
                  prev.includes("execute") ? prev : [...prev, "execute"],
                );
                setShowMap(true);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              <MapIcon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Review Thinking Map
            </Button>
          )}
        </div>
      </div>

      {/* RIGHT PANE: Desktop Sticky IDE AI Copilot */}
      {copilotOpen && (
        <div className="hidden lg:sticky lg:top-5 lg:block lg:h-[calc(100vh-2.5rem)]">
          <AICopilotPane
            project={project}
            activeStage={activeStage}
            aiProvider={aiProvider}
            copilotEvent={copilotEvent}
            onOpenThinkingMap={() => {
              setShowMap(true);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onCollapse={toggleCopilot}
            className="h-full overflow-hidden rounded-[16px] border border-border"
          />
        </div>
      )}

      {/* Mobile / Tablet Slide-over AI Copilot Drawer */}
      {mobileCopilotOpen && (
        <div className="fixed inset-0 z-40 flex justify-end lg:hidden">
          <div
            className="bs-backdrop-in fixed inset-0 bg-[#171417]/40"
            onClick={() => setMobileCopilotOpen(false)}
            aria-hidden="true"
          />
          <div className="bs-ai-card-pop relative z-10 h-full w-full max-w-[380px]">
            <AICopilotPane
              project={project}
              activeStage={activeStage}
              aiProvider={aiProvider}
              copilotEvent={copilotEvent}
              onOpenThinkingMap={() => {
                setMobileCopilotOpen(false);
                setShowMap(true);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onCollapse={() => setMobileCopilotOpen(false)}
              className="h-full"
            />
          </div>
        </div>
      )}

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
