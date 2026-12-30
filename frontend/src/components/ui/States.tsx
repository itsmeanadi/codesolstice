import type { ReactNode } from "react";
import { AlertCircle } from "lucide-react";

import { Button } from "./Button";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-[14px] border border-dashed border-border bg-surface px-6 py-12 text-center">
      <h3 className="text-base font-semibold text-ink-950">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-700">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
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
      className="rounded-[14px] border border-danger/30 bg-rose-50 p-5 text-sm text-ink-950"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
        <div className="flex-1">
          <p className="font-semibold text-danger">{title}</p>
          <p className="mt-1 text-ink-700">{message}</p>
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

export function LoadingSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className="h-20 animate-pulse rounded-[14px] border border-border bg-surface p-5"
        >
          <div className="h-4 w-1/3 rounded bg-brand-100" />
          <div className="mt-3 h-3 w-2/3 rounded bg-border" />
        </div>
      ))}
    </div>
  );
}
