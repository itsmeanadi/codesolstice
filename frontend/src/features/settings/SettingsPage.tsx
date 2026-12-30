import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck } from "lucide-react";

import { useAuth } from "../../app/providers/AuthProvider";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { useToast } from "../../components/ui/Toast";
import { ApiClientError } from "../../lib/api/client";

const AUTH_TECH_STACK = [
  { label: "Password hashing", value: "Argon2id (argon2-cffi) with timing equalization" },
  { label: "Session cookie", value: "HMAC-SHA256 signed, HttpOnly, SameSite=Lax, Secure" },
  { label: "CSRF protection", value: "Double-submit cookie verified via X-CSRF-Token" },
  { label: "Authorization", value: "Strict per-user ownership queries on PostgreSQL 18" },
  { label: "Rate limiting", value: "In-process sliding window on auth and AI routes" },
] as const;

export function SettingsPage() {
  const { user, aiProvider, logout, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [loggingOut, setLoggingOut] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      navigate("/", { replace: true });
    } catch (err) {
      pushToast(err instanceof ApiClientError ? err.message : "Could not sign out.", "error");
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleteError(null);
    setDeleting(true);
    try {
      await deleteAccount(user?.is_demo ? undefined : password);
      pushToast("Account deleted", "success");
      navigate("/", { replace: true });
    } catch (err) {
      setDeleteError(
        err instanceof ApiClientError ? err.message : "Could not delete account.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-[32px] leading-tight tracking-tight text-ink-950 sm:text-[38px]">
          Account &amp; auth
        </h1>
        <p className="mt-1.5 text-[15px] text-ink-500">
          Check your current session, see which AI mode is running, and inspect the authentication
          stack behind Brainstorm.
        </p>
      </div>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-[20px] text-ink-950">{user?.display_name}</h2>
            <p className="mt-0.5 font-mono text-xs text-ink-500">{user?.email}</p>
          </div>
          {user?.is_demo && <Badge tone="warning">Demo session · auth skipped</Badge>}
        </div>
        <div className="flex flex-wrap gap-3 border-t border-border pt-4">
          <Button variant="secondary" loading={loggingOut} onClick={() => void handleLogout()}>
            {user?.is_demo ? "Exit demo & test real sign-in" : "Sign out"}
          </Button>
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-medium text-brand-700">
          <ShieldCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Authentication stack
        </div>
        <p className="text-[14.5px] leading-relaxed text-ink-700">
          Login is skipped in demo mode so you can explore right away. Click the button above if
          you want to return home and test the real email sign-up flow. On the backend, every
          route runs the stack below:
        </p>
        <dl className="divide-y divide-border border-t border-b border-border text-sm">
          {AUTH_TECH_STACK.map((row) => (
            <div key={row.label} className="grid gap-1 py-3 sm:grid-cols-[170px_1fr]">
              <dt className="font-mono text-xs text-ink-500">{row.label}</dt>
              <dd className="text-ink-950">{row.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[19px] text-ink-950">AI provider mode</h2>
          <Badge tone={aiProvider === "openai" ? "brand" : "warning"}>
            {aiProvider === "openai" ? "OpenAI (server-side)" : "Deterministic demo AI"}
          </Badge>
        </div>
        <p className="text-[14.5px] leading-relaxed text-ink-700">
          {aiProvider === "openai"
            ? "AI requests run on the FastAPI backend using OpenAI. API keys stay strictly on the server and never reach your browser."
            : "No OpenAI key is set on the server right now. Every generated card and reply uses deterministic local Demo AI responses and is labeled Demo AI."}
        </p>
      </Card>

      <Card className="space-y-3 border-[#ecc2cb]">
        <h2 className="text-[19px] text-danger">Delete account and data</h2>
        <p className="text-[14.5px] text-ink-700">
          Permanently remove your profile along with all projects, options, decisions, and tasks.
        </p>
        <div>
          <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
            Delete account
          </Button>
        </div>
      </Card>

      <Dialog
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        title="Delete your account?"
        description="All saved projects and history will be permanently deleted."
      >
        {!user?.is_demo && (
          <div>
            <label htmlFor="delete-password" className="block text-sm font-medium text-ink-950">
              Confirm your password
            </label>
            <input
              id="delete-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bs-input mt-1.5"
            />
          </div>
        )}
        {deleteError && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {deleteError}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2.5">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={() => void handleDeleteAccount()}>
            Permanently delete
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
