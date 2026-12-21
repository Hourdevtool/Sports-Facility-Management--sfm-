import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-secondary text-xs font-medium whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-slate-200 bg-slate-100/80 text-slate-700",
        primary: "border-blue-200/80 bg-blue-50/70 text-brand-blue",
        success: "border-emerald-200/80 bg-emerald-50/70 text-emerald-800",
        destructive: "border-red-200/80 bg-red-50/70 text-red-900",
        warning: "border-gold-300 bg-gold-50 text-gold-900",
        outline: "border-slate-200 bg-white text-slate-700",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.ComponentProps<"span">,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  // แสดงป้ายกำกับสถานะหรือหมวดหมู่ตามธีมสีที่เลือก
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
