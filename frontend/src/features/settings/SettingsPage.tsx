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
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-[32px] leading-tight tracking-tight text-ink-950 sm:text-[38px]">
          Account &amp; auth
        </h1>
        <p className="mt-1.5 text-sm text-ink-500">
          Session status, AI provider mode, and authentication technology used in Brainstorm.
        </p>
      </div>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg text-ink-950">{user?.display_name}</h2>
            <p className="font-mono text-xs text-ink-500">{user?.email}</p>
          </div>
          <div className="flex gap-2">
            {user?.is_demo && <Badge tone="warning">Demo session · auth skipped</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-3 border-t border-border pt-4">
          <Button variant="secondary" loading={loggingOut} onClick={() => void handleLogout()}>
            {user?.is_demo ? "Exit demo & test real sign-in" : "Sign out"}
          </Button>
        </div>
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center gap-2 font-mono text-xs text-brand-700">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Authentication stack
        </div>
        <p className="text-sm text-ink-700">
          Sign-in is skippable in demo mode so judges can explore immediately. Underneath, the
          backend enforces the full authentication stack below:
        </p>
        <dl className="divide-y divide-border border-t border-b border-border text-sm">
          {AUTH_TECH_STACK.map((row) => (
            <div key={row.label} className="grid gap-1 py-2.5 sm:grid-cols-[160px_1fr]">
              <dt className="font-mono text-xs text-ink-500">{row.label}</dt>
              <dd className="text-ink-950">{row.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg text-ink-950">AI provider mode</h2>
          <Badge tone={aiProvider === "openai" ? "brand" : "warning"}>
            {aiProvider === "openai" ? "OpenAI (server-side)" : "Deterministic demo AI"}
          </Badge>
        </div>
        <p className="text-sm text-ink-700">
          {aiProvider === "openai"
            ? "AI requests run on the FastAPI backend using the configured OpenAI key. Keys are never exposed to the browser."
            : "No OpenAI key is configured on the server. Outputs are generated deterministically and clearly marked as Demo AI."}
        </p>
      </Card>

      <Card className="space-y-3 border-danger/35">
        <h2 className="text-lg text-danger">Delete account and data</h2>
        <p className="text-sm text-ink-700">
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
              className="mt-1.5 w-full rounded-[10px] border border-border bg-canvas px-3 py-2 text-sm text-ink-950 focus:border-brand-700 focus:outline-none"
            />
          </div>
        )}
        {deleteError && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {deleteError}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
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
