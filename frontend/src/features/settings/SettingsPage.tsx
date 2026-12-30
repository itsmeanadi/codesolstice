import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../../app/providers/AuthProvider";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Dialog } from "../../components/ui/Dialog";
import { useToast } from "../../components/ui/Toast";
import { ApiClientError } from "../../lib/api/client";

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
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-ink-950">
          Account &amp; settings
        </h1>
        <p className="mt-1 text-sm text-ink-700">
          Inspect your session details, AI mode, and stored data controls.
        </p>
      </div>

      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-ink-950">{user?.display_name}</h2>
            <p className="text-sm text-ink-700">{user?.email}</p>
          </div>
          {user?.is_demo && <Badge tone="warning">Demo account</Badge>}
        </div>
        <div className="border-t border-border pt-4">
          <Button variant="secondary" loading={loggingOut} onClick={() => void handleLogout()}>
            Sign out
          </Button>
        </div>
      </Card>

      <Card className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink-950">AI provider mode</h2>
          <Badge tone={aiProvider === "openai" ? "brand" : "warning"}>
            {aiProvider === "openai" ? "OpenAI (server-side)" : "Local demo mode"}
          </Badge>
        </div>
        <p className="text-sm text-ink-700">
          {aiProvider === "openai"
            ? "AI requests are executed on the backend using the configured OpenAI key. Keys are never exposed to the browser."
            : "No OpenAI API key is configured. Brainstorm runs deterministic local sample outputs and labels them clearly as demo mode."}
        </p>
      </Card>

      <Card className="space-y-3 border-danger/30">
        <h2 className="text-base font-semibold text-danger">Delete account and data</h2>
        <p className="text-sm text-ink-700">
          Permanently remove your profile along with all projects, context summaries, options,
          decisions, and execution items. This cannot be undone.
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
              className="mt-1.5 w-full rounded-[10px] border border-border bg-surface px-3 py-2 text-sm text-ink-950 focus:border-brand-600 focus:outline-none"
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
