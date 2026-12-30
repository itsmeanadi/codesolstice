import type { ButtonHTMLAttributes } from "react";

import { cn } from "../../lib/utils";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "inverse";
type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-700 text-action-ink border border-transparent hover:bg-brand-900 focus-visible:ring-2 focus-visible:ring-brand-700/30",
  secondary:
    "bg-surface text-ink-950 border border-[#cfc4c7] hover:bg-subtle hover:border-[#b5a5aa]",
  ghost:
    "bg-transparent text-ink-700 border border-transparent hover:bg-subtle hover:text-ink-950",
  danger:
    "bg-danger text-[#faf8f7] border border-transparent hover:bg-[#841627]",
  inverse:
    "bg-[#faf8f7] text-[#171417] border border-transparent hover:bg-[#ece6e4]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[36px] px-3.5 py-1.5 text-[13.5px]",
  md: "min-h-[42px] px-4.5 py-2 text-[14.5px]",
  lg: "min-h-[48px] px-6 py-2.5 text-[15.5px]",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "dt-btn inline-flex cursor-pointer items-center justify-center gap-2 rounded-[8px] font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...rest}
    >
      {loading && (
        <span
          className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
