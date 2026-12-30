import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  FolderKanban,
  HelpCircle,
  Home,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";

import { useActiveProject } from "../../app/providers/ActiveProjectProvider";
import { useAuth } from "../../app/providers/AuthProvider";
import { cn } from "../../lib/utils";
import { BrandMark } from "../ui/BrandMark";

const COLLAPSE_KEY = "brainstorm_sidebar_collapsed";

const PRIMARY_NAV = [
  { to: "/", label: "Home", hint: "Overview and quick start", icon: Home },
  { to: "/projects", label: "Projects", hint: "All your thinking sessions", icon: FolderKanban },
  { to: "/projects?new=1", label: "New session", hint: "Start a fresh idea", icon: Plus },
] as const;

const UTILITY_NAV = [
  { to: "/help", label: "How it works", hint: "Guide to every page and stage", icon: HelpCircle },
  { to: "/settings", label: "Account & auth", hint: "Session, AI mode, and security", icon: Settings },
] as const;

function displayProjectTitle(title: string): string {
  return title.replace(/^\[Sample\]\s*/i, "");
}

function SidebarContent({
  collapsed,
  onToggleCollapse,
  onNavigate,
}: {
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}) {
  const { user, aiProvider } = useAuth();
  const { activeProject } = useActiveProject();
  const location = useLocation();
  const navigate = useNavigate();

  const onProjectRoute = location.pathname.startsWith("/projects/") && Boolean(activeProject);
  const initials = (user?.display_name ?? "DT")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  const renderItem = ({
    to,
    label,
    hint,
    icon: Icon,
  }: {
    to: string;
    label: string;
    hint: string;
    icon: typeof Home;
  }) => {
    const isNew = to.includes("new=1");
    const active = isNew
      ? location.pathname === "/projects" && location.search.includes("new=1")
      : to === "/projects"
        ? location.pathname === "/projects" && !location.search.includes("new=1")
        : location.pathname === to;

    return (
      <NavLink
        key={to}
        to={to}
        title={collapsed ? `${label}: ${hint}` : hint}
        onClick={onNavigate}
        className={cn(
          "dt-btn flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[14.5px] font-medium transition-colors",
          collapsed && "justify-center px-0",
          active
            ? "bg-brand-100 text-brand-700"
            : "text-ink-700 hover:bg-subtle hover:text-ink-950",
        )}
      >
        <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
        {!collapsed && <span className="truncate">{label}</span>}
      </NavLink>
    );
  };

  return (
    <div className="flex h-full flex-col bg-surface">
      {/* Brand header */}
      <div
        className={cn(
          "flex h-[68px] items-center px-4",
          collapsed ? "justify-center" : "justify-between",
        )}
      >
        <button
          type="button"
          onClick={() => {
            navigate("/");
            onNavigate?.();
          }}
          title={collapsed ? "Brainstorm home" : undefined}
          className="flex cursor-pointer items-center gap-2.5 text-left"
        >
          <BrandMark className="h-5 w-5 shrink-0" />
          {!collapsed && (
            <span
              className="text-[19px] tracking-tight text-ink-950"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Brainstorm
            </span>
          )}
        </button>

        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-ink-500 transition-colors hover:bg-subtle hover:text-ink-950"
          >
            <PanelLeftClose className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Expand button when collapsed */}
      {onToggleCollapse && collapsed && (
        <div className="mb-2 flex justify-center">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] text-ink-500 transition-colors hover:bg-subtle hover:text-ink-950"
          >
            <PanelLeftOpen className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Primary navigation */}
      <nav aria-label="Primary navigation" className="flex-1 space-y-6 overflow-y-auto px-3 py-3">
        <div className="space-y-1">{PRIMARY_NAV.map(renderItem)}</div>

        {/* Active project context */}
        {onProjectRoute && activeProject && !collapsed && (
          <div className="rounded-[12px] bg-subtle p-3.5">
            <p className="text-[11px] font-medium text-ink-500">Active session</p>
            <button
              type="button"
              onClick={() => {
                navigate(`/projects/${activeProject.id}`);
                onNavigate?.();
              }}
              className="mt-1 block w-full cursor-pointer truncate text-left text-[13.5px] font-medium text-ink-950 hover:text-brand-700"
              title={`Open ${displayProjectTitle(activeProject.title)}`}
            >
              {displayProjectTitle(activeProject.title)}
            </button>
            <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-ink-500">
              <span>Stage: {activeProject.stageLabel}</span>
              <span className="tabular-nums font-medium text-ink-700">
                {activeProject.progressPct}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e3dadd]">
              <div
                className="h-full rounded-full bg-brand-700 transition-[width] duration-300"
                style={{ width: `${activeProject.progressPct}%` }}
              />
            </div>
          </div>
        )}

        <div className="space-y-1">{UTILITY_NAV.map(renderItem)}</div>
      </nav>

      {/* Compact polished profile + environment card */}
      <div className={cn("p-3", collapsed ? "flex justify-center" : "")}>
        {collapsed ? (
          <button
            type="button"
            onClick={() => navigate("/settings")}
            title={`${user?.display_name ?? "Account"} · ${aiProvider === "openai" ? "OpenAI live" : "Demo AI"}`}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-subtle text-xs font-medium text-ink-950 hover:bg-brand-100 hover:text-brand-700"
          >
            {initials || "BS"}
          </button>
        ) : (
          <div className="rounded-[12px] bg-subtle p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-xs font-medium text-brand-700 ring-1 ring-border">
                {initials || "BS"}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-medium text-ink-950">
                  {user?.display_name ?? "Workspace"}
                </p>
                <p className="truncate text-[12px] text-ink-500">
                  {user?.is_demo ? "No-login session" : user?.email}
                </p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 text-[11.5px] text-ink-500">
              <span
                className="inline-flex items-center gap-1 font-medium text-ink-700"
                title={
                  aiProvider === "openai"
                    ? "Responses come from OpenAI via the backend"
                    : "Structured local Demo AI responses (no external API call)"
                }
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    aiProvider === "openai" ? "bg-success" : "bg-warning",
                  )}
                  aria-hidden="true"
                />
                {aiProvider === "openai" ? "OpenAI live" : "Demo AI mode"}
              </span>
              <span
                className="inline-flex items-center gap-1 text-ink-500"
                title="Real auth uses Argon2id, HttpOnly cookies, and CSRF double-submit"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-brand-700" strokeWidth={1.75} aria-hidden="true" />
                Argon2id
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const location = useLocation();
  const { activeProject } = useActiveProject();

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }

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
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-border bg-surface transition-[width] duration-200 lg:sticky lg:top-0 lg:block lg:h-screen",
          collapsed ? "w-[74px]" : "w-[252px]",
        )}
      >
        <SidebarContent collapsed={collapsed} onToggleCollapse={toggleCollapse} />
      </aside>

      {/* Mobile / tablet header */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-canvas/95 px-4 py-3 backdrop-blur-sm lg:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandMark className="h-5 w-5 shrink-0" />
          <span
            className="text-[17px] text-ink-950"
            style={{ fontFamily: "var(--font-display)" }}
          >
            Brainstorm
          </span>
          {location.pathname.startsWith("/projects/") && activeProject && (
            <span className="hidden truncate border-l border-border pl-2.5 text-xs text-ink-500 sm:inline">
              {displayProjectTitle(activeProject.title)}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={drawerOpen}
          className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[8px] border border-border bg-surface text-ink-950 hover:bg-subtle"
        >
          <Menu className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </header>

      {/* Mobile / tablet slide-over drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="bs-backdrop-in fixed inset-0 bg-[#171417]/42"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="bs-dialog-in relative flex h-full w-[272px] max-w-[85vw] flex-col border-r border-border bg-surface"
            style={{ boxShadow: "0 18px 48px rgba(23, 20, 23, 0.2)" }}
          >
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-4 right-3 inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] text-ink-500 hover:bg-subtle hover:text-ink-950"
            >
              <X className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <SidebarContent collapsed={false} onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main content container */}
      <main className="min-w-0 flex-1 bg-canvas">
        <div
          key={location.pathname}
          className="bs-page-enter mx-auto max-w-[1380px] px-4 py-5 sm:px-6 sm:py-6 lg:px-8"
        >
          {children}
        </div>
      </main>
    </div>
  );
}
