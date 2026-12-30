import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Check,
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
import { listProjects } from "../../lib/api/projects";

const WORKFLOW_STAGES = [
  { key: "understand", label: "Understand", note: "Clarify context" },
  { key: "explore", label: "Explore", note: "Diverge on options" },
  { key: "challenge", label: "Challenge", note: "Stress-test risks" },
  { key: "decide", label: "Decide", note: "Confirm trade-offs" },
  { key: "execute", label: "Execute", note: "Plan next steps" },
] as const;

const WORKFLOW_ROWS = [
  {
    num: "01",
    title: "Understand context",
    body: "Asks one focused question at a time with Skip and Not sure options before producing an editable summary.",
  },
  {
    num: "02",
    title: "Explore directions",
    body: "Generates 3 to 4 distinct approaches with clear reasoning, benefits, trade-offs, and prerequisites.",
  },
  {
    num: "03",
    title: "Challenge assumptions",
    body: "Surfaces risks, evidence gaps, counterarguments, and practical validation tests before you commit.",
  },
  {
    num: "04",
    title: "Compare trade-offs",
    body: "Weighs up to 3 options against criteria you choose alongside qualitative best, base, and worst scenarios.",
  },
  {
    num: "05",
    title: "Plan execution",
    body: "Turns your confirmed decision into milestones, tasks, dependencies, open questions, and Markdown export.",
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
  const [error, setError] = useState<string | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);

  const statementRef = useRef<HTMLElement>(null);
  const securityRef = useRef<HTMLElement>(null);
  const statementProgress = useScrollProgress(statementRef);
  const securityProgress = useScrollProgress(securityRef);

  const anyEntryLoading = realLoading || demoLoading;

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
                Move from a rough idea to a confirmed decision and action plan — testing assumptions
                and trade-offs before you build.
              </p>

              {/* Inline 5-stage journey preview */}
              <ol
                aria-label="Five-stage workflow"
                className="dt-enter-d1 mt-5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2 text-[13px] font-medium text-ink-700"
              >
                {WORKFLOW_STAGES.map((stage, idx) => (
                  <li key={stage.key} className="inline-flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-1 ${
                        stage.key === "challenge"
                          ? "bg-brand-100 text-brand-700"
                          : "bg-subtle text-ink-700"
                      }`}
                    >
                      {stage.label}
                    </span>
                    {idx < WORKFLOW_STAGES.length - 1 && (
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 text-[#b4a5aa]"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    )}
                  </li>
                ))}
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
                  Neither option requires login. <span className="font-medium text-ink-700">Real session</span>{" "}
                  opens a fresh project with all five stages, editing, and Markdown export.{" "}
                  <span className="font-medium text-ink-700">Sample demo</span> opens the pre-filled
                  walkthrough.
                  {aiProvider === "demo"
                    ? " Server AI is currently in deterministic demo mode."
                    : " Live OpenAI is active on the server."}
                </p>
              )}

              {demoError && (
                <p role="alert" className="mt-3 text-sm text-danger">
                  {demoError}
                </p>
              )}
            </div>

            {/* Larger, more readable workspace preview */}
            <div
              role="img"
              aria-label="Preview of the Brainstorm five-stage workspace showing Campus Textbook Exchange"
              className="dt-enter-media dt-paper-stage mt-7 w-full overflow-hidden rounded-t-[20px] border-x border-t border-[#e2d9d6] px-3 pt-5 pb-6 sm:mt-8 sm:px-7 sm:pt-7 sm:pb-8 lg:px-10 lg:pt-8 lg:pb-10"
            >
              <div
                className="mx-auto grid max-w-[1060px] overflow-hidden rounded-[14px] border border-border bg-surface text-left md:grid-cols-[224px_1fr]"
                style={{ boxShadow: "0 16px 44px rgba(23, 20, 23, 0.09)" }}
              >
                <div className="hidden border-r border-border bg-[#fbf9f8] p-5 md:block">
                  <div className="flex items-center gap-2 text-[13.5px] font-medium text-ink-950">
                    <BrandMark className="h-4 w-4" />
                    <span>Brainstorm</span>
                  </div>
                  <p className="mt-5 text-[11px] font-medium text-ink-500">Sample walkthrough</p>
                  <p className="mt-0.5 truncate text-[13px] font-medium text-ink-950">
                    Campus Textbook Exchange
                  </p>
                  <ul className="mt-4 space-y-1 text-[13px]">
                    {[
                      { k: "1  Understand", done: true },
                      { k: "2  Explore", done: true },
                      { k: "3  Challenge", done: true },
                      { k: "4  Decide", active: true },
                      { k: "5  Execute", done: false },
                    ].map((s) => (
                      <li
                        key={s.k}
                        className={`flex items-center justify-between rounded-[8px] px-2.5 py-2 tabular-nums ${
                          s.active
                            ? "bg-brand-100 font-medium text-brand-700"
                            : s.done
                              ? "text-ink-950"
                              : "text-ink-500"
                        }`}
                      >
                        <span>{s.k}</span>
                        {s.done && (
                          <Check className="h-3.5 w-3.5 text-success" strokeWidth={2.25} aria-hidden="true" />
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-5 sm:p-7">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                    <div>
                      <p className="text-[12.5px] font-medium text-brand-700">
                        Stage 4 · Decide
                      </p>
                      <p className="mt-0.5 text-[17px] font-medium text-ink-950">
                        Compare approaches against your constraints
                      </p>
                      <p className="mt-1 text-[13px] text-ink-500">
                        Zero budget · 2 weeks before classes · 5 volunteer hrs/week
                      </p>
                    </div>
                    <span className="rounded-full border border-[#bddccd] bg-[#eaf4ef] px-3 py-1 text-xs font-medium text-success">
                      Confirmed decision
                    </span>
                  </div>

                  <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
                    <div className="rounded-[12px] border border-[#dfc0c7] bg-[#fbf6f7] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[14px] font-medium text-brand-700">
                          Concierge Swap Week
                        </p>
                        <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-medium text-brand-700">
                          Chosen
                        </span>
                      </div>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-700">
                        Launches in 48 hours at zero cost. Reveals real supply and handoff friction
                        before writing code.
                      </p>
                    </div>
                    <div className="rounded-[12px] border border-border bg-subtle p-4">
                      <p className="text-[14px] font-medium text-ink-950">Listing Web App</p>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-500">
                        Reusable across semesters, but carries high risk of an empty catalog inside
                        a two-week deadline.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 rounded-[12px] bg-subtle px-4 py-3.5">
                    <p className="text-[11.5px] font-medium text-ink-500">First next action</p>
                    <p className="mt-0.5 text-[13.5px] text-ink-950">
                      Share the 4-field listing form in 2 senior branch groups to gather the first
                      10 books before inviting freshmen.
                    </p>
                  </div>
                </div>
              </div>
            </div>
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
                  className="grid gap-2 py-6 sm:grid-cols-[56px_260px_1fr] sm:items-baseline sm:gap-6"
                >
                  <span className="tabular-nums text-sm font-medium text-brand-700">
                    {stage.num}
                  </span>
                  <h3 className="text-[22px] leading-snug text-ink-950">{stage.title}</h3>
                  <p className="max-w-[60ch] text-[15.5px] leading-relaxed text-ink-700">
                    {stage.body}
                  </p>
                </li>
              ))}
            </ol>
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
                  Auth is skippable here. The stack underneath is real.
                </h2>
                <p className="mt-4 max-w-[46ch] text-[15.5px] leading-[1.65] text-[#d0c7cb]">
                  Both Start real session and Explore sample demo skip the login form so judges can
                  jump straight in. Real email/password registration, HttpOnly cookies, CSRF
                  verification, and per-user PostgreSQL isolation remain active on the backend.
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
                Explore the pre-loaded Campus Textbook Exchange walkthrough or start a fresh
                session in one click.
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
        description="Real authentication backed by Argon2id hashing, signed HttpOnly cookies, and double-submit CSRF tokens on PostgreSQL 18."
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
