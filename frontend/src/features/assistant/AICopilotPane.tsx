import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowUp,
  CheckCircle2,
  Map as MapIcon,
  MessageSquareText,
  PanelRightClose,
  Sparkles,
  User,
} from "lucide-react";

import type { StageKey } from "../../components/workflow/StageStepper";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ApiClientError } from "../../lib/api/client";
import { askProjectAssistant } from "../../lib/api/workflow";
import { cn } from "../../lib/utils";
import type { ProjectDetail } from "../../types/api";

export interface CopilotEvent {
  id: number;
  text: string;
  stage: StageKey;
  thinking?: boolean;
}

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  meta?: string;
}

const DEFAULT_PROMPTS: Record<StageKey, string[]> = {
  understand: ["What should I clarify first?", "Summarize my progress"],
  explore: ["Compare my options", "What's my biggest risk?"],
  challenge: ["What's my biggest risk?", "How do I test that cheaply?"],
  decide: ["Compare my options", "What should I do first?"],
  execute: ["What should I do first?", "Summarize my progress"],
};

function buildLocalFallbackReply(project: ProjectDetail, stage: StageKey, rawQuery: string) {
  const q = rawQuery.toLowerCase();
  const title = project.title.replace(/^\[Sample\]\s*/i, "");
  const constraints = project.context_json?.constraints ?? [];
  const constraintNote = constraints.length > 0 ? ` Constraint noted: ${constraints[0]}.` : "";
  const objective = project.objective || project.context_json?.objective || "";

  if (q.includes("risk") || q.includes("weak") || q.includes("assum") || q.includes("test")) {
    return {
      reply: `Before building "${title}", test the riskiest assumption with 5 real people in your audience first.${constraintNote} Use Challenge to mark unverified bets as Needs testing.`,
      suggested: ["Compare my options", "What should I do first?"],
    };
  }
  if (q.includes("compare") || q.includes("option") || q.includes("decide") || q.includes("choose")) {
    return {
      reply:
        project.counts.options > 0
          ? `You have ${project.counts.options} explored options for "${title}". Compare speed to learn against your constraints before confirming one path in Decide.`
          : `No options generated yet for "${title}". Confirm your context summary in Understand and I'll send fresh directions straight into Explore.`,
      suggested: ["What's my biggest risk?", "Summarize my progress"],
    };
  }
  if (q.includes("next") || q.includes("first") || q.includes("do") || q.includes("start")) {
    const nextMap: Record<StageKey, string> = {
      understand: "Answer or skip a discovery prompt and click 'Confirm context & explore'.",
      explore: "Shortlist 1–2 approaches that fit your constraints, then proceed to Challenge.",
      challenge: "Review the weakest high-importance assumption and run a quick validation step.",
      decide: "Weigh trade-offs across your criteria and confirm your own decision.",
      execute: "Start with the First Next Action banner and track each task's status.",
    };
    return {
      reply: `From ${stage.charAt(0).toUpperCase() + stage.slice(1)}: ${nextMap[stage]}`,
      suggested: ["What's my biggest risk?", "Summarize my progress"],
    };
  }
  return {
    reply: `Session: "${title}" (${stage}).${objective ? ` Objective: ${objective}.` : ""} ${project.counts.options} option(s), ${project.counts.decisions} decision(s), ${project.counts.execution_items} execution item(s). Ask about risks, trade-offs, or your next step.`,
    suggested: ["What's my biggest risk?", "What should I do first?"],
  };
}

export interface AICopilotPaneProps {
  project: ProjectDetail;
  activeStage: StageKey;
  aiProvider: "openai" | "demo";
  copilotEvent: CopilotEvent | null;
  onOpenThinkingMap: () => void;
  onCollapse: () => void;
  className?: string;
}

export function AICopilotPane({
  project,
  activeStage,
  aiProvider,
  copilotEvent,
  onOpenThinkingMap,
  onCollapse,
  className,
}: AICopilotPaneProps) {
  const [tab, setTab] = useState<"chat" | "snapshot">("chat");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      role: "assistant",
      text: `This is your live AI copilot for "${project.title.replace(/^\[Sample\]\s*/i, "")}". When you finish a stage in the center, new options, challenges, and tasks pop in from here. Ask me anything mid-flow, or switch to Snapshot above to see your original prompt and saved counts.`,
      meta: aiProvider === "openai" ? "OpenAI live" : "Demo AI · Grounded",
    },
  ]);
  const [suggestions, setSuggestions] = useState<string[]>(DEFAULT_PROMPTS[activeStage]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [statusPulse, setStatusPulse] = useState<string | null>(null);
  const lastEventIdRef = useRef<number>(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSuggestions(DEFAULT_PROMPTS[activeStage]);
  }, [activeStage]);

  useEffect(() => {
    if (!copilotEvent || copilotEvent.id === lastEventIdRef.current) {
      return;
    }
    lastEventIdRef.current = copilotEvent.id;
    setTab("chat");
    if (copilotEvent.thinking) {
      setStatusPulse(copilotEvent.text);
    } else {
      setStatusPulse(null);
      setMessages((prev) => [
        ...prev,
        {
          id: `evt-${copilotEvent.id}`,
          role: "assistant",
          text: copilotEvent.text,
          meta: `← Sent to ${copilotEvent.stage.charAt(0).toUpperCase() + copilotEvent.stage.slice(1)}`,
        },
      ]);
    }
  }, [copilotEvent]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (typeof el.scrollTo === "function") {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: "smooth",
      });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, sending, statusPulse]);

  async function sendMessage(text: string) {
    const cleaned = text.trim();
    if (!cleaned || sending) {
      return;
    }
    setDraft("");
    setTab("chat");
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: cleaned,
    };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);
    try {
      const res = await askProjectAssistant(project.id, {
        message: cleaned,
        active_stage: activeStage,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: res.reply,
          meta: res.is_demo_output ? "Demo AI · Grounded" : "OpenAI live",
        },
      ]);
      if (res.suggested_prompts.length > 0) {
        setSuggestions(res.suggested_prompts);
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 404) {
        const local = buildLocalFallbackReply(project, activeStage, cleaned);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: local.reply,
            meta: "Session context",
          },
        ]);
        setSuggestions(local.suggested);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: "assistant",
            text:
              err instanceof ApiClientError
                ? err.message
                : "Could not reach the assistant right now. Try again in a moment.",
            meta: "Error",
          },
        ]);
      }
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void sendMessage(draft);
  }

  return (
    <aside
      aria-label="Brainstorm AI Copilot"
      className={cn(
        "flex flex-col border-l border-border bg-surface text-ink-950",
        className,
      )}
    >
      {/* IDE Pane Header */}
      <div className="flex h-[56px] shrink-0 items-center justify-between gap-2 border-b border-border px-4">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-brand-100 text-brand-700">
            <Sparkles className="h-3.5 w-3.5" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <span className="truncate text-[13.5px] font-medium text-ink-950">Brainstorm AI</span>
          <span
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full",
              aiProvider === "openai" ? "bg-success" : "bg-warning",
            )}
            title={aiProvider === "openai" ? "OpenAI live" : "Demo AI mode"}
            aria-hidden="true"
          />
        </div>

        <div className="flex items-center gap-1">
          <div className="flex rounded-[8px] bg-subtle p-0.5 text-xs font-medium" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "chat"}
              title="Ask mid-flow questions grounded in this project"
              onClick={() => setTab("chat")}
              className={cn(
                "cursor-pointer rounded-[6px] px-2.5 py-1 transition-colors",
                tab === "chat"
                  ? "bg-surface text-ink-950 shadow-sm"
                  : "text-ink-500 hover:text-ink-950",
              )}
            >
              Chat
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "snapshot"}
              title="View your original prompt, objective, and saved item counts"
              onClick={() => setTab("snapshot")}
              className={cn(
                "cursor-pointer rounded-[6px] px-2.5 py-1 transition-colors",
                tab === "snapshot"
                  ? "bg-surface text-ink-950 shadow-sm"
                  : "text-ink-500 hover:text-ink-950",
              )}
            >
              Snapshot
            </button>
          </div>
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Hide AI Copilot"
            title="Hide AI Copilot"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[7px] text-ink-500 hover:bg-subtle hover:text-ink-950"
          >
            <PanelRightClose className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      {tab === "chat" ? (
        <>
          {/* Live scrollable conversation stream */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4"
            role="log"
            aria-live="polite"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "bs-ai-card-pop flex flex-col gap-1",
                  msg.role === "user" ? "items-end" : "items-start",
                )}
              >
                <div
                  className={cn(
                    "max-w-[92%] rounded-[12px] px-3.5 py-2.5 text-[13.5px] leading-relaxed",
                    msg.role === "user"
                      ? "bg-[#171417] text-[#faf8f7]"
                      : "border border-[#eae0e3] bg-subtle text-ink-950",
                  )}
                >
                  <div className="flex items-start gap-2">
                    {msg.role === "assistant" && (
                      <MessageSquareText
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700"
                        strokeWidth={1.85}
                        aria-hidden="true"
                      />
                    )}
                    {msg.role === "user" && (
                      <User
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#d8cfd3]"
                        strokeWidth={1.85}
                        aria-hidden="true"
                      />
                    )}
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                  </div>
                </div>
                {msg.meta && (
                  <span className="px-1 text-[11px] text-ink-500">{msg.meta}</span>
                )}
              </div>
            ))}

            {(sending || statusPulse) && (
              <div className="flex flex-col items-start gap-1">
                <div className="inline-flex max-w-[92%] items-center gap-2 rounded-[12px] border border-[#e3c9cf] bg-[#fbf6f7] px-3.5 py-2.5 text-[13px] text-ink-700">
                  <span className="flex items-center gap-1" aria-hidden="true">
                    <span className="bs-typing-dot h-1.5 w-1.5 rounded-full bg-brand-700" />
                    <span
                      className="bs-typing-dot h-1.5 w-1.5 rounded-full bg-brand-700"
                      style={{ animationDelay: "160ms" }}
                    />
                    <span
                      className="bs-typing-dot h-1.5 w-1.5 rounded-full bg-brand-700"
                      style={{ animationDelay: "320ms" }}
                    />
                  </span>
                  <span>{statusPulse ?? "Thinking from your project context..."}</span>
                </div>
              </div>
            )}
          </div>

          {/* Prompt chips + composer */}
          <div className="shrink-0 space-y-2.5 border-t border-border bg-canvas/70 px-3.5 py-3">
            {suggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {suggestions.slice(0, 3).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={sending}
                    onClick={() => void sendMessage(chip)}
                    className="dt-btn cursor-pointer rounded-full border border-border bg-surface px-2.5 py-1 text-[11.5px] font-medium text-ink-700 hover:border-[#c9b7bc] hover:text-brand-700 disabled:opacity-50"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} className="relative flex items-end gap-2">
              <textarea
                aria-label="Ask Brainstorm AI"
                rows={2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage(draft);
                  }
                }}
                placeholder="Ask a mid-flow question..."
                className="bs-input max-h-28 min-h-[46px] flex-1 resize-none py-2.5 pr-11 text-[13.5px]"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                aria-label="Send message to AI"
                className="dt-btn absolute right-2 bottom-2 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[7px] bg-brand-700 text-[#faf8f7] hover:bg-brand-900 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowUp className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </form>
            <p className="flex items-center justify-between text-[11px] text-ink-500">
              <span>Enter to send · Shift+Enter for new line</span>
              <Badge tone={aiProvider === "openai" ? "brand" : "warning"}>
                {aiProvider === "openai" ? "OpenAI" : "Demo AI"}
              </Badge>
            </p>
          </div>
        </>
      ) : (
        /* Snapshot tab inside the same right pane */
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <p className="text-[12px] leading-relaxed text-ink-500">
            Quick summary of what you started with and what is saved across all five stages.
          </p>
          <div className="rounded-[12px] bg-subtle p-3.5">
            <p className="text-[11px] font-medium text-ink-500">Original prompt</p>
            <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-ink-700">
              {project.original_prompt}
            </p>
          </div>

          <dl className="space-y-2.5 border-t border-border pt-3 text-[13px]">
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
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" strokeWidth={2} aria-hidden="true" />
                    Confirmed
                  </>
                ) : (
                  "Draft"
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-ink-500">Options explored</dt>
              <dd className="tabular-nums font-medium text-ink-950">{project.counts.options}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-ink-500">Confirmed decisions</dt>
              <dd className="tabular-nums font-medium text-ink-950">{project.counts.decisions}</dd>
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
            onClick={onOpenThinkingMap}
            className="w-full"
          >
            <MapIcon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            Open Thinking Map
          </Button>
        </div>
      )}
    </aside>
  );
}
