import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  MessageSquare,
  SkipForward,
  Sparkles,
  User,
} from "lucide-react";

import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { AILoadingBanner, ErrorState } from "../../components/ui/States";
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
  onNotifyAI?: (text: string, stage: "understand" | "explore" | "challenge" | "decide" | "execute", thinking?: boolean) => void;
  onContinueToExplore: () => void;
}

export function UnderstandPanel({
  project,
  onProjectUpdated,
  onNotifyAI,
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
      setError("Write a brief answer, or choose Not sure yet / Skip.");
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
      pushToast(
        mode === "answer"
          ? "Answer saved"
          : mode === "not_sure"
            ? "Marked as not sure yet"
            : "Question skipped",
        "info",
      );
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
      pushToast(confirm ? "Context confirmed — moving to Explore" : "Context draft saved", "success");
      if (confirm) {
        onNotifyAI?.(
          "Got your context! Pushing distinct exploration directions into Explore now.",
          "explore",
        );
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
    <div className="space-y-4">
      {/* Discovery card: AI question is the clear visual focus */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[22px] leading-snug text-ink-950">Step 1 · Context discovery</h2>
            <p className="mt-1 text-[14.5px] text-ink-500">
              Answer a few focused questions so Brainstorm stops guessing. Skip anything you are
              unsure about, then confirm the summary below to generate options.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <Badge tone="success">
                <CheckCircle2 className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                {history.length} logged
              </Badge>
            )}
            {question?.is_demo_output && <Badge tone="warning">Demo AI</Badge>}
          </div>
        </div>

        {/* Empty prompt to start discovery */}
        {!question && !questionLoading && (
          <div className="space-y-3 rounded-[12px] bg-subtle p-5">
            <p className="text-[13.5px] leading-relaxed text-ink-700">
              {history.length > 0
                ? "Continue answering one question at a time, or click Generate context summary to fill the editable form below."
                : "Start here: click below to get your first clarifying question. After 2 or 3 answers, click Summarize now to fill the form below."}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={() => void loadQuestion()}>
                <Sparkles className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                {history.length > 0 ? "Ask next question" : "Start discovery questions"}
              </Button>
              {history.length > 0 && (
                <Button variant="secondary" loading={summarizing} onClick={() => void handleSummarize()}>
                  Generate context summary
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Meaningful AI loading banner — reserves height to avoid layout shift */}
        {(questionLoading || summarizing) && (
          <AILoadingBanner
            message={
              summarizing
                ? "Synthesizing your context summary..."
                : "Preparing your next clarifying question..."
            }
          />
        )}

        {questionLoading && !question && (
          <div
            className="min-h-[210px] animate-pulse space-y-3 rounded-[12px] border border-border bg-subtle p-5"
            aria-hidden="true"
          >
            <div className="h-3 w-28 rounded bg-[#e2d8db]" />
            <div className="h-5 w-4/5 rounded bg-[#dfd4d7]" />
            <div className="h-3.5 w-3/5 rounded bg-[#e9e1e3]" />
            <div className="mt-4 h-20 w-full rounded-[8px] bg-surface" />
          </div>
        )}

        {/* Active AI Question card — kept mounted during refresh to prevent layout shift */}
        {question && !question.ready_for_summary && question.question && (
          <div
            className={`rounded-[12px] border border-[#dfc0c7] bg-[#fbf6f7] p-5 transition-opacity sm:p-6 ${
              questionLoading ? "pointer-events-none opacity-60" : ""
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-700">
                <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                AI question · #{question.asked_count + 1}
              </span>
              {question.is_demo_output && <span className="text-xs text-ink-500">Demo AI</span>}
            </div>

            <p
              className="mt-3 text-[21px] leading-[1.35] text-ink-950 sm:text-[23px]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {question.question}
            </p>

            {question.why_it_matters && (
              <p className="mt-2.5 flex items-start gap-2 text-[13.5px] leading-relaxed text-ink-500">
                <HelpCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-ink-500"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Why this matters: {question.why_it_matters}</span>
              </p>
            )}

            <textarea
              aria-label="Your answer"
              rows={3}
              maxLength={2000}
              value={answerDraft}
              onChange={(e) => {
                setAnswerDraft(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Share what you know so far in plain sentences..."
              className="bs-input mt-5 resize-y text-[15px]"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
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
                  <SkipForward className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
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

        {/* Ready for summary state */}
        {question && !questionLoading && question.ready_for_summary && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-[#cfe2d8] bg-[#f7fbf9] p-5">
            <div className="max-w-lg">
              <p className="text-sm font-medium text-success">Enough context gathered</p>
              <p className="mt-1 text-[14.5px] text-ink-700">{question.why_it_matters}</p>
            </div>
            <Button loading={summarizing} onClick={() => void handleSummarize()}>
              <Sparkles className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Generate context summary
            </Button>
          </div>
        )}

        {error && (
          <ErrorState
            title="Could not complete step"
            message={error}
            onRetry={question ? undefined : () => void loadQuestion()}
          />
        )}

        {/* Discovery log clearly separating AI questions from user answers */}
        {history.length > 0 && (
          <details className="border-t border-border pt-4" open>
            <summary className="cursor-pointer text-[14px] font-medium text-ink-950">
              Discovery log ({history.length})
            </summary>
            <ul className="mt-4 space-y-3">
              {history.map((item) => {
                const answered = Boolean(item.answer);
                return (
                  <li
                    key={item.id}
                    className="rounded-[12px] bg-subtle p-4 text-[14px]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="inline-flex items-start gap-2 font-medium text-ink-950">
                        <MessageSquare
                          className="mt-0.5 h-4 w-4 shrink-0 text-ink-500"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>{item.question}</span>
                      </p>
                      <Badge tone={answered ? "success" : "neutral"}>
                        {answered ? (
                          <>
                            <CheckCircle2 className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                            Answered
                          </>
                        ) : item.not_sure ? (
                          "Not sure"
                        ) : (
                          "Skipped"
                        )}
                      </Badge>
                    </div>

                    {item.answer && (
                      <div className="mt-2.5 flex items-start gap-2 rounded-[8px] bg-surface px-3.5 py-2.5 text-ink-700">
                        <User
                          className="mt-0.5 h-4 w-4 shrink-0 text-brand-700"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <p className="whitespace-pre-wrap leading-relaxed">{item.answer}</p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </details>
        )}
      </Card>

      {/* Editable Context Summary */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[22px] leading-snug text-ink-950">Review your context summary</h2>
            <p className="mt-1 text-[14.5px] text-ink-500">
              Edit any box below (one item per line for list fields). Clicking Confirm context &amp;
              explore moves to Stage 2 and auto-generates distinct option cards.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {ctx.is_demo_output && hasSummary && <Badge tone="warning">Demo AI draft</Badge>}
            {project.context_confirmed && (
              <Badge tone="success">
                <CheckCircle2 className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                Confirmed
              </Badge>
            )}
          </div>
        </div>

        <div className="space-y-5">
          <div>
            <label htmlFor="ctx-objective" className="block text-[14px] font-medium text-ink-950">
              Working objective
            </label>
            <input
              id="ctx-objective"
              type="text"
              value={objective}
              maxLength={1000}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="What specific outcome are you trying to achieve?"
              className="bs-input mt-1.5 text-[15px] font-medium"
            />
          </div>

          <div>
            <label htmlFor="ctx-summary" className="block text-[14px] font-medium text-ink-950">
              Overview
            </label>
            <textarea
              id="ctx-summary"
              rows={2}
              value={summaryText}
              maxLength={2000}
              onChange={(e) => setSummaryText(e.target.value)}
              placeholder="Generate a summary above or write your own synthesis..."
              className="bs-input mt-1.5 resize-y text-[14.5px]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ctx-constraints" className="block text-[14px] font-medium text-ink-950">
                Constraints
              </label>
              <textarea
                id="ctx-constraints"
                rows={3}
                value={constraints}
                onChange={(e) => setConstraints(e.target.value)}
                placeholder="Time, budget, skills, commitments..."
                className="bs-input mt-1.5 resize-y text-[14px]"
              />
            </div>

            <div>
              <label htmlFor="ctx-criteria" className="block text-[14px] font-medium text-ink-950">
                Success criteria
              </label>
              <textarea
                id="ctx-criteria"
                rows={3}
                value={criteria}
                onChange={(e) => setCriteria(e.target.value)}
                placeholder="How will you know this is working?"
                className="bs-input mt-1.5 resize-y text-[14px]"
              />
            </div>

            <div>
              <label htmlFor="ctx-knowledge" className="block text-[14px] font-medium text-ink-950">
                Current knowledge
              </label>
              <textarea
                id="ctx-knowledge"
                rows={3}
                value={knowledge}
                onChange={(e) => setKnowledge(e.target.value)}
                placeholder="Facts you already know..."
                className="bs-input mt-1.5 resize-y text-[14px]"
              />
            </div>

            <div>
              <label htmlFor="ctx-attempts" className="block text-[14px] font-medium text-ink-950">
                Prior attempts
              </label>
              <textarea
                id="ctx-attempts"
                rows={3}
                value={attempts}
                onChange={(e) => setAttempts(e.target.value)}
                placeholder="What you already tried or ruled out..."
                className="bs-input mt-1.5 resize-y text-[14px]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ctx-unknowns" className="block text-[14px] font-medium text-ink-950">
              Open unknowns
            </label>
            <textarea
              id="ctx-unknowns"
              rows={2}
              value={unknowns}
              onChange={(e) => setUnknowns(e.target.value)}
              placeholder="Things you still cannot verify yet..."
              className="bs-input mt-1.5 resize-y text-[14px]"
            />
          </div>
        </div>

        <div className="flex flex-col-reverse justify-between gap-3 border-t border-border pt-5 sm:flex-row sm:items-center">
          <Button
            variant="secondary"
            loading={savingSummary}
            onClick={() => void handleSaveSummary(false)}
          >
            Save draft
          </Button>
          <Button size="lg" loading={savingSummary} onClick={() => void handleSaveSummary(true)}>
            Confirm context &amp; explore
            <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>
      </Card>
    </div>
  );
}
