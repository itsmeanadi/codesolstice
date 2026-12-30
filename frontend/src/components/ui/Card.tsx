import type { HTMLAttributes } from "react";

import { cn } from "../../lib/utils";

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-[14px] border border-border bg-surface p-6", className)}
      {...rest}
    />
  );
}
