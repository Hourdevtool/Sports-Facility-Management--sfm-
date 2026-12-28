"use client";

import * as React from "react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/app/components/ui/sheet";
import { cn } from "@/lib/utils";

const DEFAULT_DRAWER_WIDTH = 460;
const MIN_DRAWER_WIDTH = 400;
const MAX_DRAWER_WIDTH = 960;
const DESKTOP_BREAKPOINT_QUERY = "(min-width: 1024px)";

export interface SlideOverSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onCloseComplete?: () => void;
  readonly title: string;
  readonly description?: string;
  readonly children: React.ReactNode;
  readonly footer?: React.ReactNode;
  readonly className?: string;
  readonly resizable?: boolean;
  readonly defaultWidth?: number;
  readonly minWidth?: number;
  readonly maxWidth?: number;
}

export function SlideOverSheet({
  open,
  onClose,
  onCloseComplete,
  title,
  description,
  children,
  footer,
  className,
  resizable = true,
  defaultWidth = DEFAULT_DRAWER_WIDTH,
  minWidth = MIN_DRAWER_WIDTH,
  maxWidth = MAX_DRAWER_WIDTH,
}: SlideOverSheetProps) {
  // หน้าต่างแผงด้านข้าง (Drawer) ที่เลื่อนเข้าจากขอบขวาและปรับความกว้างได้บนเดสก์ท็อป
  const [isDesktop, setIsDesktop] = React.useState<boolean>(false);
  const [drawerWidth, setDrawerWidth] = React.useState<number>(defaultWidth);
  const [isResizing, setIsResizing] = React.useState<boolean>(false);

  React.useEffect(() => {
    // ตรวจสอบขนาดหน้าจอเพื่อเปิดใช้งานการปรับความกว้างเฉพาะบนเดสก์ท็อป
    const media = window.matchMedia(DESKTOP_BREAKPOINT_QUERY);
    // อัปเดตสถานะว่าเป็นหน้าจอเดสก์ท็อปหรือไม่
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    // ลบตัวฟังการเปลี่ยนขนาดหน้าจอเมื่อถอดคอมโพเนนต์
    return () => media.removeEventListener("change", update);
  }, []);

  const clampWidth = React.useCallback(
    (rawWidth: number): number => {
      // จำกัดความกว้างของแผงให้อยู่ในช่วง minWidth และไม่เกินขนาดหน้าจอ
      const viewportCap =
        typeof window !== "undefined"
          ? Math.max(minWidth, window.innerWidth - 96)
          : maxWidth;
      const effectiveMax = Math.min(maxWidth, viewportCap);
      return Math.min(effectiveMax, Math.max(minWidth, Math.round(rawWidth)));
    },
    [minWidth, maxWidth]
  );

  const handleResizePointerDown = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      // เริ่มลากปรับความกว้างแผงด้านข้างและผูก event ติดตามเมาส์บน window
      if (!resizable || !isDesktop) return;
      event.preventDefault();

      const startX = event.clientX;
      const startWidth = drawerWidth;
      setIsResizing(true);

      const prevUserSelect = document.body.style.userSelect;
      const prevCursor = document.body.style.cursor;
      document.body.style.userSelect = "none";
      document.body.style.cursor = "col-resize";

      const handlePointerMove = (moveEvent: PointerEvent) => {
        // คำนวณความกว้างใหม่ตามระยะที่ลากจากจุดเริ่มต้น
        const deltaX = startX - moveEvent.clientX;
        setDrawerWidth(clampWidth(startWidth + deltaX));
      };

      const handlePointerUp = () => {
        // สิ้นสุดการลากปรับขนาดและคืนค่าสไตล์เมาส์/การเลือกข้อความเดิม
        setIsResizing(false);
        document.body.style.userSelect = prevUserSelect;
        document.body.style.cursor = prevCursor;
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
        window.removeEventListener("pointercancel", handlePointerUp);
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
      window.addEventListener("pointercancel", handlePointerUp);
    },
    [resizable, isDesktop, drawerWidth, clampWidth]
  );

  const handleResizeKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      // รองรับการปรับความกว้างแผงด้วยปุ่มลูกศรซ้าย/ขวา และรีเซ็ตด้วยปุ่ม Home
      if (!resizable || !isDesktop) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        // ขยายความกว้างทีละ 32px
        setDrawerWidth((prev) => clampWidth(prev + 32));
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        // ลดความกว้างทีละ 32px
        setDrawerWidth((prev) => clampWidth(prev - 32));
      } else if (event.key === "Home") {
        event.preventDefault();
        setDrawerWidth(clampWidth(defaultWidth));
      }
    },
    [resizable, isDesktop, clampWidth, defaultWidth]
  );

  const applyDesktopWidth = resizable && isDesktop;

  return (
    <Sheet
      open={open}
      onOpenChange={(nextOpen) => {
        // เรียก onClose เมื่อแผงถูกสั่งปิด
        if (!nextOpen) {
          onClose();
        }
      }}
      onOpenChangeComplete={(nextOpen) => {
        // แจ้งเมื่อแอนิเมชันปิดแผงเสร็จสมบูรณ์
        if (!nextOpen) {
          onCloseComplete?.();
        }
      }}
    >
      <SheetContent
        side="right"
        style={
          applyDesktopWidth
            ? {
                width: `${drawerWidth}px`,
                maxWidth: "calc(100vw - 64px)",
              }
            : undefined
        }
        className={cn(
          "p-0",
          applyDesktopWidth && "sm:max-w-none",
          isResizing && "transition-none",
          className
        )}
      >
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {description ? (
            <SheetDescription>{description}</SheetDescription>
          ) : null}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>

        {footer ? <SheetFooter>{footer}</SheetFooter> : null}

        {applyDesktopWidth ? (
          <div
            role="separator"
            tabIndex={0}
            aria-orientation="vertical"
            aria-label="ลากเพื่อปรับความกว้างแผงด้านข้าง (ดับเบิลคลิกเพื่อรีเซ็ต)"
            aria-valuemin={minWidth}
            aria-valuemax={maxWidth}
            aria-valuenow={drawerWidth}
            title="ลากเพื่อปรับความกว้าง (ดับเบิลคลิกเพื่อรีเซ็ต)"
            onPointerDown={handleResizePointerDown}
            // รีเซ็ตความกว้างกลับเป็นค่าเริ่มต้นเมื่อดับเบิลคลิกที่เส้นคั่น
            onDoubleClick={() => setDrawerWidth(clampWidth(defaultWidth))}
            onKeyDown={handleResizeKeyDown}
            className="group absolute inset-y-0 -left-1.5 z-20 hidden w-3 cursor-col-resize items-center justify-center focus-visible:outline-none lg:flex"
          >
            <span
              aria-hidden="true"
              className={cn(
                "h-12 w-1 rounded-full transition-all duration-150",
                isResizing
                  ? "h-20 bg-brand-blue"
                  : "bg-slate-300/0 group-hover:bg-slate-300 group-focus-visible:bg-brand-blue"
              )}
            />
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

export default SlideOverSheet;
