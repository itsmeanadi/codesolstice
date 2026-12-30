import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { FolderKanban, HelpCircle, Menu, Plus, Settings, X } from "lucide-react";

import { useAuth } from "../../app/providers/AuthProvider";
import { cn } from "../../lib/utils";
import { Badge } from "../ui/Badge";

const NAV_ITEMS = [
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/projects?new=1", label: "New session", icon: Plus },
  { to: "/help", label: "How it works", icon: HelpCircle },
  { to: "/settings", label: "Account & settings", icon: Settings },
] as const;

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, aiProvider } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <button
          type="button"
          onClick={() => {
            navigate("/projects");
            onNavigate?.();
          }}
          className="flex cursor-pointer items-center gap-2.5 text-left"
        >
          <span
            className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-brand-700 text-sm font-semibold text-surface"
            aria-hidden="true"
          >
            B
          </span>
          <span className="text-base font-semibold tracking-tight text-ink-950">Brainstorm</span>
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
                "flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-brand-100 text-brand-900"
                  : "text-ink-700 hover:bg-rose-50 hover:text-ink-950",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-border px-4 py-4">
        <div className="mb-3">
          <Badge tone={aiProvider === "openai" ? "brand" : "warning"}>
            {aiProvider === "openai" ? "Live AI mode" : "Local demo AI"}
          </Badge>
        </div>
        {user && (
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink-950">{user.display_name}</p>
            <p className="truncate text-xs text-ink-500">
              {user.is_demo ? "Demo account" : user.email}
            </p>
          </div>
        )}
        <p className="mt-3 text-xs text-ink-500">You stay in control of every decision.</p>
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
      <aside className="hidden w-[252px] shrink-0 border-r border-border bg-surface lg:sticky lg:top-0 lg:block lg:h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] bg-brand-700 text-xs font-semibold text-surface"
            aria-hidden="true"
          >
            B
          </span>
          <span className="text-sm font-semibold text-ink-950">Brainstorm</span>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
          className="cursor-pointer rounded-[8px] border border-border p-1.5 text-ink-700 hover:bg-rose-50"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="fixed inset-0 bg-ink-950/35"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="relative flex h-full w-[264px] max-w-[85vw] flex-col bg-surface shadow-xl"
          >
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-4 right-3 cursor-pointer rounded-[8px] p-1 text-ink-500 hover:bg-rose-50 hover:text-ink-950"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main content */}
      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-8 sm:py-8">{children}</div>
      </main>
    </div>
  );
}
