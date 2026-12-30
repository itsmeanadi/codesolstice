import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ChevronRight,
  Lock,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";

import { useAuth } from "../../app/providers/AuthProvider";
import { BrandMark } from "../../components/ui/BrandMark";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { ApiClientError } from "../../lib/api/client";
import { createProject, listProjects } from "../../lib/api/projects";
import { InteractiveDemoStage, type DemoStageKey } from "./InteractiveDemoStage";
import { deriveTitleFromPrompt } from "./starterIdeas";

const WORKFLOW_STAGES = [
  { key: "understand", label: "Understand", note: "Clarify your goal" },
  { key: "explore", label: "Explore", note: "Compare 3–4 paths" },
  { key: "challenge", label: "Challenge", note: "Test weak spots" },
  { key: "decide", label: "Decide", note: "Confirm your choice" },
  { key: "execute", label: "Execute", note: "Plan next tasks" },
] as const;

const WORKFLOW_ROWS: readonly {
  key: DemoStageKey;
  num: string;
  title: string;
  body: string;
}[] = [
  {
    key: "understand",
    num: "01",
    title: "Understand your problem",
    body: "You answer short questions one at a time (or skip any you are unsure about). Brainstorm turns your notes into an editable summary of your goal, constraints, and unknowns.",
  },
  {
    key: "explore",
    num: "02",
    title: "Explore distinct options",
    body: "Get 3 to 4 different approaches with clear reasoning, benefits, trade-offs, and prerequisites. Shortlist your favorites, edit wording, or set weak fits aside.",
  },
  {
    key: "challenge",
    num: "03",
    title: "Challenge weak spots",
    body: "See hidden assumptions, risks, missing evidence, and direct counterarguments. High-importance assumptions come with a quick test you can run before building.",
  },
  {
    key: "decide",
    num: "04",
    title: "Decide with clear trade-offs",
    body: "Compare up to 3 options side by side against criteria you pick, plus best, base, and worst outcomes. Nothing is finalized until you click confirm.",
  },
  {
    key: "execute",
    num: "05",
    title: "Execute your plan",
    body: "Turn your confirmed choice into milestones, tasks, dependencies, and one clear first step. Track progress and export the entire journey as Markdown.",
  },
] as const;

const AUTH_STACK_ROWS = [
  {
    label: "Password hashing",
    value: "Argon2id via argon2-cffi with timing equalization",
  },
  {
    label: "Session cookies",
    value: "HMAC-SHA256 signed, HttpOnly, SameSite=Lax, Secure",
  },
  {
    label: "CSRF defense",
    value: "Double-submit cookie verified via X-CSRF-Token header",
  },
  {
    label: "API isolation",
    value: "FastAPI, Pydantic v2, strict per-user ownership queries",
  },
  {
    label: "Database",
    value: "PostgreSQL 18 on Render, SQLAlchemy 2.x, Alembic",
  },
  {
    label: "Edge routing",
    value: "React 19, Vite, Vercel same-origin /api/* rewrites",
  },
  {
    label: "AI orchestration",
    value: "OpenAI JSON schema mode with deterministic demo mode",
  },
] as const;

const HIGHLIGHT_WORDS = [
  { text: "Instant", accent: false },
  { text: "answers", accent: false },
  { text: "skip", accent: false },
  { text: "the", accent: false },
  { text: "thinking.", accent: false },
  { text: "Brainstorm", accent: true },
  { text: "asks", accent: false },
  { text: "what", accent: false },
  { text: "is", accent: false },
  { text: "missing,", accent: false },
  { text: "tests", accent: false },
  { text: "assumptions,", accent: false },
  { text: "compares", accent: false },
  { text: "trade-offs,", accent: false },
  { text: "and", accent: false },
  { text: "keeps", accent: false },
  { text: "every", accent: false },
  { text: "decision", accent: true },
  { text: "yours.", accent: false },
] as const;

function useScrollProgress(ref: React.RefObject<HTMLElement | null>) {
  const [progress, setProgress] = useState(1);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setProgress(1);
      return;
    }

    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const start = vh * 0.85;
      const end = vh * 0.25;
      const raw = (start - rect.top) / (start - end);
      setProgress(Math.max(0, Math.min(1, raw)));
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ref]);

  return progress;
}

export function LandingPage() {
  const { user, demoMode, aiProvider, login, register, loginDemo } = useAuth();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [realLoading, setRealLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [quickStartLoading, setQuickStartLoading] = useState(false);
  const [previewStage, setPreviewStage] = useState<DemoStageKey>("understand");
  const [error, setError] = useState<string | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);

  const statementRef = useRef<HTMLElement>(null);
  const securityRef = useRef<HTMLElement>(null);
  const quickStartInputRef = useRef<HTMLInputElement>(null);
  const statementProgress = useScrollProgress(statementRef);
  const securityProgress = useScrollProgress(securityRef);

  const anyEntryLoading = realLoading || demoLoading || quickStartLoading;

  async function ensureSession() {
    if (!user) {
      await loginDemo();
    }
  }

  async function handleStartRealSession() {
    setDemoError(null);
    setError(null);
    setRealLoading(true);
    try {
      await ensureSession();
      setAuthOpen(false);
      navigate("/projects?new=1");
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Workspace is unavailable right now. Retry in a moment.";
      setDemoError(msg);
      setError(msg);
    } finally {
      setRealLoading(false);
    }
  }

  async function handleQuickStartIdea(prompt: string, title?: string) {
    setDemoError(null);
    setError(null);
    setQuickStartLoading(true);
    try {
      await ensureSession();
      const created = await createProject({
        title: title?.trim() || deriveTitleFromPrompt(prompt),
        original_prompt: prompt.trim(),
      });
      setAuthOpen(false);
      navigate(`/projects/${created.id}`);
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Could not start your session right now. Retry in a moment.";
      setDemoError(msg);
      setError(msg);
    } finally {
      setQuickStartLoading(false);
    }
  }

  function jumpToDemoStage(stage: DemoStageKey) {
    setPreviewStage(stage);
    document.getElementById("demo")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function handleExploreDemo() {
    setDemoError(null);
    setError(null);
    setDemoLoading(true);
    try {
      await ensureSession();
      const projects = await listProjects();
      const sample = projects.find((p) =>
        p.title.trim().toLowerCase().startsWith("[sample]"),
      );
      setAuthOpen(false);
      navigate(sample ? `/projects/${sample.id}` : "/projects");
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : "Sample demo is unavailable right now. Retry in a moment.";
      setDemoError(msg);
      setError(msg);
    } finally {
      setDemoLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (mode === "register" && displayName.trim().length < 1) {
      setError("Enter your name to create an account.");
      return;
    }
    if (password.length < (mode === "register" ? 8 : 1)) {
      setError(
        mode === "register"
          ? "Use a password of at least 8 characters."
          : "Enter your password.",
      );
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "login") {
        await login({ email: email.trim(), password });
      } else {
        await register({
          email: email.trim(),
          password,
          display_name: displayName.trim(),
        });
      }
      setAuthOpen(false);
      navigate("/projects");
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to sign in right now. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const primaryLabel = "Start real session";

  const renderPrimaryButton = (size: "md" | "lg" = "lg", withArrow = true, inverse = false) =>
    user || demoMode ? (
      <Button
        variant={inverse ? "inverse" : "primary"}
        size={size}
        loading={realLoading}
        disabled={anyEntryLoading && !realLoading}
        onClick={() => void handleStartRealSession()}
        className="w-full sm:w-auto"
      >
        {primaryLabel}
        {withArrow && <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
      </Button>
    ) : (
      <Button
        variant={inverse ? "inverse" : "primary"}
        size={size}
        onClick={() => setAuthOpen(true)}
        className="w-full sm:w-auto"
      >
        Sign in with email
        {withArrow && <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
      </Button>
    );

  return (
    <div className="min-h-screen bg-canvas text-ink-950">
      <a className="skip-link" href="#top">
        Skip to content
      </a>

      {/* Fixed opaque porcelain top navigation */}
      <header className="fixed inset-x-0 top-0 z-30 h-[72px] border-b border-border bg-canvas/95 backdrop-blur-sm">
        <div className="dt-wrap grid h-full grid-cols-[auto_1fr_auto] items-center gap-6">
          <a href="#top" className="flex items-center gap-2.5 text-ink-950">
            <BrandMark className="h-6 w-6 shrink-0" />
            <span
              className="text-[20px] tracking-tight"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Brainstorm
            </span>
          </a>

          <nav aria-label="Page sections" className="hidden items-center justify-center gap-8 md:flex">
            <a
              href="#demo"
              className="dt-nav-link text-[14.5px] font-medium text-ink-700 hover:text-ink-950"
            >
              Demo
            </a>
            <a
              href="#workflow"
              className="dt-nav-link text-[14.5px] font-medium text-ink-700 hover:text-ink-950"
            >
              Workflow
            </a>
            <a
              href="#security"
              className="dt-nav-link text-[14.5px] font-medium text-ink-700 hover:text-ink-950"
            >
              Security
            </a>
            <a
              href="#stack"
              className="dt-nav-link text-[14.5px] font-medium text-ink-700 hover:text-ink-950"
            >
              Stack
            </a>
          </nav>

          <div className="hidden items-center justify-end gap-4 sm:flex">
            {user ? (
              <button
                type="button"
                onClick={() => navigate("/settings")}
                className="dt-nav-link cursor-pointer text-[14px] font-medium text-ink-500 hover:text-ink-950"
              >
                {user.is_demo ? "Demo session" : user.display_name}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                  setAuthOpen(true);
                }}
                className="dt-nav-link cursor-pointer text-[14.5px] font-medium text-ink-700 hover:text-ink-950"
              >
                Sign in
              </button>
            )}
            {renderPrimaryButton("md", false)}
          </div>

          <div className="flex justify-end sm:hidden">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-surface text-ink-950"
            >
              <Menu className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile full-screen nav sheet */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="fixed inset-0 z-50 flex flex-col bg-canvas p-6 sm:hidden"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-6 w-6" />
              <span className="text-[20px]" style={{ fontFamily: "var(--font-display)" }}>
                Brainstorm
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-surface"
            >
              <X className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
          <nav className="mt-10 flex flex-col divide-y divide-border text-lg">
            <a href="#demo" onClick={() => setMenuOpen(false)} className="py-4 text-ink-950">
              Demo
            </a>
            <a href="#workflow" onClick={() => setMenuOpen(false)} className="py-4 text-ink-950">
              Workflow
            </a>
            <a href="#security" onClick={() => setMenuOpen(false)} className="py-4 text-ink-950">
              Security
            </a>
            <a href="#stack" onClick={() => setMenuOpen(false)} className="py-4 text-ink-950">
              Stack
            </a>
          </nav>
          <div className="mt-auto space-y-3">
            {renderPrimaryButton("lg", true)}
            {(user || demoMode) && (
              <Button
                variant="secondary"
                size="lg"
                loading={demoLoading}
                disabled={anyEntryLoading && !demoLoading}
                onClick={() => {
                  setMenuOpen(false);
                  void handleExploreDemo();
                }}
                className="w-full"
              >
                Explore sample demo
              </Button>
            )}
            {!user && (
              <Button
                variant="ghost"
                size="lg"
                onClick={() => {
                  setMenuOpen(false);
                  setAuthOpen(true);
                }}
                className="w-full"
              >
                Sign in with email
              </Button>
            )}
          </div>
        </div>
      )}

      <main id="top">
        {/* Screen 1: Strong value-prop hero + inline 5-stage preview + larger workspace preview */}
        <section className="flex flex-col pt-[96px] pb-6 sm:pt-[108px] lg:pt-[110px] lg:pb-0">
          <div className="dt-wrap flex flex-col items-center">
            <div className="flex max-w-[980px] flex-col items-center text-center">
              <h1
                className="dt-enter max-w-[24ch] text-[34px] leading-[1.06] tracking-[-0.035em] text-ink-950 sm:text-[50px] lg:text-[60px]"
                style={{ fontFamily: "var(--font-display)" }}
              >
                AI thinking workspace that challenges your plan
              </h1>

              <p className="dt-enter-d1 mt-4 max-w-[58ch] text-[15.5px] leading-[1.58] text-ink-500 sm:text-[17.5px]">
                Describe a rough idea or decision. Brainstorm asks clarifying questions, generates
                distinct approaches, tests weak assumptions, and turns your choice into a clear
                task plan.
              </p>

              {/* Interactive 5-stage journey preview pills */}
              <ol
                aria-label="Five-stage workflow"
                className="dt-enter-d1 mt-5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2 text-[13px] font-medium text-ink-700"
              >
                {WORKFLOW_STAGES.map((stage, idx) => {
                  const isActive = previewStage === stage.key;
                  return (
                    <li key={stage.key} className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => jumpToDemoStage(stage.key)}
                        aria-pressed={isActive}
                        className={`cursor-pointer rounded-full px-2.5 py-1 transition-colors ${
                          isActive
                            ? "bg-brand-100 text-brand-700"
                            : "bg-subtle text-ink-700 hover:bg-brand-100/60 hover:text-brand-700"
                        }`}
                      >
                        {stage.label}
                      </button>
                      {idx < WORKFLOW_STAGES.length - 1 && (
                        <ChevronRight
                          className="h-3.5 w-3.5 shrink-0 text-[#b4a5aa]"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      )}
                    </li>
                  );
                })}
              </ol>

              {/* Dual start options: Real session (no login) vs pre-filled Sample Demo */}
              <div className="dt-enter-d2 mt-6 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
                {renderPrimaryButton("lg", true)}
                {user || demoMode ? (
                  <Button
                    variant="secondary"
                    size="lg"
                    loading={demoLoading}
                    disabled={anyEntryLoading && !demoLoading}
                    onClick={() => void handleExploreDemo()}
                    className="w-full sm:w-auto"
                  >
                    Explore sample demo
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={() => {
                      setMode("login");
                      setError(null);
                      setAuthOpen(true);
                    }}
                    className="w-full sm:w-auto"
                  >
                    Sign in with email
                  </Button>
                )}
              </div>

              {(demoMode || user) && (
                <p className="dt-enter-d2 mt-3 max-w-[64ch] text-[12.5px] text-ink-500">
                  No sign-up needed. Click through the live preview below, type your own idea to
                  jump straight into Stage 1, or open the finished sample walkthrough.
                  {aiProvider === "demo"
                    ? " Server AI runs in Demo AI mode (structured local responses)."
                    : " Live OpenAI is active on the server."}
                </p>
              )}

              {demoError && (
                <p role="alert" className="mt-3 text-sm text-danger">
                  {demoError}
                </p>
              )}
            </div>

            {/* Interactive 5-stage demo + inline quick-start */}
            <InteractiveDemoStage
              activeStage={previewStage}
              onSelectStage={setPreviewStage}
              canQuickStart={Boolean(user || demoMode)}
              quickStartLoading={quickStartLoading}
              demoLoading={demoLoading}
              anyLoading={anyEntryLoading}
              quickStartError={demoError}
              quickStartInputRef={quickStartInputRef}
              onQuickStart={handleQuickStartIdea}
              onOpenFullDemo={handleExploreDemo}
              onOpenAuth={() => {
                setMode("login");
                setError(null);
                setAuthOpen(true);
              }}
            />
          </div>
        </section>

        {/* Screen 2: word-highlight scroll moment on warm porcelain */}
        <section
          ref={statementRef}
          aria-label="Core thesis"
          className="flex min-h-[min(74svh,660px)] items-center bg-canvas py-24"
        >
          <div className="dt-wrap">
            <p
              className="max-w-[20ch] text-[34px] leading-[1.12] tracking-[-0.03em] sm:text-[50px] lg:text-[60px]"
              style={{ fontFamily: "var(--font-display)" }}
            >
              {HIGHLIGHT_WORDS.map((word, idx) => {
                const threshold = idx / HIGHLIGHT_WORDS.length;
                const lit = statementProgress >= threshold;
                const color = lit
                  ? word.accent
                    ? "#7f1830"
                    : "#171417"
                  : "#b8afb3";
                return (
                  <span key={idx} className="transition-colors duration-200" style={{ color }}>
                    {word.text}{" "}
                  </span>
                );
              })}
            </p>
          </div>
        </section>

        {/* Screen 3: Clean ruled workflow list on crisp white paper */}
        <section id="workflow" className="border-t border-border bg-surface py-24 lg:py-28">
          <div className="dt-wrap">
            <div className="max-w-2xl">
              <h2 className="text-[32px] leading-[1.08] text-ink-950 sm:text-[46px]">
                Five stages from rough idea to plan.{" "}
                <span className="text-ink-500">You confirm each turn.</span>
              </h2>
            </div>

            <div
              className="relative mt-10 hidden h-[2px] w-full overflow-hidden rounded bg-[#eee6e8] md:block"
              aria-hidden="true"
            >
              <div className="dt-pulse-dot h-full w-1/4 bg-brand-700" />
            </div>

            <ol className="mt-8 divide-y divide-border border-t border-b border-border">
              {WORKFLOW_ROWS.map((stage) => (
                <li
                  key={stage.num}
                  className="grid gap-2 py-6 sm:grid-cols-[56px_260px_1fr_auto] sm:items-baseline sm:gap-6"
                >
                  <span className="tabular-nums text-sm font-medium text-brand-700">
                    {stage.num}
                  </span>
                  <h3 className="text-[22px] leading-snug text-ink-950">{stage.title}</h3>
                  <p className="max-w-[60ch] text-[15.5px] leading-relaxed text-ink-700">
                    {stage.body}
                  </p>
                  <button
                    type="button"
                    onClick={() => jumpToDemoStage(stage.key)}
                    className="inline-flex w-fit cursor-pointer items-center gap-1 text-xs font-medium text-brand-700 transition-colors hover:text-brand-900"
                  >
                    Preview
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>

            {(user || demoMode) && (
              <div className="mt-8 flex flex-col justify-between gap-4 rounded-[14px] border border-border bg-canvas px-5 py-4 sm:flex-row sm:items-center">
                <p className="text-[14.5px] text-ink-700">
                  <span className="font-medium text-ink-950">Ready to try it?</span> Jump straight
                  into Stage 1 with your own idea or explore the finished example.
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  {renderPrimaryButton("md", true)}
                  <Button
                    variant="secondary"
                    size="md"
                    loading={demoLoading}
                    disabled={anyEntryLoading && !demoLoading}
                    onClick={() => void handleExploreDemo()}
                  >
                    Explore sample demo
                  </Button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Screen 4: Deliberate dark ink editorial band — Auth & Tech Stack Transparency */}
        <section
          id="security"
          ref={securityRef}
          className="relative overflow-hidden bg-[#171417] py-24 text-[#faf8f7] lg:py-28"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left bg-[#e6a3b0] transition-transform duration-150"
            style={{ transform: `scaleX(${Math.max(0.06, securityProgress)})` }}
          />

          <div className="dt-wrap">
            <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
              <div>
                <h2 className="text-[32px] leading-[1.08] text-[#faf8f7] sm:text-[44px]">
                  Skip login to try it. Real auth stays enabled underneath.
                </h2>
                <p className="mt-4 max-w-[46ch] text-[15.5px] leading-[1.65] text-[#d0c7cb]">
                  Start real session and Explore sample demo bypass the login screen so you can
                  test the full workspace in one click. Email sign-up, Argon2id password hashing,
                  HttpOnly cookies, CSRF checks, and per-user PostgreSQL isolation still run on
                  the backend.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  {renderPrimaryButton("lg", true, true)}
                  {!user && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode("register");
                        setError(null);
                        setAuthOpen(true);
                      }}
                      className="dt-btn inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-[8px] border border-[#4f464b] bg-transparent px-6 py-2.5 text-[15.5px] font-medium text-[#faf8f7] hover:border-[#7d7076] hover:bg-[#231f22]"
                    >
                      <Lock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      Test real sign-up
                    </button>
                  )}
                </div>
              </div>

              <dl id="stack" className="divide-y divide-[#2f292c] border-t border-b border-[#2f292c]">
                {AUTH_STACK_ROWS.map((row) => (
                  <div
                    key={row.label}
                    className="grid gap-1 py-4 sm:grid-cols-[170px_1fr] sm:items-baseline sm:gap-4"
                  >
                    <dt className="text-xs font-medium text-[#c2b8bd]">{row.label}</dt>
                    <dd className="font-mono text-[13px] text-[#faf8f7]">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>
      </main>

      {/* Close + Footer */}
      <footer className="border-t border-border bg-canvas py-20 lg:py-24">
        <div className="dt-wrap flex flex-col gap-14">
          <div className="flex flex-col justify-between gap-6 border-b border-border pb-14 lg:flex-row lg:items-end">
            <div>
              <h2 className="text-[34px] leading-[1.06] text-ink-950 sm:text-[50px]">
                Bring one rough idea.
              </h2>
              <p className="mt-3 max-w-lg text-[15.5px] text-ink-500">
                Click through the finished Campus Textbook Exchange example to see every stage,
                or start a blank session with your own idea.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">{renderPrimaryButton("lg", true)}</div>
          </div>

          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <div className="flex items-center gap-2.5">
                <BrandMark className="h-5 w-5" />
                <span
                  className="text-[19px] text-ink-950"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  Brainstorm
                </span>
              </div>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-500">
                A structured AI thinking partner that clarifies goals, compares options,
                challenges assumptions, and turns confirmed choices into practical plans. Built for
                CodeSolstice by Team Merge-Conflicts, IET DAVV.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-medium text-ink-500">Navigate</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-ink-700">
                <li>
                  <a href="#workflow" className="dt-nav-link hover:text-ink-950">
                    Workflow
                  </a>
                </li>
                <li>
                  <a href="#security" className="dt-nav-link hover:text-ink-950">
                    Auth architecture
                  </a>
                </li>
                <li>
                  <a href="#stack" className="dt-nav-link hover:text-ink-950">
                    Tech stack
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-medium text-ink-500">Project</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-ink-700">
                <li>
                  <a
                    href="https://github.com/itsmeanadi/codesolstice"
                    target="_blank"
                    rel="noreferrer"
                    className="dt-nav-link hover:text-ink-950"
                  >
                    GitHub repository
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      if (user) {
                        navigate("/projects");
                      } else {
                        setMode("login");
                        setAuthOpen(true);
                      }
                    }}
                    className="dt-nav-link cursor-pointer hover:text-ink-950"
                  >
                    {user ? "Projects dashboard" : "Email sign-in"}
                  </button>
                </li>
                <li>
                  <span className="text-ink-500">Team Merge-Conflicts · IET DAVV</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6 text-xs text-ink-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-700" strokeWidth={1.75} aria-hidden="true" />
              Argon2id · HttpOnly cookies · CSRF · PostgreSQL 18
            </span>
            <span>Brainstorm · CodeSolstice 2026</span>
          </div>
        </div>
      </footer>

      {/* Real Auth Dialog */}
      <Dialog
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        title={mode === "login" ? "Sign in with email" : "Create account"}
        description="Optional for trying the demo. Real accounts use Argon2id hashing, HttpOnly cookies, and CSRF tokens on PostgreSQL 18."
      >
        <div
          className="mb-5 flex rounded-[10px] border border-border bg-canvas p-1"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`flex-1 cursor-pointer rounded-[8px] px-3 py-1.5 text-sm font-medium transition-colors ${
              mode === "login"
                ? "bg-surface text-ink-950 shadow-sm"
                : "text-ink-500 hover:text-ink-950"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "register"}
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`flex-1 cursor-pointer rounded-[8px] px-3 py-1.5 text-sm font-medium transition-colors ${
              mode === "register"
                ? "bg-surface text-ink-950 shadow-sm"
                : "text-ink-500 hover:text-ink-950"
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          {mode === "register" && (
            <div>
              <label htmlFor="display-name" className="block text-sm font-medium text-ink-950">
                Name
              </label>
              <input
                id="display-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Anadi Sharma"
                className="bs-input mt-1.5"
              />
            </div>
          )}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-ink-950">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="bs-input mt-1.5"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-ink-950">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
              className="bs-input mt-1.5"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-[8px] border border-[#ecc2cb] bg-[#fbecef] px-3.5 py-2 text-sm text-danger"
            >
              {error}
            </div>
          )}

          <Button type="submit" size="lg" loading={submitting} className="w-full">
            {mode === "login" ? "Sign in" : "Create account"}
          </Button>
        </form>

        {demoMode && (
          <div className="mt-5 space-y-2.5 border-t border-border pt-4">
            <Button
              variant="secondary"
              loading={realLoading}
              disabled={anyEntryLoading && !realLoading}
              onClick={() => void handleStartRealSession()}
              className="w-full"
            >
              Skip sign-in and start real session
            </Button>
            <Button
              variant="ghost"
              loading={demoLoading}
              disabled={anyEntryLoading && !demoLoading}
              onClick={() => void handleExploreDemo()}
              className="w-full"
            >
              Explore pre-filled sample demo
            </Button>
          </div>
        )}
      </Dialog>
    </div>
  );
}
