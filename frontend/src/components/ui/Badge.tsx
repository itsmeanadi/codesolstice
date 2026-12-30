import type { HTMLAttributes } from "react";

import { cn } from "../../lib/utils";

type BadgeTone = "neutral" | "brand" | "success" | "warning" | "danger" | "ink";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-[#f3eeec] text-ink-700 border-[#ddd3d6]",
  brand: "bg-[#f6e8eb] text-brand-700 border-[#e2c2ca]",
  success: "bg-[#eaf4ef] text-success border-[#bddccd]",
  warning: "bg-[#fbf3e6] text-warning border-[#e8cd9f]",
  danger: "bg-[#fbecef] text-danger border-[#ebbfc9]",
  ink: "bg-[#171417] text-[#faf8f7] border-transparent",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ tone = "neutral", className, ...rest }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs leading-tight font-medium whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
      {...rest}
    />
  );
}
