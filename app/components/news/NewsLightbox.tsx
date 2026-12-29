"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Download, ExternalLink, X } from "lucide-react";

import { resolveUploadUrl } from "@/lib/announcements/format";
import type { AnnouncementAttachmentDTO } from "@/types/announcement";

export interface NewsLightboxProps {
  readonly images: readonly AnnouncementAttachmentDTO[];
  readonly activeIndex: number | null;
  readonly onClose: () => void;
  readonly onChangeIndex: (nextIndex: number) => void;
}

export function NewsLightbox({
  images,
  activeIndex,
  onClose,
  onChangeIndex,
}: NewsLightboxProps) {
  // หน้าต่างแสดงรูปภาพข่าวประชาสัมพันธ์แบบเต็มจอสำหรับผู้ใช้ทั่วไป
  const isOpen =
    activeIndex !== null && activeIndex >= 0 && activeIndex < images.length;
  const currentImage = isOpen ? images[activeIndex] : null;

  React.useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen || activeIndex === null) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowLeft" && images.length > 1) {
        event.preventDefault();
        onChangeIndex((activeIndex - 1 + images.length) % images.length);
      } else if (event.key === "ArrowRight" && images.length > 1) {
        event.preventDefault();
        onChangeIndex((activeIndex + 1) % images.length);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, activeIndex, images.length, onClose, onChangeIndex]);

  if (!isOpen || !currentImage || activeIndex === null) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ดูรูปภาพข่าวประชาสัมพันธ์"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="relative flex max-h-[90dvh] w-full max-w-4xl flex-col items-center gap-3"
      >
        <div className="flex w-full items-center justify-between text-white">
          <span className="truncate font-secondary text-xs text-white/80 sm:text-sm">
            {currentImage.fileName} ({activeIndex + 1} / {images.length})
          </span>
          <div className="flex items-center gap-2">
            <a
              href={resolveUploadUrl(currentImage.filePath)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 font-secondary text-xs text-white transition-colors hover:bg-white/20"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>เปิดแท็บใหม่</span>
            </a>
            <a
              href={resolveUploadUrl(currentImage.filePath, {
                download: true,
                fileName: currentImage.fileName,
              })}
              download={currentImage.fileName}
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue px-3 py-1.5 font-secondary text-xs font-medium text-white transition-colors hover:bg-button-primary"
            >
              <Download className="h-3.5 w-3.5" />
              <span>ดาวน์โหลด</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดรูปภาพ"
              className="rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative flex w-full items-center justify-center">
          {images.length > 1 && (
            <button
              type="button"
              onClick={() =>
                onChangeIndex((activeIndex - 1 + images.length) % images.length)
              }
              aria-label="รูปก่อนหน้า"
              className="absolute left-2 z-10 rounded-full bg-black/50 p-2.5 text-white transition-colors hover:bg-black/75"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}

          <img
            src={currentImage.filePath}
            alt={currentImage.fileName}
            className="max-h-[80dvh] w-auto rounded-2xl object-contain shadow-2xl"
          />

          {images.length > 1 && (
            <button
              type="button"
              onClick={() => onChangeIndex((activeIndex + 1) % images.length)}
              aria-label="รูปถัดไป"
              className="absolute right-2 z-10 rounded-full bg-black/50 p-2.5 text-white transition-colors hover:bg-black/75"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
