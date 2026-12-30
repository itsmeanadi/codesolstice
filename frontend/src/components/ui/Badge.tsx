import type { HTMLAttributes } from "react";

import { cn } from "../../lib/utils";

type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-[#f3eeec] text-ink-700 border-[#dfd5d8]",
  brand: "bg-[#f6e8eb] text-brand-700 border-[#e4c6cd]",
  success: "bg-[#eaf4ef] text-success border-[#c1e0d1]",
  warning: "bg-[#fbf3e6] text-warning border-[#ead0a6]",
  danger: "bg-[#fbecef] text-danger border-[#ecc2cb]",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ tone = "neutral", className, ...rest }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        TONE_CLASSES[tone],
        className,
      )}
      {...rest}
    />
  );
}
