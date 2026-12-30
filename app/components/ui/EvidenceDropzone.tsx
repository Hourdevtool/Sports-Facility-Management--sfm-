"use client";

import { useRef, useState } from "react";
import { FileText, Upload, X } from "lucide-react";

import { cn } from "@/lib/utils";

export interface EvidenceDropzoneProps {
  readonly label?: string;
  readonly promptText?: string;
  readonly hintText?: string;
  readonly file: File | null;
  readonly previewUrl: string | null;
  readonly error?: string | null;
  readonly errorId?: string;
  readonly compact?: boolean;
  readonly onSelectFile: (file: File | null) => void;
  readonly onClearFile: () => void;
  readonly onPreviewImage?: (url: string) => void;
}

export function EvidenceDropzone({
  label,
  promptText = "อัปโหลดภาพถ่าย / สลิป / ใบเสร็จ",
  hintText = "PNG, JPG, WebP หรือ PDF (ไม่เกิน 10MB)",
  file,
  previewUrl,
  error,
  errorId,
  compact = false,
  onSelectFile,
  onClearFile,
  onPreviewImage,
}: EvidenceDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClear = () => {
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    onClearFile();
  };

  return (
    <div className="space-y-2">
      {label ? (
        <p className="font-secondary text-xs font-semibold text-slate-800">
          {label}
        </p>
      ) : null}

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,application/pdf"
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(event) => onSelectFile(event.target.files?.[0] ?? null)}
      />

      {!file ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            setIsDragging(false);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragging(false);
            onSelectFile(event.dataTransfer.files[0] ?? null);
          }}
          aria-describedby={error && errorId ? errorId : undefined}
          className={cn(
            "flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[8px] border border-dashed px-4 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue",
            compact ? "py-4" : "py-6",
            isDragging
              ? "border-brand-blue bg-blue-50"
              : "border-brand-blue/50 bg-white hover:border-brand-blue hover:bg-blue-50/40",
          )}
        >
          <Upload
            className={cn(
              "pointer-events-none text-brand-blue",
              compact ? "h-4 w-4" : "h-5 w-5",
            )}
            aria-hidden="true"
          />
          <span className="pointer-events-none font-primary text-xs font-bold text-brand-blue">
            {promptText}
          </span>
          <span className="pointer-events-none font-secondary text-xs text-slate-600">
            {hintText}
          </span>
        </button>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-[8px] border border-slate-200 bg-white p-2.5">
          <div className="flex min-w-0 items-center gap-3">
            {previewUrl ? (
              onPreviewImage ? (
                <button
                  type="button"
                  onClick={() => onPreviewImage(previewUrl)}
                  aria-label="ขยายดูตัวอย่างภาพหลักฐาน"
                  className="group relative shrink-0 cursor-pointer overflow-hidden rounded-[6px] border border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="ตัวอย่างภาพหลักฐาน"
                    className="h-12 w-12 object-cover transition-opacity group-hover:opacity-85"
                  />
                </button>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="ตัวอย่างภาพหลักฐาน"
                  className="h-12 w-12 shrink-0 rounded-[6px] border border-slate-200 object-cover"
                />
              )
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[6px] border border-red-200 bg-red-50 text-destructive">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate font-secondary text-xs font-semibold text-slate-900">
                {file.name}
              </p>
              <p className="font-secondary text-xs text-slate-600 tabular-nums">
                {Math.max(1, Math.round(file.size / 1024))} KB
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClear}
            aria-label="ลบไฟล์หลักฐานที่เลือก"
            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue xl:size-9"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="font-secondary text-xs text-destructive"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
