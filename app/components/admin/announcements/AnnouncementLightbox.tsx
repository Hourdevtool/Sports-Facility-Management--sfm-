"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, ExternalLink, X } from "lucide-react";

import type { AnnouncementAttachmentDTO } from "@/types/announcement";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface AnnouncementLightboxProps {
  readonly images: readonly AnnouncementAttachmentDTO[];
  readonly activeIndex: number | null;
  readonly onClose: () => void;
  readonly onChangeIndex: (nextIndex: number) => void;
}

export function AnnouncementLightbox({
  images,
  activeIndex,
  onClose,
  onChangeIndex,
}: AnnouncementLightboxProps) {
  // หน้าต่างแสดงรูปภาพประกอบประกาศแบบเต็มจอพร้อมปุ่มเลื่อนซ้าย-ขวา
  const isOpen =
    activeIndex !== null && activeIndex >= 0 && activeIndex < images.length;
  const currentImage = isOpen ? images[activeIndex] : null;
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    // ล็อกการเลื่อนหน้าจอและจัดการโฟกัสเมื่อเปิด/ปิดหน้าต่างดูรูปภาพเท่านั้น
    if (!isOpen) return;

    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      previouslyFocusedRef.current?.focus();
      previouslyFocusedRef.current = null;
    };
  }, [isOpen]);

  React.useEffect(() => {
    // ผูกปุ่มลัดคีย์บอร์ด (Esc, ลูกศรซ้าย/ขวา) และ Focus Trap (Tab / Shift+Tab)
    if (!isOpen || activeIndex === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // จัดการปุ่มลัดคีย์บอร์ดสำหรับปิด เลื่อนดูรูปภาพ และกักโฟกัสภายในไดอะล็อก
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowLeft" && images.length > 1) {
        event.preventDefault();
        const prev = (activeIndex - 1 + images.length) % images.length;
        onChangeIndex(prev);
      } else if (event.key === "ArrowRight" && images.length > 1) {
        event.preventDefault();
        const next = (activeIndex + 1) % images.length;
        onChangeIndex(next);
      } else if (event.key === "Tab") {
        const dialog = dialogRef.current;
        if (!dialog) return;

        const focusable = Array.from(
          dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        );
        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const activeElement = document.activeElement;

        if (event.shiftKey) {
          if (activeElement === first || !dialog.contains(activeElement)) {
            event.preventDefault();
            last.focus();
          }
        } else if (activeElement === last || !dialog.contains(activeElement)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, activeIndex, images.length, onClose, onChangeIndex]);

  if (!isOpen || !currentImage || activeIndex === null) {
    return null;
  }

  const handlePrev = () => {
    // เลื่อนไปยังรูปภาพก่อนหน้าแบบวนลูป
    const prev = (activeIndex - 1 + images.length) % images.length;
    onChangeIndex(prev);
  };

  const handleNext = () => {
    // เลื่อนไปยังรูปภาพถัดไปแบบวนลูป
    const next = (activeIndex + 1) % images.length;
    onChangeIndex(next);
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`ดูรูปภาพประกอบ ${activeIndex + 1} จาก ${images.length}`}
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/92 text-white"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 sm:px-6">
        <span className="font-primary text-sm font-semibold tabular-nums text-white/90">
          {activeIndex + 1} / {images.length}
        </span>

        <div className="flex items-center gap-2">
          <a
            href={currentImage.filePath}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="เปิดรูปภาพต้นฉบับในแท็บใหม่"
            className="inline-flex size-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors duration-150 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow"
          >
            <ExternalLink className="size-5" aria-hidden="true" />
          </a>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างดูรูปภาพ"
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-colors duration-150 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Image Stage */}
      <div
        onClick={onClose}
        className="relative flex flex-1 items-center justify-center px-4 pb-8 pt-2 sm:px-14"
      >
        {images.length > 1 ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handlePrev();
            }}
            aria-label="รูปภาพก่อนหน้า"
            className="absolute left-3 z-10 inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-white/12 text-white transition-colors duration-150 hover:bg-white/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow sm:left-6"
          >
            <ChevronLeft className="size-6" aria-hidden="true" />
          </button>
        ) : null}

        <div
          onClick={(event) => event.stopPropagation()}
          className="flex max-h-[80dvh] max-w-full items-center justify-center"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={currentImage.filePath}
            alt={`รูปภาพประกอบประกาศ ${activeIndex + 1}`}
            className="max-h-[80dvh] max-w-[92vw] rounded-xl object-contain sm:max-w-[82vw]"
          />
        </div>

        {images.length > 1 ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              handleNext();
            }}
            aria-label="รูปภาพถัดไป"
            className="absolute right-3 z-10 inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-white/12 text-white transition-colors duration-150 hover:bg-white/24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow sm:right-6"
          >
            <ChevronRight className="size-6" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
