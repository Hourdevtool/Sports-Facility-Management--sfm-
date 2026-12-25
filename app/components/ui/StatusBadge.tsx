import * as React from "react";

import { cn } from "@/lib/utils";

export type StatusBadgeVariant =
  | "active"
  | "suspended"
  | "pending"
  | "warning"
  | "neutral";

export interface StatusBadgeProps {
  readonly variant: StatusBadgeVariant;
  readonly label: string;
  readonly surface?: "minimal" | "pill";
  readonly className?: string;
}

const VARIANT_STYLES: Readonly<
  Record<
    StatusBadgeVariant,
    {
      readonly text: string;
      readonly pill: string;
      readonly dot: string;
    }
  >
> = {
  active: {
    text: "text-emerald-700",
    pill: "border-emerald-200/80 bg-emerald-50/70 text-emerald-800",
    dot: "bg-emerald-500",
  },
  suspended: {
    text: "text-destructive",
    pill: "border-red-200/80 bg-red-50/70 text-red-900",
    dot: "bg-destructive",
  },
  pending: {
    text: "text-brand-blue",
    pill: "border-blue-200/80 bg-blue-50/70 text-blue-900",
    dot: "bg-brand-blue",
  },
  warning: {
    text: "text-gold-800",
    pill: "border-gold-300 bg-gold-50 text-gold-900",
    dot: "bg-gold-600",
  },
  neutral: {
    text: "text-slate-600",
    pill: "border-slate-200/90 bg-slate-100/70 text-slate-700",
    dot: "bg-slate-400",
  },
};

export function StatusBadge({
  variant,
  label,
  surface = "minimal",
  className,
}: StatusBadgeProps) {
  // แสดงป้ายสถานะพร้อมจุดสีและข้อความ รองรับรูปแบบ minimal และ pill
  const styles = VARIANT_STYLES[variant];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-secondary text-xs font-medium whitespace-nowrap",
        surface === "pill"
          ? cn("rounded-md border px-2 py-0.5", styles.pill)
          : styles.text,
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 shrink-0 rounded-full", styles.dot)}
      />
      <span>{label}</span>
    </span>
  );
}
