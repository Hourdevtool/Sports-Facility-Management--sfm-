"use client";

import * as React from "react";
import {
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  MoreHorizontal,
  Pencil,
  Trash2,
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/app/components/ui/dropdown-menu";
import { getThaiInitial } from "@/lib/navigation/sidebar";
import { sanitizeRichTextHtml } from "@/lib/sanitize-html";
import { cn } from "@/lib/utils";
import type {
  AnnouncementAttachmentDTO,
  AnnouncementItemDTO,
} from "@/types/announcement";

const ABSOLUTE_FORMATTER = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Bangkok",
});

function subscribeMinuteTick(onChange: () => void): () => void {
  const id = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(id);
}

function getMinuteSnapshot(): number {
  return Math.floor(Date.now() / 60_000);
}

function getServerMinuteSnapshot(): number {
  return 0;
}

function formatAnnouncementTimestamp(
  isoString: string,
  currentMinute: number
): string {
  // แปลงเวลาสร้างประกาศ: เรนเดอร์แรกเป็นวันที่แบบเต็ม แล้วค่อยอัปเกรดเป็นแบบสัมพัทธ์หลัง mount
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  if (currentMinute > 0) {
    const diffSec = Math.floor((currentMinute * 60_000 - date.getTime()) / 1000);
    if (diffSec >= -60 && diffSec < 60) return "เมื่อสักครู่";
    if (diffSec >= 60 && diffSec < 3600) {
      return `${Math.floor(diffSec / 60)} นาทีที่แล้ว`;
    }
    if (diffSec >= 3600 && diffSec < 86_400) {
      return `${Math.floor(diffSec / 3600)} ชั่วโมงที่แล้ว`;
    }
  }

  return ABSOLUTE_FORMATTER.format(date);
}

export interface AnnouncementFeedCardProps {
  readonly post: AnnouncementItemDTO;
  readonly onEdit: (post: AnnouncementItemDTO) => void;
  readonly onDelete: (post: AnnouncementItemDTO) => void;
  readonly onOpenLightbox: (
    images: readonly AnnouncementAttachmentDTO[],
    index: number
  ) => void;
  readonly isBusy?: boolean;
  readonly isLatest?: boolean;
}

export function AnnouncementFeedCard({
  post,
  onEdit,
  onDelete,
  onOpenLightbox,
  isBusy = false,
  isLatest = false,
}: AnnouncementFeedCardProps) {
  // การ์ดแสดงประกาศประชาสัมพันธ์พร้อมแกลเลอรีรูปภาพและเอกสารแนบ PDF
  const [expanded, setExpanded] = React.useState<boolean>(false);
  const [isOverflowing, setIsOverflowing] = React.useState<boolean>(false);
  const bodyId = React.useId();
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const currentMinute = React.useSyncExternalStore(
    subscribeMinuteTick,
    getMinuteSnapshot,
    getServerMinuteSnapshot
  );

  const safeHtml = React.useMemo(
    () => sanitizeRichTextHtml(post.descriptionHtml),
    [post.descriptionHtml]
  );

  const imageAttachments = React.useMemo(
    () => post.attachments.filter((item) => item.kind === "image"),
    [post.attachments]
  );

  const pdfAttachments = React.useMemo(
    () => post.attachments.filter((item) => item.kind === "pdf"),
    [post.attachments]
  );

  React.useEffect(() => {
    // วัดเฉพาะตอนย่อ เพราะตอนขยายไม่มี line-clamp ให้เทียบ
    const el = bodyRef.current;
    if (!el || expanded || typeof ResizeObserver === "undefined") return;
    const measure = () => setIsOverflowing(el.scrollHeight > el.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, safeHtml]);

  const showToggle = expanded || isOverflowing;
  const authorInitial = getThaiInitial(post.author.fullName);
  const authorSubtitle = post.author.committeePosition || "คณะกรรมการบริหาร";
  const timestampLabel = formatAnnouncementTimestamp(post.createdAt, currentMinute);

  return (
    <article
      aria-busy={isBusy}
      className={cn(
        "group/card overflow-hidden rounded-[20px] border border-slate-200/90 bg-white transition-colors duration-150 hover:border-slate-300/90",
        isBusy && "opacity-60"
      )}
    >
      {/* Post Header — calm author metadata */}
      <header className="flex items-start justify-between gap-3 px-5 pt-4 pb-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-surface/10 font-primary text-xs font-semibold text-navy-surface"
          >
            {authorInitial}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <p className="truncate font-secondary text-sm font-medium text-slate-700">
                {post.author.fullName}
              </p>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-secondary text-xs font-normal text-slate-600">
                {authorSubtitle}
              </span>
              {isLatest ? (
                <span className="rounded-full border border-gold-300 bg-gold-100 px-2.5 py-0.5 font-secondary text-xs font-medium text-gold-900">
                  ล่าสุด
                </span>
              ) : null}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-secondary text-xs text-slate-500">
              <time dateTime={post.createdAt} suppressHydrationWarning>
                {timestampLabel}
              </time>
              {isBusy ? (
                <span role="status" className="inline-flex items-center gap-1 text-slate-600">
                  <Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  กำลังลบ...
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onEdit(post)}
            aria-label="แก้ไขประกาศนี้"
            className="hidden size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 opacity-0 transition-[opacity,background-color,color] duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 group-hover/card:opacity-100 group-focus-within/card:opacity-100 disabled:pointer-events-none disabled:cursor-not-allowed sm:inline-flex"
          >
            <Pencil className="size-4" aria-hidden="true" />
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={isBusy}
              aria-label="ตัวเลือกเพิ่มเติมสำหรับประกาศนี้"
              className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 disabled:pointer-events-none disabled:cursor-not-allowed"
            >
              <MoreHorizontal className="size-5" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onClick={() => onEdit(post)}>
                <Pencil className="size-4" aria-hidden="true" />
                <span>แก้ไขประกาศ</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => onDelete(post)}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                <span>ลบประกาศ</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* RichText Body — primary visual lead */}
      {safeHtml ? (
        <div className="px-5 pt-1 pb-4 sm:px-6">
          <div
            id={bodyId}
            ref={bodyRef}
            className={cn(
              "max-w-[65ch] break-words font-secondary text-base leading-relaxed text-slate-900 [&_b]:font-semibold [&_b]:text-slate-950 [&_div+div]:mt-1.5 [&_li]:my-0.5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p+p]:mt-2.5 [&_strong]:font-semibold [&_strong]:text-slate-950 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5",
              !expanded && "line-clamp-5"
            )}
            dangerouslySetInnerHTML={{ __html: safeHtml }}
          />
          {showToggle ? (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={bodyId}
              onClick={() => setExpanded((prev) => !prev)}
              className="mt-1 inline-flex min-h-10 cursor-pointer items-center rounded-md py-1.5 font-secondary text-sm font-medium text-brand-blue transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
            >
              {expanded ? "ย่อข้อความ" : "อ่านเพิ่มเติม"}
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Adaptive Image Gallery (IG / Facebook Style) */}
      {imageAttachments.length > 0 ? (
        <div className="px-5 pb-4 sm:px-6">
          {imageAttachments.length === 1 ? (
            <button
              type="button"
              onClick={() => onOpenLightbox(imageAttachments, 0)}
              aria-label="เปิดดูรูปภาพประกอบแบบเต็มจอ"
              className="group relative block w-full cursor-pointer overflow-hidden rounded-2xl border border-slate-100 bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/50"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageAttachments[0].filePath}
                alt="รูปภาพประกอบประกาศ"
                loading="lazy"
                className="max-h-[460px] w-full object-cover transition-transform duration-300 group-hover:scale-[1.01] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
            </button>
          ) : imageAttachments.length === 2 ? (
            <div className="grid grid-cols-2 gap-1.5 overflow-hidden rounded-2xl border border-slate-100">
              {imageAttachments.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => onOpenLightbox(imageAttachments, idx)}
                  aria-label={`เปิดดูรูปภาพประกอบที่ ${idx + 1}`}
                  className="group relative aspect-[4/3] w-full cursor-pointer overflow-hidden bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.filePath}
                    alt={`รูปภาพประกอบประกาศ ${idx + 1}`}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                </button>
              ))}
            </div>
          ) : imageAttachments.length === 3 ? (
            <div className="grid grid-cols-2 grid-rows-2 gap-1.5 overflow-hidden rounded-2xl border border-slate-100">
              <button
                type="button"
                onClick={() => onOpenLightbox(imageAttachments, 0)}
                aria-label="เปิดดูรูปภาพประกอบที่ 1"
                className="group relative row-span-2 aspect-[4/5] w-full cursor-pointer overflow-hidden bg-slate-50 sm:aspect-auto sm:h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageAttachments[0].filePath}
                  alt="รูปภาพประกอบประกาศ 1"
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
              </button>
              {imageAttachments.slice(1, 3).map((img, offset) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => onOpenLightbox(imageAttachments, offset + 1)}
                  aria-label={`เปิดดูรูปภาพประกอบที่ ${offset + 2}`}
                  className="group relative aspect-[4/3] w-full cursor-pointer overflow-hidden bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.filePath}
                    alt={`รูปภาพประกอบประกาศ ${offset + 2}`}
                    loading="lazy"
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-1.5 overflow-hidden rounded-2xl border border-slate-100">
              {imageAttachments.slice(0, 4).map((img, idx) => {
                const remainingCount = imageAttachments.length - 4;
                const showOverflow = idx === 3 && remainingCount > 0;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => onOpenLightbox(imageAttachments, idx)}
                    aria-label={
                      showOverflow
                        ? `เปิดดูรูปภาพประกอบเพิ่มเติมอีก ${remainingCount} รูป`
                        : `เปิดดูรูปภาพประกอบที่ ${idx + 1}`
                    }
                    className="group relative aspect-[4/3] w-full cursor-pointer overflow-hidden bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.filePath}
                      alt={`รูปภาพประกอบประกาศ ${idx + 1}`}
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                    />
                    {showOverflow ? (
                      <span className="absolute inset-0 flex items-center justify-center bg-slate-950/55 font-primary text-2xl font-bold text-white">
                        +{remainingCount}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* PDF Document Attachments */}
      {pdfAttachments.length > 0 ? (
        <div className="space-y-2 px-5 pb-4 sm:px-6">
          {pdfAttachments.map((doc) => (
            <a
              key={doc.id}
              href={doc.filePath}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/75 px-3.5 py-2.5 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-navy-surface/10 text-navy-surface">
                  <FileText className="size-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-secondary text-sm font-medium text-slate-900">
                    {doc.fileName}
                  </p>
                  <p className="font-secondary text-xs text-slate-500">
                    เอกสารแนบ PDF · คลิกเพื่อเปิดดู
                  </p>
                </div>
              </div>
              <ExternalLink
                className="size-4 shrink-0 text-slate-400 transition-colors group-hover:text-brand-blue"
                aria-hidden="true"
              />
            </a>
          ))}
        </div>
      ) : null}

      {/* Quiet Attachment Summary Footer */}
      {post.attachments.length > 0 ? (
        <footer className="flex items-center gap-4 border-t border-slate-100 px-5 py-3 font-secondary text-xs text-slate-500 sm:px-6">
          {imageAttachments.length > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <ImageIcon className="size-3.5 text-slate-400" aria-hidden="true" />
              <span className="tabular-nums">
                รูปภาพ {imageAttachments.length} รูป
              </span>
            </span>
          ) : null}
          {pdfAttachments.length > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <FileText className="size-3.5 text-slate-400" aria-hidden="true" />
              <span className="tabular-nums">
                เอกสาร {pdfAttachments.length} ไฟล์
              </span>
            </span>
          ) : null}
        </footer>
      ) : null}
    </article>
  );
}
