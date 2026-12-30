import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";

import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { ApiClientError } from "../../lib/api/client";
import { createProject } from "../../lib/api/projects";
import type { ProjectDetail } from "../../types/api";

export interface CreateProjectDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (project: ProjectDetail) => void;
}

const TITLE_MAX = 200;
const PROMPT_MAX = 6000;

export function CreateProjectDialog({ open, onClose, onCreated }: CreateProjectDialogProps) {
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [promptError, setPromptError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setTitleError(null);
    setPromptError(null);

    let invalid = false;
    if (title.trim().length < 1) {
      setTitleError("Give this thinking session a short, recognizable title.");
      invalid = true;
    }
    if (prompt.trim().length < 10) {
      setPromptError("Write at least a sentence (10+ characters) so Brainstorm can ask sharp questions.");
      invalid = true;
    }
    if (invalid) {
      return;
    }

    setSubmitting(true);
    try {
      const created = await createProject({
        title: title.trim(),
        original_prompt: prompt.trim(),
      });
      setTitle("");
      setPrompt("");
      onCreated(created);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not create project. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!submitting) {
          setTitleError(null);
          setPromptError(null);
          setError(null);
          onClose();
        }
      }}
      size="lg"
      title="New thinking session"
      description="Your original wording is preserved verbatim as the anchor across all five stages."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5" noValidate>
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="project-title" className="text-[14.5px] font-medium text-ink-950">
              Session title
            </label>
            <span className="tabular-nums text-xs text-ink-500">
              {title.length}/{TITLE_MAX}
            </span>
          </div>
          <input
            id="project-title"
            type="text"
            maxLength={TITLE_MAX}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (titleError) setTitleError(null);
            }}
            placeholder="e.g., Launch a weekend study group app or test via Discord?"
            className="bs-input mt-2 py-3 text-[15.5px]"
          />
          {titleError && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
              {titleError}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="project-prompt" className="text-[14.5px] font-medium text-ink-950">
              What are you trying to make progress on?
            </label>
            <span className="tabular-nums text-xs text-ink-500">
              {prompt.length}/{PROMPT_MAX}
            </span>
          </div>
          <textarea
            id="project-prompt"
            rows={5}
            maxLength={PROMPT_MAX}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (promptError) setPromptError(null);
            }}
            placeholder="Describe the problem, idea, or trade-off you are weighing. Mention any rough constraints like budget, deadline, or who this is for."
            className="bs-input mt-2 resize-y py-3 text-[15px]"
          />
          {promptError ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
              {promptError}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-ink-500">
              Tip: rough, unfinished phrasing works best — stage 1 will clarify the rest.
            </p>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[8px] border border-[#ecc2cb] bg-[#fbecef] px-3.5 py-2.5 text-sm text-danger"
          >
            {error}
          </div>
        )}

        <div className="flex flex-col-reverse justify-end gap-2.5 border-t border-border pt-4 sm:flex-row">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            Create session
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
