import Link from "next/link";
import { ArrowRight, Calendar, FileText, ImageIcon, Megaphone } from "lucide-react";

import { NewsDocumentCover } from "@/app/components/news/NewsDocumentCover";
import { buttonVariants } from "@/app/components/ui/Button";
import {
  extractAnnouncementPreview,
  formatThaiAnnouncementDate,
  getAnnouncementCoverImage,
} from "@/lib/announcements/format";
import { cn } from "@/lib/utils";
import type { PublicAnnouncementItemDTO } from "@/types/announcement";

export interface NewsFeaturedCardProps {
  readonly item: PublicAnnouncementItemDTO;
}

export function NewsFeaturedCard({ item }: NewsFeaturedCardProps) {
  // การ์ดประกาศเด่นแบบภาพเต็มใบพร้อมข้อความทับด้านล่างและลิงก์เปิดหน้าอ่านรายละเอียด
  const cover = getAnnouncementCoverImage(item.attachments);
  const { title } = extractAnnouncementPreview(item.plainText, item.attachments);
  const dateLabel = formatThaiAnnouncementDate(item.createdAt);
  const imageCount = item.attachments.filter((a) => a.kind === "image").length;
  const pdfCount = item.attachments.filter((a) => a.kind === "pdf").length;

  return (
    <Link
      href={`/news/${item.id}`}
      className={cn(
        "group relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-[22px] shadow-[0_10px_30px_rgba(15,23,42,0.12)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(37,99,235,0.2)] focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:outline-none sm:min-h-[410px]",
        cover
          ? "bg-card"
          : "border border-brand-blue/25 bg-white hover:border-brand-blue/45"
      )}
    >
      {/* ภาพพื้นหลังเต็มใบหรือพื้นหลังรูปเอกสารกรณีไม่มีรูป */}
      {cover ? (
        <img
          src={cover.filePath}
          alt={title}
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <NewsDocumentCover
          hasPdf={pdfCount > 0}
          offsetForOverlay
          className="absolute inset-0"
        />
      )}

      {/* Gradient Overlay เพื่อให้อ่านตัวอักษรด้านล่างได้ชัดเจน */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-0",
          cover
            ? "bg-gradient-to-t from-slate-950/95 via-slate-950/45 to-slate-950/20"
            : "bg-gradient-to-t from-white via-white/75 to-transparent"
        )}
      />

      {/* แถบด้านบน: ป้ายหมวดหมู่และจำนวนไฟล์แนบ */}
      <div className="relative z-10 flex items-start justify-between gap-2 p-5">
        <span className="inline-flex max-w-[75%] items-center gap-1.5 rounded-full bg-card/85 px-3 py-1.5 font-secondary text-xs font-medium text-white backdrop-blur-md">
          <Megaphone className="h-3.5 w-3.5 shrink-0 text-brand-yellow" />
          <span className="truncate">{item.categoryLabel}</span>
        </span>

        {(imageCount > 1 || pdfCount > 0) && (
          <div className="flex items-center gap-1.5">
            {imageCount > 1 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 font-secondary text-[11px] font-medium text-white backdrop-blur-sm">
                <ImageIcon className="h-3 w-3 text-brand-yellow" />
                {imageCount}
              </span>
            )}
            {pdfCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 font-secondary text-[11px] font-medium text-white backdrop-blur-sm">
                <FileText className="h-3 w-3 text-brand-yellow" />
                PDF
              </span>
            )}
          </div>
        )}
      </div>

      {/* เนื้อหาด้านล่าง: หัวเรื่อง, วันเวลา, ปุ่มรายละเอียด */}
      <div className="relative z-10 flex flex-col gap-3 p-5 pt-10">
        <div className="space-y-1.5">
          <h3
            className={cn(
              "line-clamp-2 font-primary text-lg leading-snug font-bold sm:text-xl",
              cover ? "text-white" : "text-slate-900"
            )}
          >
            {title}
          </h3>
          <div
            className={cn(
              "flex items-center gap-1.5 font-secondary text-xs sm:text-sm",
              cover ? "text-white/80" : "text-slate-500"
            )}
          >
            <Calendar
              className={cn(
                "h-3.5 w-3.5 shrink-0",
                cover ? "text-brand-yellow" : "text-brand-blue"
              )}
            />
            <span>{dateLabel}</span>
          </div>
        </div>

        <span
          className={cn(
            buttonVariants({ variant: "primary", size: "full" }),
            "font-semibold shadow-sm"
          )}
        >
          <span>รายละเอียด</span>
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}
