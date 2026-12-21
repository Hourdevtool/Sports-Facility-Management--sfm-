"use client";

import * as React from "react";
import { Select as SelectPrimitive } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

const Select = SelectPrimitive.Root;

function SelectTrigger({
  className,
  children,
  ...props
}: SelectPrimitive.Trigger.Props) {
  // ปุ่มกดสำหรับเปิดรายการตัวเลือกแบบเลื่อนลง
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(
        "inline-flex h-9 cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200/90 bg-white px-3 font-secondary text-xs font-medium text-slate-700 transition-colors duration-150 outline-none hover:border-slate-300 hover:bg-slate-50/70 focus-visible:border-brand-blue focus-visible:ring-2 focus-visible:ring-brand-blue/20 disabled:pointer-events-none disabled:opacity-50",
        className
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon className="text-slate-400">
        <ChevronDown className="size-3.5 shrink-0" aria-hidden="true" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
  // แสดงค่าที่ถูกเลือกอยู่ในปุ่ม Select
  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      className={cn("truncate", className)}
      {...props}
    />
  );
}

function SelectContent({
  className,
  children,
  sideOffset = 6,
  align = "end",
  alignItemWithTrigger = false,
  ...props
}: SelectPrimitive.Popup.Props & {
  readonly sideOffset?: number;
  readonly align?: "start" | "center" | "end";
  readonly alignItemWithTrigger?: boolean;
}) {
  // กล่องรายการตัวเลือกที่แสดงผ่าน Portal พร้อมแอนิเมชันเปิดปิด
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        sideOffset={sideOffset}
        align={align}
        alignItemWithTrigger={alignItemWithTrigger}
        className="z-50 outline-none"
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          className={cn(
            "min-w-[160px] overflow-hidden rounded-lg border border-slate-200/90 bg-white p-1 text-slate-900 shadow-[0_8px_24px_rgba(15,23,42,0.08)] outline-none transition-[opacity,transform] duration-150 data-ending-style:scale-98 data-ending-style:opacity-0 data-starting-style:scale-98 data-starting-style:opacity-0 motion-reduce:transition-none",
            className
          )}
          {...props}
        >
          <SelectPrimitive.List className="outline-none">
            {children}
          </SelectPrimitive.List>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

function SelectItem({
  className,
  children,
  ...props
}: SelectPrimitive.Item.Props) {
  // ตัวเลือกแต่ละรายการภายในเมนู Select พร้อมเครื่องหมายติ๊กถูกเมื่อถูกเลือก
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "relative flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 font-secondary text-xs font-medium text-slate-700 outline-none select-none transition-colors data-highlighted:bg-slate-100 data-highlighted:text-slate-950 data-selected:text-slate-950 data-disabled:pointer-events-none data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator className="text-brand-blue">
        <Check className="size-3.5" aria-hidden="true" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue };
