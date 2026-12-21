"use client";

import * as React from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  TriangleAlert,
  Upload,
  X,
} from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { cn } from "@/lib/utils";

export interface CsvPreviewErrorItem {
  readonly lineNumber: number;
  readonly message: string;
}

export interface CsvDropzoneProps {
  readonly fileName: string | null;
  readonly validCount: number;
  readonly invalidItems: readonly CsvPreviewErrorItem[];
  readonly helperColumnsText: string;
  readonly submitLabel: string;
  readonly isSubmitting?: boolean;
  readonly onSelectFile: (file: File | null) => void;
  readonly onClearFile: () => void;
  readonly onDownloadTemplate: () => void;
  readonly onConfirmImport: () => void;
}

export function CsvDropzone({
  fileName,
  validCount,
  invalidItems,
  helperColumnsText,
  submitLabel,
  isSubmitting = false,
  onSelectFile,
  onClearFile,
  onDownloadTemplate,
  onConfirmImport,
}: CsvDropzoneProps) {
  // พื้นที่สำหรับลากวางหรือเลือกไฟล์ CSV พร้อมแสดงผลตรวจสอบก่อนนำเข้าข้อมูล
  const [isDragging, setIsDragging] = React.useState<boolean>(false);
  const inputId = React.useId();
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const handleClear = () => {
    // ล้างค่าไฟล์ที่เลือกใน input และเรียก callback เพื่อรีเซ็ตสถานะ
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    onClearFile();
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          // อนุญาตให้วางไฟล์และเปิดไฮไลต์ขณะลากผ่าน
          e.preventDefault();
          setIsDragging(true);
        }}
        // ปิดไฮไลต์เมื่อลากไฟล์ออกจากพื้นที่
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          // รับไฟล์แรกที่ผู้ใช้วางลงในพื้นที่
          e.preventDefault();
          setIsDragging(false);
          onSelectFile(e.dataTransfer.files[0] ?? null);
        }}
        className={cn(
          "flex flex-col items-center justify-center rounded-xl border border-dashed px-5 py-7 text-center transition-colors duration-150",
          isDragging
            ? "border-brand-blue bg-blue-50/50"
            : "border-slate-300 bg-slate-50/60 hover:border-slate-400 hover:bg-slate-50"
        )}
      >
        <span className="inline-flex size-10 items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-700">
          <Upload className="size-4" aria-hidden="true" />
        </span>
        <p className="mt-3 font-primary text-sm font-semibold text-slate-900">
          ลากไฟล์ CSV มาวางที่นี่ หรือเลือกจากเครื่อง
        </p>
        <p className="mt-1 font-secondary text-xs text-slate-500">
          {helperColumnsText}
        </p>

        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => {
            // ส่งไฟล์ที่เลือกให้ตัวจัดการและรีเซ็ตค่า input เพื่อให้เลือกไฟล์เดิมซ้ำได้
            onSelectFile(e.target.files?.[0] ?? null);
            e.currentTarget.value = "";
          }}
          className="peer sr-only"
        />
        <label
          htmlFor={inputId}
          className="mt-4 inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-slate-200/90 bg-white px-3.5 font-primary text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 peer-focus-visible:border-brand-blue peer-focus-visible:ring-2 peer-focus-visible:ring-brand-blue/35"
        >
          เลือกไฟล์ .CSV
        </label>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="font-secondary text-xs font-medium text-slate-800">
            ดาวน์โหลดเทมเพลตตัวอย่าง
          </p>
          <p className="font-secondary text-xs text-slate-500">
            รองรับภาษาไทย (UTF-8) เปิดแก้ใน Excel ได้ทันที
          </p>
        </div>
        <button
          type="button"
          onClick={onDownloadTemplate}
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2.5 font-primary text-xs font-semibold text-brand-blue transition-colors hover:border-blue-200 hover:bg-blue-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/35"
        >
          <Download className="size-3.5" aria-hidden="true" />
          <span>ไฟล์ตัวอย่าง</span>
        </button>
      </div>

      {fileName ? (
        <div className="space-y-3 rounded-xl border border-slate-200/90 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <FileSpreadsheet
                className="size-4 shrink-0 text-brand-blue"
                aria-hidden="true"
              />
              <span className="truncate font-secondary text-xs font-semibold text-slate-900">
                {fileName}
              </span>
            </div>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleClear}
              aria-label="ยกเลิกไฟล์ CSV ที่เลือก"
              className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:pointer-events-none disabled:opacity-50"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200/80 bg-emerald-50/60 px-3 py-2">
              <CheckCircle2
                className="size-3.5 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span className="font-secondary text-xs font-medium text-emerald-900 tabular-nums">
                พร้อมนำเข้า {validCount}
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-red-200/80 bg-red-50/60 px-3 py-2">
              <TriangleAlert
                className="size-3.5 shrink-0 text-destructive"
                aria-hidden="true"
              />
              <span className="font-secondary text-xs font-medium text-red-900 tabular-nums">
                ไม่ผ่าน {invalidItems.length} แถว
              </span>
            </div>
          </div>

          {invalidItems.length > 0 ? (
            <ul className="max-h-28 space-y-1 overflow-y-auto rounded-lg border border-slate-200/70 bg-slate-50/70 p-2.5 font-secondary text-xs text-destructive">
              {invalidItems.map((item) => (
                // แสดงรายการข้อผิดพลาดของแต่ละแถวที่ไม่ผ่านการตรวจสอบ
                <li
                  key={`${item.lineNumber}-${item.message}`}
                  className="tabular-nums"
                >
                  แถวที่ {item.lineNumber}: {item.message}
                </li>
              ))}
            </ul>
          ) : null}

          <Button
            type="button"
            variant="primary"
            size="default"
            disabled={validCount === 0 || isSubmitting}
            aria-busy={isSubmitting}
            onClick={onConfirmImport}
            className="h-10 w-full rounded-lg font-semibold"
          >
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="size-4" aria-hidden="true" />
            )}
            <span>{isSubmitting ? "กำลังนำเข้าข้อมูล..." : submitLabel}</span>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
