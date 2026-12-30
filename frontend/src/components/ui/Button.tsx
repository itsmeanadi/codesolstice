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
  primary: "bg-brand-600 text-action-ink border border-transparent hover:bg-[#651125]",
  secondary: "bg-surface text-ink-950 border border-[#cfc4c7] hover:bg-rose-50 hover:border-[#b9aab0]",
  ghost: "bg-transparent text-ink-700 border border-transparent hover:bg-rose-50 hover:text-ink-950",
  danger: "bg-danger text-[#faf8f7] border border-transparent hover:opacity-90",
  inverse: "bg-[#faf8f7] text-[#171417] border border-transparent hover:bg-[#ece6e4]",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-[36px] px-3.5 py-1.5 text-sm",
  md: "min-h-[44px] px-5 py-2 text-[15px]",
  lg: "min-h-[48px] px-6 py-2.5 text-base",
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
      className={cn(
        "dt-btn inline-flex cursor-pointer items-center justify-center gap-2 rounded-[8px] font-medium disabled:cursor-not-allowed disabled:opacity-50",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className,
      )}
      {...rest}
    >
      {loading && (
        <span
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
