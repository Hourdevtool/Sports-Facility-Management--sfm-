"use client";

import * as React from "react";
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

function Sheet({ ...props }: SheetPrimitive.Root.Props) {
  // ตัวครอบหลักของหน้าต่างสไลด์ (Sheet)
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
  // ปุ่มหรือองค์ประกอบที่ใช้กดเปิดหน้าต่างสไลด์
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
  // ปุ่มสำหรับสั่งปิดหน้าต่างสไลด์
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
  // ส่งเนื้อหาหน้าต่างสไลด์ไปเรนเดอร์นอกโครงสร้าง DOM หลักผ่าน Portal
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}

function SheetOverlay({
  className,
  ...props
}: SheetPrimitive.Backdrop.Props) {
  // ฉากหลังทึบแสงด้านหลังหน้าต่างสไลด์
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-slate-950/25 transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none",
        className
      )}
      {...props}
    />
  );
}

type SheetSide = "top" | "right" | "bottom" | "left";

const SHEET_SIDE_CLASSES: Readonly<Record<SheetSide, string>> = {
  right:
    "inset-y-0 right-0 h-dvh w-full border-l border-slate-200/90 sm:max-w-[440px] data-starting-style:translate-x-full data-ending-style:translate-x-full",
  left: "inset-y-0 left-0 h-dvh w-full border-r border-slate-200/90 sm:max-w-[440px] data-starting-style:-translate-x-full data-ending-style:-translate-x-full",
  top: "inset-x-0 top-0 border-b border-slate-200/90 data-starting-style:-translate-y-full data-ending-style:-translate-y-full",
  bottom:
    "inset-x-0 bottom-0 border-t border-slate-200/90 data-starting-style:translate-y-full data-ending-style:translate-y-full",
};

interface SheetContentProps extends SheetPrimitive.Popup.Props {
  readonly side?: SheetSide;
  readonly showCloseButton?: boolean;
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  ...props
}: SheetContentProps) {
  // ตัวแผงเนื้อหาของหน้าต่างสไลด์ที่เลื่อนเข้าจากทิศทางที่กำหนดพร้อมปุ่มปิด
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Popup
        data-slot="sheet-content"
        data-side={side}
        className={cn(
          "fixed z-50 flex flex-col bg-white text-slate-900 shadow-[-8px_0_32px_rgba(15,23,42,0.08)] outline-none transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
          SHEET_SIDE_CLASSES[side],
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton ? (
          <SheetPrimitive.Close
            data-slot="sheet-close"
            aria-label="ปิดหน้าต่าง"
            className="absolute top-3 right-3 inline-flex size-11 cursor-pointer items-center justify-center rounded-lg border border-transparent text-slate-600 transition-colors duration-150 hover:border-slate-200 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/35 sm:top-4 sm:right-4 sm:size-8"
          >
            <X className="size-4" strokeWidth={1.85} aria-hidden="true" />
            <span className="sr-only">ปิดหน้าต่าง</span>
          </SheetPrimitive.Close>
        ) : null}
      </SheetPrimitive.Popup>
    </SheetPortal>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  // ส่วนหัวของหน้าต่างสไลด์สำหรับวางชื่อเรื่องและคำอธิบาย
  return (
    <div
      data-slot="sheet-header"
      className={cn(
        "flex shrink-0 flex-col gap-1 border-b border-slate-200/80 px-6 py-4 pr-14",
        className
      )}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  // ส่วนท้ายของหน้าต่างสไลด์สำหรับวางปุ่มดำเนินการ
  return (
    <div
      data-slot="sheet-footer"
      className={cn(
        "mt-auto flex shrink-0 flex-col gap-2 border-t border-slate-200/80 bg-slate-50/60 px-6 py-4",
        className
      )}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  // หัวข้อหลักของหน้าต่างสไลด์
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn(
        "font-primary text-base font-bold tracking-[-0.015em] text-slate-950",
        className
      )}
      {...props}
    />
  );
}

function SheetDescription({
  className,
  ...props
}: SheetPrimitive.Description.Props) {
  // ข้อความคำอธิบายเพิ่มเติมใต้หัวข้อของหน้าต่างสไลด์
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn(
        "font-secondary text-xs leading-relaxed text-slate-600",
        className
      )}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
};
