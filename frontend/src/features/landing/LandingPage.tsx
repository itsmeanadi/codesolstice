import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";

import { useAuth } from "../../app/providers/AuthProvider";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { ApiClientError } from "../../lib/api/client";

const STEPS = [
  { num: "1", title: "Understand", body: "Clarify goals, constraints, and what is still unknown." },
  { num: "2", title: "Explore", body: "Review 3–5 genuinely different directions before committing." },
  { num: "3", title: "Challenge", body: "Inspect assumptions, evidence gaps, risks, and counterarguments." },
  { num: "4", title: "Decide", body: "Compare alternatives against your criteria and confirm a choice." },
  { num: "5", title: "Execute", body: "Turn your confirmed decision into milestones, tasks, and open questions." },
] as const;

export function LandingPage() {
  const { user, loading, demoMode, login, register, loginDemo } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && user) {
    return <Navigate to="/projects" replace />;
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
      navigate("/projects", { replace: true });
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

  async function handleDemo() {
    setError(null);
    setDemoLoading(true);
    try {
      await loginDemo();
      navigate("/projects", { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Demo login is unavailable right now.",
      );
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink-950">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-brand-700 text-sm font-semibold text-surface"
              aria-hidden="true"
            >
              B
            </span>
            <span className="text-base font-semibold tracking-tight text-ink-950">Brainstorm</span>
          </div>
          <span className="hidden text-xs text-ink-500 sm:inline">
            You stay in control of every decision.
          </span>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1100px] grid-cols-1 gap-10 overflow-x-hidden px-4 py-10 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start lg:gap-12 lg:py-16">
        <section className="min-w-0">
          <p className="text-sm font-medium text-brand-700">Think, Don&apos;t Just Ask</p>
          <h1
            className="mt-3 text-3xl leading-[1.12] tracking-tight text-ink-950 sm:text-5xl"
            style={{ fontFamily: "var(--font-editorial)" }}
          >
            Not another AI that solves the problem for you.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-700 sm:mt-5">
            Brainstorm is a structured thinking workspace. It asks focused questions before
            suggesting directions, tests assumptions alongside trade-offs, and turns the path you
            choose into an actionable plan.
          </p>

          <ol className="mt-8 divide-y divide-border border-t border-b border-border sm:mt-10">
            {STEPS.map((step) => (
              <li key={step.num} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-3 py-3.5">
                <span className="text-sm font-semibold text-brand-700">{step.num}</span>
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-ink-950 sm:inline">
                    {step.title}
                  </span>
                  <span className="block text-sm text-ink-700 sm:ml-2 sm:inline">{step.body}</span>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="auth-heading" className="min-w-0">
          <Card className="p-7">
            <div className="flex items-center justify-between gap-2">
              <h2 id="auth-heading" className="text-xl font-semibold text-ink-950">
                {mode === "login" ? "Sign in" : "Create account"}
              </h2>
              {demoMode && <Badge tone="warning">Local demo ready</Badge>}
            </div>
            <p className="mt-1 text-sm text-ink-700">
              {mode === "login"
                ? "Continue your saved thinking sessions."
                : "A rough idea is enough to begin."}
            </p>

            <div className="mt-5 flex rounded-[10px] border border-border bg-canvas p-1" role="tablist">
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
                    : "text-ink-700 hover:text-ink-950"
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
                    : "text-ink-700 hover:text-ink-950"
                }`}
              >
                Create account
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4" noValidate>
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
                    className="mt-1.5 w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 placeholder:text-ink-500 focus:border-brand-600 focus:outline-none"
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
                  className="mt-1.5 w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 placeholder:text-ink-500 focus:border-brand-600 focus:outline-none"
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
                  className="mt-1.5 w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 placeholder:text-ink-500 focus:border-brand-600 focus:outline-none"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-[10px] border border-danger/30 bg-rose-50 px-3 py-2 text-sm text-danger"
                >
                  {error}
                </div>
              )}

              <Button type="submit" size="lg" loading={submitting} className="w-full">
                {mode === "login" ? "Start thinking" : "Create account"}
              </Button>
            </form>

            {demoMode && (
              <div className="mt-5 border-t border-border pt-5">
                <p className="text-xs text-ink-500">
                  Local development demo mode is enabled. Demo sessions use a clearly labelled
                  local account and deterministic sample AI responses when no OpenAI key is set.
                </p>
                <Button
                  variant="secondary"
                  loading={demoLoading}
                  onClick={() => void handleDemo()}
                  className="mt-3 w-full"
                >
                  Enter demo workspace
                </Button>
              </div>
            )}
          </Card>
        </section>
      </main>
    </div>
  );
}
