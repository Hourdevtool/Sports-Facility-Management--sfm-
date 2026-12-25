"use client";

import * as React from "react";
import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  // แสดงช่องทำเครื่องหมาย (Checkbox) พร้อมไอคอนติ๊กถูกเมื่อถูกเลือก
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer relative inline-flex size-[18px] shrink-0 cursor-pointer items-center justify-center rounded-[5px] border border-slate-300 bg-white text-white transition-[background-color,border-color,box-shadow,transform] duration-150 outline-none after:absolute after:-inset-[13px] sm:after:-inset-1 hover:border-brand-blue/70 focus-visible:border-brand-blue focus-visible:ring-3 focus-visible:ring-brand-blue/25 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 data-checked:border-brand-blue data-checked:bg-brand-blue aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="flex items-center justify-center text-current transition-none"
      >
        <Check className="size-3.5 stroke-[2.75]" aria-hidden="true" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
