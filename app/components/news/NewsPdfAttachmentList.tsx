"use client";

import * as React from "react";
import { Download, ExternalLink, Eye, FileText, X } from "lucide-react";

import { resolveUploadUrl } from "@/lib/announcements/format";
import { cn } from "@/lib/utils";
import type { AnnouncementAttachmentDTO } from "@/types/announcement";

export interface NewsPdfAttachmentListProps {
  readonly pdfs: readonly AnnouncementAttachmentDTO[];
  readonly columns?: 1 | 2;
  readonly className?: string;
}

export function NewsPdfAttachmentList({
  pdfs,
  columns = 1,
  className,
}: NewsPdfAttachmentListProps) {
  // รายการเอกสาร PDF แนบ พร้อมหน้าต่างเปิดดูเอกสารภายในหน้าเว็บและปุ่มดาวน์โหลด
  const [previewPdf, setPreviewPdf] =
    React.useState<AnnouncementAttachmentDTO | null>(null);

  React.useEffect(() => {
    if (!previewPdf) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setPreviewPdf(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [previewPdf]);

  if (pdfs.length === 0) return null;

  return (
    <>
      <div
        className={cn(
          "grid grid-cols-1 gap-3",
          columns === 2 && "sm:grid-cols-2",
          className
        )}
      >
        {pdfs.map((pdf) => {
          const downloadUrl = resolveUploadUrl(pdf.filePath, {
            download: true,
            fileName: pdf.fileName,
          });

          return (
            <div
              key={pdf.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 transition-colors hover:border-brand-blue/35 hover:bg-brand-blue/[0.03] sm:flex-row sm:items-center sm:px-4"
            >
              <button
                type="button"
                onClick={() => setPreviewPdf(pdf)}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:outline-none"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-secondary text-sm font-medium text-slate-800 hover:text-brand-blue">
                    {pdf.fileName}
                  </p>
                  <p className="font-secondary text-[11px] text-slate-500">
                    เอกสาร PDF
                  </p>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewPdf(pdf)}
                  aria-label={`เปิดดูไฟล์ ${pdf.fileName}`}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 font-primary text-xs font-semibold text-slate-700 transition-colors hover:border-brand-blue/40 hover:text-brand-blue sm:flex-initial"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>เปิดดู</span>
                </button>
                <a
                  href={downloadUrl}
                  download={pdf.fileName}
                  aria-label={`ดาวน์โหลดไฟล์ ${pdf.fileName}`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-blue px-3 py-2 font-primary text-xs font-semibold text-white transition-colors hover:bg-button-primary sm:flex-initial"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>ดาวน์โหลด</span>
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* หน้าต่างเปิดดูเอกสาร PDF แบบเต็มหน้าจอ */}
      {previewPdf && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`เปิดดูเอกสาร ${previewPdf.fileName}`}
          className="fixed inset-0 z-50 flex h-dvh w-screen flex-col bg-slate-900"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-4 py-2.5 text-white sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-blue/20 text-brand-yellow">
                <FileText className="h-4 w-4" />
              </div>
              <span className="truncate font-secondary text-sm font-semibold text-white">
                {previewPdf.fileName}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <a
                href={resolveUploadUrl(previewPdf.filePath)}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 font-primary text-xs font-semibold text-white transition-colors hover:bg-white/20 sm:inline-flex"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>เปิดแท็บใหม่</span>
              </a>
              <a
                href={resolveUploadUrl(previewPdf.filePath, {
                  download: true,
                  fileName: previewPdf.fileName,
                })}
                download={previewPdf.fileName}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-blue px-3 py-1.5 font-primary text-xs font-semibold text-white transition-colors hover:bg-button-primary"
              >
                <Download className="h-3.5 w-3.5" />
                <span>ดาวน์โหลด</span>
              </a>
              <button
                type="button"
                onClick={() => setPreviewPdf(null)}
                aria-label="ปิดหน้าต่างเอกสาร"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <iframe
            src={resolveUploadUrl(previewPdf.filePath)}
            title={previewPdf.fileName}
            className="h-full w-full flex-1 border-0 bg-slate-800"
          />
        </div>
      )}
    </>
  );
}
