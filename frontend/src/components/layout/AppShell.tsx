import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { FolderKanban, HelpCircle, Home, Menu, Plus, Settings, ShieldCheck, X } from "lucide-react";

import { useAuth } from "../../app/providers/AuthProvider";
import { cn } from "../../lib/utils";
import { Badge } from "../ui/Badge";
import { BrandMark } from "../ui/BrandMark";

const NAV_ITEMS = [
  { to: "/", label: "Home", icon: Home },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/projects?new=1", label: "New session", icon: Plus },
  { to: "/help", label: "How it works", icon: HelpCircle },
  { to: "/settings", label: "Account & auth", icon: Settings },
] as const;

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, aiProvider } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <button
          type="button"
          onClick={() => {
            navigate("/");
            onNavigate?.();
          }}
          className="flex cursor-pointer items-center gap-2.5 text-left"
        >
          <BrandMark className="h-5 w-5 shrink-0" />
          <span
            className="text-[19px] tracking-tight text-ink-950"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Brainstorm
          </span>
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-2">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
          const isNew = to.includes("new=1");
          const active = isNew
            ? location.pathname === "/projects" && location.search.includes("new=1")
            : location.pathname === to && !location.search.includes("new=1");
          return (
            <NavLink
              key={to}
              to={to}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[14px] font-medium transition-colors",
                active
                  ? "bg-[#f6e8eb] text-brand-700"
                  : "text-ink-700 hover:bg-rose-50 hover:text-ink-950",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-3 border-t border-border px-4 py-4">
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={aiProvider === "openai" ? "brand" : "warning"}>
            {aiProvider === "openai" ? "OpenAI live" : "Demo AI"}
          </Badge>
          {user?.is_demo && <Badge tone="neutral">Auth skipped</Badge>}
        </div>

        {user && (
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink-950">{user.display_name}</p>
            <p className="truncate text-xs text-ink-500">
              {user.is_demo ? "demo@brainstorm.local" : user.email}
            </p>
          </div>
        )}

        <div className="rounded-[8px] bg-rose-50 px-3 py-2">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink-700">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden="true" />
            Argon2id · HttpOnly · CSRF
          </p>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  return (
    <div className="min-h-screen bg-canvas text-ink-950 lg:flex">
      {/* Desktop sidebar */}
      <aside className="hidden w-[256px] shrink-0 border-r border-border bg-surface lg:sticky lg:top-0 lg:block lg:h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-canvas px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <BrandMark className="h-5 w-5" />
          <span className="text-[17px] text-ink-950" style={{ fontFamily: "var(--font-display)" }}>
            Brainstorm
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
          className="cursor-pointer rounded-[8px] border border-border p-2 text-ink-950 hover:bg-surface"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-[#171417]/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="relative flex h-full w-[268px] max-w-[85vw] flex-col border-r border-border bg-surface shadow-xl"
          >
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-4 right-3 cursor-pointer rounded-[8px] p-1.5 text-ink-500 hover:bg-rose-50 hover:text-ink-950"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main content */}
      <main className="min-w-0 flex-1 bg-canvas">
        <div className="mx-auto max-w-[1160px] px-4 py-6 sm:px-8 sm:py-9">{children}</div>
      </main>
    </div>
  );
}
