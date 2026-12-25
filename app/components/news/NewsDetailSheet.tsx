"use client";

import * as React from "react";
import { Calendar, Download, FileText, Megaphone } from "lucide-react";

import { NewsLightbox } from "@/app/components/news/NewsLightbox";
import { SlideOverSheet } from "@/app/components/ui/SlideOverSheet";
import {
  extractAnnouncementPreview,
  formatThaiAnnouncementDate,
} from "@/lib/announcements/format";
import { sanitizeRichTextHtml } from "@/lib/sanitize-html";
import type { PublicAnnouncementItemDTO } from "@/types/announcement";

export interface NewsDetailSheetProps {
  readonly item: PublicAnnouncementItemDTO | null;
  readonly onClose: () => void;
}

export function NewsDetailSheet({ item, onClose }: NewsDetailSheetProps) {
  // หน้าต่างเลื่อนข้างสำหรับอ่านเนื้อหาประกาศฉบับเต็ม ดูรูปภาพ และดาวน์โหลดเอกสาร PDF
  const [lightboxIndex, setLightboxIndex] = React.useState<number | null>(null);

  const images = React.useMemo(
    () => item?.attachments.filter((a) => a.kind === "image") ?? [],
    [item]
  );
  const pdfs = React.useMemo(
    () => item?.attachments.filter((a) => a.kind === "pdf") ?? [],
    [item]
  );

  const preview = item
    ? extractAnnouncementPreview(item.plainText, item.attachments)
    : null;

  const safeHtml = React.useMemo(
    () => (item ? sanitizeRichTextHtml(item.descriptionHtml) : ""),
    [item]
  );

  return (
    <>
      <SlideOverSheet
        open={item !== null}
        onClose={onClose}
        onCloseComplete={() => setLightboxIndex(null)}
        title={preview?.title ?? "รายละเอียดประกาศ"}
        description={
          item
            ? `เผยแพร่เมื่อ ${formatThaiAnnouncementDate(item.createdAt)}`
            : undefined
        }
        defaultWidth={560}
      >
        {item && (
          <div className="space-y-6">
            {/* ข้อมูลหมวดหมู่ประกาศและวันที่ */}
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-slate-50 px-4 py-3 font-secondary text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                <Megaphone className="h-3.5 w-3.5 text-brand-blue" />
                {item.categoryLabel}
              </span>
              <span className="text-slate-300">•</span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-brand-blue" />
                {formatThaiAnnouncementDate(item.createdAt)}
              </span>
            </div>

            {/* แกลเลอรีรูปภาพ */}
            {images.length > 0 && (
              <div
                className={
                  images.length === 1
                    ? "grid grid-cols-1 gap-3"
                    : "grid grid-cols-2 gap-3"
                }
              >
                {images.map((img, index) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setLightboxIndex(index)}
                    className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 text-left focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:outline-none"
                  >
                    <img
                      src={img.filePath}
                      alt={img.fileName}
                      className={
                        images.length === 1
                          ? "max-h-72 w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                          : "h-40 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      }
                    />
                  </button>
                ))}
              </div>
            )}

            {/* เนื้อหา HTML ที่ผ่านการกรองความปลอดภัยแล้ว */}
            {safeHtml ? (
              <div
                className="prose prose-sm max-w-none font-secondary leading-relaxed text-slate-700 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5"
                dangerouslySetInnerHTML={{ __html: safeHtml }}
              />
            ) : (
              <p className="font-secondary text-sm text-slate-500">
                ไม่มีข้อความรายละเอียดเพิ่มเติม
              </p>
            )}

            {/* รายการเอกสาร PDF แนบ */}
            {pdfs.length > 0 && (
              <div className="space-y-2.5 border-t border-slate-100 pt-4">
                <h4 className="font-primary text-sm font-semibold text-slate-900">
                  เอกสารแนบ ({pdfs.length})
                </h4>
                <div className="space-y-2">
                  {pdfs.map((pdf) => (
                    <a
                      key={pdf.id}
                      href={pdf.filePath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 transition-colors hover:border-brand-blue/40 hover:bg-slate-50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-blue/10 text-brand-blue">
                          <FileText className="h-4 w-4" />
                        </div>
                        <span className="truncate font-secondary text-sm font-medium text-slate-800">
                          {pdf.fileName}
                        </span>
                      </div>
                      <Download className="h-4 w-4 shrink-0 text-slate-400" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </SlideOverSheet>

      <NewsLightbox
        images={images}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
      />
    </>
  );
}
