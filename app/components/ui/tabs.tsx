"use client";

import * as React from "react";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";

import { cn } from "@/lib/utils";

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  // ตัวครอบหลักของระบบแท็บสลับหน้าเนื้อหา
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-4", className)}
      {...props}
    />
  );
}

function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
  // แถบรายการปุ่มแท็บแนวนอน
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "inline-flex h-9 w-full items-center gap-1 rounded-lg border border-slate-200/80 bg-slate-100/75 p-0.5 text-slate-600",
        className
      )}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  // ปุ่มแท็บแต่ละหัวข้อสำหรับกดสลับเนื้อหา
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex h-full flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[6px] px-3 font-primary text-xs font-semibold whitespace-nowrap text-slate-600 transition-colors duration-150 motion-reduce:transition-none outline-none hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-brand-blue/35 disabled:pointer-events-none disabled:opacity-50 data-active:bg-white data-active:text-slate-950 data-active:shadow-[0_1px_2px_rgba(15,23,42,0.06)] data-active:ring-1 data-active:ring-slate-200/80",
        className
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  // พื้นที่แสดงเนื้อหาของแท็บที่ถูกเลือกในขณะนั้น
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
