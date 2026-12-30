import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, HelpCircle, SkipForward, Sparkles } from "lucide-react";

import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { useToast } from "../../components/ui/Toast";
import { ApiClientError } from "../../lib/api/client";
import {
  fetchNextQuestion,
  saveContextSummary,
  submitUnderstandAnswer,
  summarizeContext,
} from "../../lib/api/workflow";
import type { ProjectDetail, UnderstandQuestionResponse } from "../../types/api";

function linesToList(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function listToLines(items?: string[]): string {
  return (items ?? []).join("\n");
}

export interface UnderstandPanelProps {
  project: ProjectDetail;
  onProjectUpdated: (next: ProjectDetail) => void;
  onContinueToExplore: () => void;
}

export function UnderstandPanel({
  project,
  onProjectUpdated,
  onContinueToExplore,
}: UnderstandPanelProps) {
  const { pushToast } = useToast();
  const ctx = project.context_json ?? {};
  const history = ctx.clarification_history ?? [];
  const hasSummary = Boolean(ctx.summary_for_user_confirmation || ctx.objective);

  const [question, setQuestion] = useState<UnderstandQuestionResponse | null>(null);
  const [questionLoading, setQuestionLoading] = useState(false);
  const [answerDraft, setAnswerDraft] = useState("");
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [savingSummary, setSavingSummary] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [objective, setObjective] = useState(ctx.objective ?? project.objective ?? "");
  const [summaryText, setSummaryText] = useState(ctx.summary_for_user_confirmation ?? "");
  const [knowledge, setKnowledge] = useState(listToLines(ctx.current_knowledge));
  const [constraints, setConstraints] = useState(listToLines(ctx.constraints));
  const [attempts, setAttempts] = useState(listToLines(ctx.prior_attempts));
  const [criteria, setCriteria] = useState(listToLines(ctx.success_criteria));
  const [unknowns, setUnknowns] = useState(listToLines(ctx.unknowns));

  useEffect(() => {
    const next = project.context_json ?? {};
    setObjective(next.objective ?? project.objective ?? "");
    setSummaryText(next.summary_for_user_confirmation ?? "");
    setKnowledge(listToLines(next.current_knowledge));
    setConstraints(listToLines(next.constraints));
    setAttempts(listToLines(next.prior_attempts));
    setCriteria(listToLines(next.success_criteria));
    setUnknowns(listToLines(next.unknowns));
  }, [project.id, project.context_json, project.objective]);

  const loadQuestion = useCallback(async () => {
    setError(null);
    setQuestionLoading(true);
    try {
      const nextQ = await fetchNextQuestion(project.id);
      setQuestion(nextQ);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not load the next question. Your notes are saved.",
      );
    } finally {
      setQuestionLoading(false);
    }
  }, [project.id]);

  async function handleAnswer(mode: "answer" | "skip" | "not_sure") {
    if (!question?.question) {
      return;
    }
    if (mode === "answer" && !answerDraft.trim()) {
      setError("Write an answer, or choose Skip / Not sure.");
      return;
    }
    setError(null);
    setSubmittingAnswer(true);
    try {
      const updated = await submitUnderstandAnswer(project.id, {
        question_id: question.question_id,
        question: question.question,
        why_it_matters: question.why_it_matters,
        answer: mode === "answer" ? answerDraft.trim() : null,
        skipped: mode === "skip",
        not_sure: mode === "not_sure",
      });
      onProjectUpdated(updated);
      setAnswerDraft("");
      const nextQ = await fetchNextQuestion(project.id);
      setQuestion(nextQ);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not save your response. Your draft is preserved.",
      );
    } finally {
      setSubmittingAnswer(false);
    }
  }

  async function handleSummarize() {
    setError(null);
    setSummarizing(true);
    try {
      const updated = await summarizeContext(project.id);
      onProjectUpdated(updated);
      pushToast("Context summary ready for review", "success");
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not generate a summary. Your answers are preserved.",
      );
    } finally {
      setSummarizing(false);
    }
  }

  async function handleSaveSummary(confirm: boolean) {
    if (!objective.trim()) {
      setError("Enter a working objective before saving your context summary.");
      return;
    }
    setError(null);
    setSavingSummary(true);
    try {
      const updated = await saveContextSummary(project.id, {
        objective: objective.trim(),
        summary_for_user_confirmation: summaryText.trim(),
        current_knowledge: linesToList(knowledge),
        constraints: linesToList(constraints),
        prior_attempts: linesToList(attempts),
        success_criteria: linesToList(criteria),
        unknowns: linesToList(unknowns),
        confirm,
      });
      onProjectUpdated(updated);
      pushToast(confirm ? "Context confirmed" : "Context draft saved", "success");
      if (confirm) {
        onContinueToExplore();
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not save context summary.",
      );
    } finally {
      setSavingSummary(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink-950">Context discovery</h2>
            <p className="mt-1 text-sm text-ink-700">
              One focused question at a time. Skip anything you aren&apos;t sure about yet.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <Badge tone="neutral">{history.length} answered</Badge>
            )}
            {question?.is_demo_output && <Badge tone="warning">Demo AI</Badge>}
          </div>
        </div>

        {!question && !questionLoading && (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button onClick={() => void loadQuestion()}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {history.length > 0 ? "Ask next question" : "Start discovery questions"}
            </Button>
            {history.length > 0 && (
              <Button variant="secondary" loading={summarizing} onClick={() => void handleSummarize()}>
                Generate context summary
              </Button>
            )}
          </div>
        )}

        {questionLoading && (
          <div className="mt-5 space-y-2" role="status" aria-label="Preparing question">
            <div className="h-4 w-2/3 animate-pulse rounded bg-brand-100" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-border" />
          </div>
        )}

        {question && !questionLoading && !question.ready_for_summary && question.question && (
          <div className="mt-5 rounded-[12px] border border-border bg-rose-50/70 p-4">
            <p className="text-xs font-medium text-brand-700">
              Question {question.asked_count + 1}
            </p>
            <p className="mt-1 text-base font-medium text-ink-950">{question.question}</p>
            {question.why_it_matters && (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-ink-700">
                <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
                <span>Why this matters: {question.why_it_matters}</span>
              </p>
            )}

            <textarea
              aria-label="Your answer"
              rows={3}
              maxLength={2000}
              value={answerDraft}
              onChange={(e) => setAnswerDraft(e.target.value)}
              placeholder="Write what you know so far..."
              className="mt-4 w-full resize-y rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 placeholder:text-ink-500 focus:border-brand-600 focus:outline-none"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  loading={submittingAnswer}
                  onClick={() => void handleAnswer("answer")}
                >
                  Save answer
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={submittingAnswer}
                  onClick={() => void handleAnswer("not_sure")}
                >
                  Not sure yet
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={submittingAnswer}
                  onClick={() => void handleAnswer("skip")}
                >
                  <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
                  Skip
                </Button>
              </div>
              <Button
                variant="secondary"
                size="sm"
                loading={summarizing}
                onClick={() => void handleSummarize()}
              >
                Summarize now
              </Button>
            </div>
          </div>
        )}

        {question && !questionLoading && question.ready_for_summary && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-border bg-rose-50 px-4 py-3">
            <p className="text-sm text-ink-950">{question.why_it_matters}</p>
            <Button loading={summarizing} onClick={() => void handleSummarize()}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Generate context summary
            </Button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-[10px] border border-danger/30 bg-rose-50 px-3 py-2 text-sm text-danger"
          >
            {error}
          </div>
        )}

        {history.length > 0 && (
          <details className="mt-5 border-t border-border pt-4" open>
            <summary className="cursor-pointer text-sm font-medium text-ink-950">
              Discovery log ({history.length})
            </summary>
            <ul className="mt-3 space-y-3">
              {history.map((item) => (
                <li
                  key={item.id}
                  className="rounded-[10px] border border-border bg-canvas px-3.5 py-2.5 text-sm"
                >
                  <p className="font-medium text-ink-950">{item.question}</p>
                  {item.answer ? (
                    <p className="mt-1 whitespace-pre-wrap text-ink-700">{item.answer}</p>
                  ) : (
                    <p className="mt-1 text-xs italic text-ink-500">
                      {item.not_sure ? "Marked as not sure yet" : "Skipped"}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </details>
        )}
      </Card>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink-950">Context summary</h2>
            <p className="mt-1 text-sm text-ink-700">
              Edit anything that feels inaccurate. One bullet per line for list fields.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {ctx.is_demo_output && hasSummary && <Badge tone="warning">Demo AI draft</Badge>}
            {project.context_confirmed && (
              <Badge tone="success">
                <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                Confirmed
              </Badge>
            )}
          </div>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="ctx-objective" className="block text-sm font-medium text-ink-950">
              Objective
            </label>
            <input
              id="ctx-objective"
              type="text"
              value={objective}
              maxLength={1000}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="What specific progress are you aiming for?"
              className="mt-1.5 w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="ctx-summary" className="block text-sm font-medium text-ink-950">
              Overview
            </label>
            <textarea
              id="ctx-summary"
              rows={2}
              value={summaryText}
              maxLength={2000}
              onChange={(e) => setSummaryText(e.target.value)}
              placeholder="Generate a summary above or write your own synthesis..."
              className="mt-1.5 w-full resize-y rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ctx-constraints" className="block text-sm font-medium text-ink-950">
                Constraints
              </label>
              <textarea
                id="ctx-constraints"
                rows={3}
                value={constraints}
                onChange={(e) => setConstraints(e.target.value)}
                placeholder="Time, budget, skills, commitments..."
                className="mt-1.5 w-full resize-y rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ctx-criteria" className="block text-sm font-medium text-ink-950">
                Success criteria
              </label>
              <textarea
                id="ctx-criteria"
                rows={3}
                value={criteria}
                onChange={(e) => setCriteria(e.target.value)}
                placeholder="How will you know this is working?"
                className="mt-1.5 w-full resize-y rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ctx-knowledge" className="block text-sm font-medium text-ink-950">
                Current knowledge
              </label>
              <textarea
                id="ctx-knowledge"
                rows={3}
                value={knowledge}
                onChange={(e) => setKnowledge(e.target.value)}
                placeholder="Facts you already know..."
                className="mt-1.5 w-full resize-y rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ctx-attempts" className="block text-sm font-medium text-ink-950">
                Prior attempts
              </label>
              <textarea
                id="ctx-attempts"
                rows={3}
                value={attempts}
                onChange={(e) => setAttempts(e.target.value)}
                placeholder="What you already tried or ruled out..."
                className="mt-1.5 w-full resize-y rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ctx-unknowns" className="block text-sm font-medium text-ink-950">
              Open unknowns
            </label>
            <textarea
              id="ctx-unknowns"
              rows={2}
              value={unknowns}
              onChange={(e) => setUnknowns(e.target.value)}
              placeholder="Things you still cannot verify yet..."
              className="mt-1.5 w-full resize-y rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <Button
            variant="secondary"
            loading={savingSummary}
            onClick={() => void handleSaveSummary(false)}
          >
            Save draft
          </Button>
          <Button loading={savingSummary} onClick={() => void handleSaveSummary(true)}>
            Confirm context &amp; explore
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </Card>
    </div>
  );
}
