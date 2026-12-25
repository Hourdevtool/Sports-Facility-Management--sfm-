"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Download,
  FileText,
  ImageIcon,
  Megaphone,
} from "lucide-react";

import { NewsLightbox } from "@/app/components/news/NewsLightbox";
import { Card } from "@/app/components/ui/Card";
import {
  extractAnnouncementPreview,
  formatThaiAnnouncementDate,
} from "@/lib/announcements/format";
import { sanitizeRichTextHtml } from "@/lib/sanitize-html";
import type { PublicAnnouncementItemDTO } from "@/types/announcement";

export interface NewsDetailViewProps {
  readonly item: PublicAnnouncementItemDTO;
}

export function NewsDetailView({ item }: NewsDetailViewProps) {
  // หน้าแสดงรายละเอียดข่าวประชาสัมพันธ์ฉบับเต็มสำหรับผู้ใช้ทั่วไป
  const [lightboxIndex, setLightboxIndex] = React.useState<number | null>(null);

  const images = React.useMemo(
    () => item.attachments.filter((a) => a.kind === "image"),
    [item.attachments]
  );
  const pdfs = React.useMemo(
    () => item.attachments.filter((a) => a.kind === "pdf"),
    [item.attachments]
  );

  const preview = extractAnnouncementPreview(item.plainText, item.attachments);
  const safeHtml = React.useMemo(
    () => sanitizeRichTextHtml(item.descriptionHtml),
    [item.descriptionHtml]
  );

  return (
    <div className="space-y-8">
      {/* ปุ่มย้อนกลับไปหน้ารวมประชาสัมพันธ์ */}
      <div>
        <Link
          href="/news"
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 font-primary text-sm font-medium text-slate-700 shadow-xs transition-colors hover:border-brand-blue/40 hover:text-brand-blue"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>กลับไปหน้าประชาสัมพันธ์</span>
        </Link>
      </div>

      <Card className="overflow-hidden p-6 sm:p-10">
        {/* ส่วนหัวประกาศ */}
        <header className="space-y-4 border-b border-slate-100 pb-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue/10 px-3.5 py-1.5 font-secondary text-xs font-medium text-brand-blue">
              <Megaphone className="h-3.5 w-3.5" />
              {item.categoryLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 font-secondary text-xs text-slate-500 sm:text-sm">
              <Calendar className="h-4 w-4 text-brand-blue" />
              เผยแพร่เมื่อ {formatThaiAnnouncementDate(item.createdAt)}
            </span>
          </div>

          <h1 className="font-primary text-2xl leading-snug font-bold tracking-tight text-slate-900 sm:text-4xl">
            {preview.title}
          </h1>
        </header>

        {/* แกลเลอรีรูปภาพประกอบ */}
        {images.length > 0 && (
          <section className="mt-6 space-y-3">
            <div className="flex items-center gap-2 font-primary text-sm font-semibold text-slate-800">
              <ImageIcon className="h-4 w-4 text-brand-blue" />
              <span>รูปภาพประกอบ ({images.length})</span>
            </div>

            <div
              className={
                images.length === 1
                  ? "grid grid-cols-1 gap-4"
                  : "grid grid-cols-1 gap-4 sm:grid-cols-2"
              }
            >
              {images.map((img, index) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setLightboxIndex(index)}
                  className="group relative cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 text-left focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:outline-none"
                >
                  <img
                    src={img.filePath}
                    alt={img.fileName}
                    className={
                      images.length === 1
                        ? "max-h-[520px] w-full object-contain transition-transform duration-300 group-hover:scale-[1.01]"
                        : "h-64 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    }
                  />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* เนื้อหาประกาศฉบับเต็ม */}
        <section className="mt-8">
          {safeHtml ? (
            <div
              className="prose prose-slate max-w-none font-secondary text-base leading-relaxed text-slate-700 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5"
              dangerouslySetInnerHTML={{ __html: safeHtml }}
            />
          ) : (
            <p className="font-secondary text-sm text-slate-500">
              ไม่มีข้อความรายละเอียดเพิ่มเติม
            </p>
          )}
        </section>

        {/* เอกสาร PDF แนบ */}
        {pdfs.length > 0 && (
          <section className="mt-8 space-y-3 border-t border-slate-100 pt-6">
            <h2 className="font-primary text-base font-semibold text-slate-900">
              เอกสารแนบ ({pdfs.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {pdfs.map((pdf) => (
                <a
                  key={pdf.id}
                  href={pdf.filePath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 transition-colors hover:border-brand-blue/40 hover:bg-brand-blue/5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-blue/10 text-brand-blue">
                      <FileText className="h-5 w-5" />
                    </div>
                    <span className="truncate font-secondary text-sm font-medium text-slate-800">
                      {pdf.fileName}
                    </span>
                  </div>
                  <Download className="h-4 w-4 shrink-0 text-slate-500" />
                </a>
              ))}
            </div>
          </section>
        )}
      </Card>

      <NewsLightbox
        images={images}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={setLightboxIndex}
      />
    </div>
  );
}
