"use client";

import * as React from "react";
import { Toaster } from "sonner";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  TriangleAlert,
} from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import {
  settleConfirmRequest,
  subscribeConfirmQueue,
  type ConfirmTone,
  type PendingConfirmRequest,
} from "@/lib/notify";
import { cn } from "@/lib/utils";

const TONE_ICON_CONTAINER: Readonly<Record<ConfirmTone, string>> = {
  primary: "bg-brand-blue/12 text-brand-blue ring-1 ring-brand-blue/20",
  warning: "bg-gold-100/90 text-gold-800 ring-1 ring-gold-300/80",
  destructive: "bg-red-50/90 text-destructive ring-1 ring-destructive/20",
};

function ConfirmToneIcon({ tone }: { readonly tone: ConfirmTone }) {
  // แสดงไอคอนตามระดับความสำคัญของกล่องยืนยัน
  if (tone === "destructive") {
    return <TriangleAlert className="size-6" aria-hidden="true" />;
  }
  if (tone === "warning") {
    return <AlertCircle className="size-6" aria-hidden="true" />;
  }
  return <CheckCircle2 className="size-6" aria-hidden="true" />;
}

function CenterGlassConfirmDialog() {
  // กล่องยืนยันแบบกระจกฝ้ากลางจอที่รับคำขอจากคิวแจ้งเตือน
  const [request, setRequest] = React.useState<PendingConfirmRequest | null>(
    null
  );
  const [isProcessing, setIsProcessing] = React.useState<boolean>(false);

  const titleId = React.useId();
  const descriptionId = React.useId();
  const cancelButtonRef = React.useRef<HTMLButtonElement>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    // สมัครรับคำขอยืนยันจากคิวกลางและรีเซ็ตสถานะกำลังดำเนินการ
    return subscribeConfirmQueue((next) => {
      // อัปเดตคำขอยืนยันล่าสุดเข้าสู่ state
      setRequest(next);
      setIsProcessing(false);
    });
  }, []);

  React.useEffect(() => {
    // จัดการโฟกัสเมื่อเปิดและปิดกล่องยืนยันเพื่อการเข้าถึงที่ดี
    if (request) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      const frame = requestAnimationFrame(() => {
        // เลื่อนโฟกัสไปที่ปุ่มยกเลิกหลังเรนเดอร์
        cancelButtonRef.current?.focus();
      });
      // ยกเลิก animation frame หากคอมโพเนนต์ถูกถอดออกก่อนทำงาน
      return () => cancelAnimationFrame(frame);
    }

    if (previousFocusRef.current) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
    return undefined;
  }, [request]);

  const handleCancel = React.useCallback(() => {
    // ปิดกล่องยืนยันและส่งค่า false กลับไปยังผู้เรียก
    if (!request || isProcessing) return;
    settleConfirmRequest(request.id, false);
  }, [request, isProcessing]);

  const handleConfirm = React.useCallback(async () => {
    // ดำเนินการคำสั่งยืนยันและส่งค่า true กลับเมื่อสำเร็จ
    if (!request || isProcessing) return;

    if (!request.options.onConfirm) {
      settleConfirmRequest(request.id, true);
      return;
    }

    setIsProcessing(true);
    try {
      await request.options.onConfirm();
      settleConfirmRequest(request.id, true);
    } catch {
      setIsProcessing(false);
    }
  }, [request, isProcessing]);

  React.useEffect(() => {
    // ดักจับปุ่ม Escape เพื่อปิดกล่องยืนยัน
    if (!request) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      // ยกเลิกกล่องยืนยันเมื่อกดปุ่ม Escape
      if (event.key === "Escape") {
        event.preventDefault();
        handleCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    // ลบตัวดักจับคีย์บอร์ดเมื่อปิดกล่องหรือเปลี่ยนคำขอ
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [request, handleCancel]);

  if (!request) return null;

  const {
    title,
    description,
    confirmText = "ยืนยัน",
    cancelText = "ยกเลิก",
    tone = "primary",
  } = request.options;

  const confirmButtonVariant =
    tone === "destructive" ? "destructive" : "primary";

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
    >
      {/* iPhone-style Frosted Glass Backdrop */}
      <div
        onClick={handleCancel}
        aria-hidden="true"
        className="fixed inset-0 bg-slate-950/28 backdrop-blur-md transition-opacity duration-200 animate-in fade-in-0 motion-reduce:animate-none"
      />

      {/* Centered iPhone Frosted Glass Panel */}
      <div className="relative z-10 w-full max-w-[420px] overflow-hidden rounded-[26px] border border-white/70 bg-white/82 p-6 text-slate-900 shadow-[0_24px_60px_rgba(15,23,42,0.22)] ring-1 ring-slate-900/6 backdrop-blur-2xl animate-in fade-in-0 zoom-in-95 duration-200 motion-reduce:animate-none sm:p-7">
        <div className="flex flex-col items-center text-center">
          <div
            className={cn(
              "flex size-12 items-center justify-center rounded-2xl",
              TONE_ICON_CONTAINER[tone]
            )}
          >
            <ConfirmToneIcon tone={tone} />
          </div>

          <h2
            id={titleId}
            className="mt-4 font-primary text-lg font-bold tracking-tight text-slate-900"
          >
            {title}
          </h2>

          {description ? (
            <p
              id={descriptionId}
              className="mt-2 font-secondary text-sm leading-relaxed text-slate-700"
            >
              {description}
            </p>
          ) : null}
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:grid sm:grid-cols-2">
          <Button
            ref={cancelButtonRef}
            type="button"
            variant="outline"
            disabled={isProcessing}
            onClick={handleCancel}
            className="h-11 w-full rounded-[14px] border-slate-300/80 bg-white/75 font-primary text-sm font-semibold text-slate-800 hover:bg-white"
          >
            {cancelText}
          </Button>

          <Button
            type="button"
            variant={confirmButtonVariant}
            disabled={isProcessing}
            onClick={() => void handleConfirm()}
            className={cn(
              "h-11 w-full rounded-[14px] font-primary text-sm font-semibold",
              tone === "destructive"
                ? "shadow-[0_8px_20px_rgba(153,27,27,0.22)]"
                : "shadow-[0_8px_20px_rgba(253,214,10,0.28)]"
            )}
          >
            {isProcessing ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>กำลังดำเนินการ...</span>
              </>
            ) : (
              confirmText
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function AppNotificationProvider() {
  // ตัวครอบระบบแจ้งเตือน Toast และกล่องยืนยันกลางจอของแอป
  return (
    <>
      <Toaster
        position="top-right"
        closeButton
        gap={10}
        offset={20}
        icons={{
          success: (
            <CheckCircle2
              className="size-5 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
          ),
          error: (
            <AlertCircle
              className="size-5 shrink-0 text-destructive"
              aria-hidden="true"
            />
          ),
          warning: (
            <TriangleAlert
              className="size-5 shrink-0 text-gold-700"
              aria-hidden="true"
            />
          ),
          info: (
            <Info
              className="size-5 shrink-0 text-brand-blue"
              aria-hidden="true"
            />
          ),
          loading: (
            <Loader2
              className="size-5 shrink-0 animate-spin text-brand-blue"
              aria-hidden="true"
            />
          ),
        }}
        toastOptions={{
          classNames: {
            toast:
              "group flex w-full items-start gap-3 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-3.5 text-slate-900 shadow-[0_12px_32px_rgba(15,23,42,0.12)] backdrop-blur-md",
            title: "font-primary text-sm font-semibold text-slate-900",
            description: "font-secondary text-xs leading-relaxed text-slate-600",
            closeButton:
              "!border-slate-200 !bg-white !text-slate-500 hover:!bg-slate-100 hover:!text-slate-900",
            success: "!border-emerald-200/90 !bg-white/95",
            error: "!border-red-200/90 !bg-white/95",
            warning: "!border-gold-300/90 !bg-gold-50/95",
            info: "!border-brand-blue/25 !bg-white/95",
          },
        }}
      />
      <CenterGlassConfirmDialog />
    </>
  );
}

export default AppNotificationProvider;
