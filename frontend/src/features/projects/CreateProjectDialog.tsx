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

export function CreateProjectDialog({ open, onClose, onCreated }: CreateProjectDialogProps) {
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (title.trim().length < 1) {
      setError("Give this thinking session a short title.");
      return;
    }
    if (prompt.trim().length < 10) {
      setError("Write at least a sentence describing what you are working through.");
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
      onClose={onClose}
      title="New thinking session"
      description="Your original wording is preserved verbatim as the anchor for every stage."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="project-title" className="block text-sm font-medium text-ink-950">
            Session title
          </label>
          <input
            id="project-title"
            type="text"
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Campus textbook exchange"
            className="mt-1.5 w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 placeholder:text-ink-500 focus:border-brand-600 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="project-prompt" className="block text-sm font-medium text-ink-950">
            What are you trying to make progress on?
          </label>
          <textarea
            id="project-prompt"
            rows={5}
            maxLength={6000}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe the problem, idea, or decision in your own words. A rough starting point is enough."
            className="mt-1.5 w-full resize-y rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 placeholder:text-ink-500 focus:border-brand-600 focus:outline-none"
          />
          <p className="mt-1 text-xs text-ink-500">{prompt.length} / 6000 characters</p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-[10px] border border-danger/30 bg-rose-50 px-3 py-2 text-sm text-danger"
          >
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create session
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
