import { useEffect, useState, type ReactNode } from "react";
import { AlertCircle, Loader2 } from "lucide-react";

import { Button } from "./Button";

export function AILoadingBanner({
  message,
  detail,
}: {
  message: string;
  detail?: string;
}) {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    setElapsedSec(0);
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [message]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-wrap items-start justify-between gap-3 rounded-[12px] border border-[#dfc0c7] bg-[#fbf6f7] px-4 py-3 text-sm text-ink-950"
    >
      <div className="flex items-start gap-2.5">
        <Loader2
          className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-brand-700"
          strokeWidth={2}
          aria-hidden="true"
        />
        <div>
          <p className="font-medium text-ink-950">{message}</p>
          <p className="mt-0.5 text-xs text-ink-500">
            {elapsedSec >= 6
              ? "Still working — the demo server may be waking up. Your saved work is safe."
              : detail ?? "Your existing notes stay intact while this runs."}
          </p>
        </div>
      </div>
      <span className="tabular-nums text-xs text-ink-500">{elapsedSec}s</span>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  secondaryAction?: ReactNode;
}) {
  return (
    <div className="rounded-[16px] border border-dashed border-[#d4c6ca] bg-surface px-6 py-12 text-center sm:py-14">
      {icon && (
        <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-subtle text-ink-700">
          {icon}
        </div>
      )}
      <h3 className="text-[21px] leading-snug text-ink-950">{title}</h3>
      <p className="mx-auto mt-2 max-w-[46ch] text-[14.5px] leading-relaxed text-ink-500">
        {description}
      </p>
      {(action || secondaryAction) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-[16px] border border-[#ecc2cb] bg-[#fbecef] p-5 text-sm text-ink-950"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" strokeWidth={1.75} aria-hidden="true" />
        <div className="flex-1">
          <p className="font-medium text-danger">{title}</p>
          <p className="mt-1 leading-relaxed text-ink-700">{message}</p>
          {onRetry && (
            <Button variant="secondary" size="sm" onClick={onRetry} className="mt-3">
              Try again
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function LoadingSkeleton({
  lines = 3,
  variant = "stack",
}: {
  lines?: number;
  variant?: "stack" | "grid";
}) {
  return (
    <div
      className={variant === "grid" ? "grid gap-4 sm:grid-cols-2" : "space-y-3"}
      role="status"
      aria-label="Loading"
    >
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-[16px] border border-border bg-surface p-5"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="h-4 w-2/5 rounded bg-[#ece5e3]" />
            <div className="h-5 w-20 rounded-full bg-[#f2ecea]" />
          </div>
          <div className="mt-4 h-3 w-full rounded bg-[#f4eeec]" />
          <div className="mt-2 h-3 w-3/4 rounded bg-[#f4eeec]" />
          <div className="mt-5 flex items-center justify-between border-t border-border pt-3">
            <div className="h-2.5 w-24 rounded bg-[#f2ecea]" />
            <div className="h-7 w-16 rounded-[8px] bg-[#ece5e3]" />
          </div>
        </div>
      ))}
    </div>
  );
}
