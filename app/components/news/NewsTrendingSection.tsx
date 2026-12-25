import Link from "next/link";
import { ArrowRight, Calendar, FileText, Megaphone } from "lucide-react";

import { Card } from "@/app/components/ui/Card";
import {
  extractAnnouncementPreview,
  formatThaiAnnouncementDate,
  getAnnouncementCoverImage,
} from "@/lib/announcements/format";
import type { PublicAnnouncementItemDTO } from "@/types/announcement";

export interface NewsTrendingSectionProps {
  readonly items: readonly PublicAnnouncementItemDTO[];
}

export function NewsTrendingSection({ items }: NewsTrendingSectionProps) {
  // แสดงข่าวสารเพิ่มเติมแบบ 1 การ์ดใหญ่ฝั่งซ้าย และรายการย่อยฝั่งขวาพร้อมลิงก์เปิดหน้ารายละเอียด
  if (items.length === 0) return null;

  const leadItem = items[0];
  const sideItems = items.slice(1, 4);
  const extraItems = items.slice(4);

  const leadCover = getAnnouncementCoverImage(leadItem.attachments);
  const leadPreview = extractAnnouncementPreview(
    leadItem.plainText,
    leadItem.attachments
  );

  return (
    <section className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-primary text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            <span className="text-brand-blue">ข่าวสาร</span>{" "}
            <span>และประกาศอื่นๆ</span>
          </h2>
          <p className="mt-1 font-secondary text-sm text-slate-500">
            อัปเดตข่าวประชาสัมพันธ์ เอกสารประกาศ และรายละเอียดเพิ่มเติม
          </p>
        </div>
      </div>

      {/* กริดแบบ 1 ใหญ่ซ้าย + 3 เล็กขวา */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* การ์ดข่าวใหญ่ฝั่งซ้าย */}
        <Link href={`/news/${leadItem.id}`} className="group lg:col-span-6">
          <Card className="flex h-full flex-col overflow-hidden p-0 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(37,99,235,0.12)]">
            <div className="relative h-56 w-full overflow-hidden bg-slate-100 sm:h-64">
              {leadCover ? (
                <img
                  src={leadCover.filePath}
                  alt={leadPreview.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-blue/10 via-gold-50 to-brand-yellow/20">
                  <Megaphone className="h-12 w-12 text-brand-blue/60" />
                </div>
              )}
            </div>

            <div className="flex flex-1 flex-col justify-between gap-4 p-6">
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 font-secondary text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5 text-brand-blue" />
                  <span>{formatThaiAnnouncementDate(leadItem.createdAt)}</span>
                </div>
                <h3 className="line-clamp-2 font-primary text-xl font-bold text-slate-900 transition-colors group-hover:text-brand-blue">
                  {leadPreview.title}
                </h3>
                <p className="line-clamp-2 font-secondary text-sm leading-relaxed text-slate-600">
                  {leadPreview.summary}
                </p>
              </div>

              <div className="inline-flex items-center gap-1.5 font-primary text-sm font-semibold text-brand-blue">
                <span>อ่านเพิ่มเติม</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </div>
            </div>
          </Card>
        </Link>

        {/* รายการข่าวย่อยฝั่งขวา */}
        {sideItems.length > 0 && (
          <div className="flex flex-col gap-4 lg:col-span-6">
            {sideItems.map((item) => {
              const cover = getAnnouncementCoverImage(item.attachments);
              const preview = extractAnnouncementPreview(
                item.plainText,
                item.attachments
              );
              const hasPdf = item.attachments.some((a) => a.kind === "pdf");

              return (
                <Link
                  key={item.id}
                  href={`/news/${item.id}`}
                  className="group block"
                >
                  <Card className="flex items-center gap-4 p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(37,99,235,0.12)] sm:p-4">
                    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-slate-100 sm:h-28 sm:w-28">
                      {cover ? (
                        <img
                          src={cover.filePath}
                          alt={preview.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-card to-brand-blue text-brand-yellow">
                          {hasPdf ? (
                            <FileText className="h-8 w-8" />
                          ) : (
                            <Megaphone className="h-8 w-8" />
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex items-center gap-1.5 font-secondary text-xs text-slate-500">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-brand-blue" />
                        <span>{formatThaiAnnouncementDate(item.createdAt)}</span>
                      </div>
                      <h3 className="line-clamp-2 font-primary text-base font-bold text-slate-900 transition-colors group-hover:text-brand-blue">
                        {preview.title}
                      </h3>
                      <span className="inline-flex items-center gap-1 font-primary text-xs font-semibold text-brand-blue">
                        <span>อ่านเพิ่มเติม</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                      </span>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* รายการเพิ่มเติมหากมีมากกว่า 4 รายการในหมวดนี้ */}
      {extraItems.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {extraItems.map((item) => {
            const preview = extractAnnouncementPreview(
              item.plainText,
              item.attachments
            );
            return (
              <Link
                key={item.id}
                href={`/news/${item.id}`}
                className="group block"
              >
                <Card className="flex h-full flex-col justify-between gap-3 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(37,99,235,0.12)]">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 font-secondary text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-brand-blue" />
                      <span>{formatThaiAnnouncementDate(item.createdAt)}</span>
                    </div>
                    <h3 className="line-clamp-2 font-primary text-base font-bold text-slate-900 group-hover:text-brand-blue">
                      {preview.title}
                    </h3>
                    <p className="line-clamp-2 font-secondary text-xs leading-relaxed text-slate-600">
                      {preview.summary}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 font-primary text-xs font-semibold text-brand-blue">
                    <span>อ่านเพิ่มเติม</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </span>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
