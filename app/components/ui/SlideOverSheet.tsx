"use client";

import * as React from "react";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

export interface SlideOverSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly description?: string;
  readonly children: React.ReactNode;
  readonly className?: string;
}

export function SlideOverSheet({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: SlideOverSheetProps) {
  const titleId = React.useId();
  const descriptionId = React.useId();

  React.useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
    >
      {/* iPhone-style Frosted Glass Backdrop */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-slate-950/25 backdrop-blur-md transition-opacity duration-200 animate-in fade-in-0 motion-reduce:animate-none"
      />

      {/* Centered Apple-style Frosted Glass Dialog */}
      <div
        className={cn(
          "relative z-10 flex max-h-[90dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-[24px] border border-white/75 bg-white/92 shadow-[0_24px_64px_rgba(15,23,42,0.18)] ring-1 ring-slate-900/6 backdrop-blur-2xl animate-in fade-in-0 zoom-in-95 duration-200 motion-reduce:animate-none",
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/70 px-6 py-5">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-primary text-lg font-bold tracking-tight text-slate-900"
            >
              {title}
            </h2>
            {description ? (
              <p
                id={descriptionId}
                className="mt-1 font-secondary text-sm leading-relaxed text-slate-500"
              >
                {description}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-100/90 text-slate-500 transition-colors duration-150 hover:bg-slate-200/80 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
          >
            <X className="size-4" strokeWidth={1.85} aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export default SlideOverSheet;
