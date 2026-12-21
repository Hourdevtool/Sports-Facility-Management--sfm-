"use client";

import { ClipboardList, Clock, Wrench, CheckCircle2 } from "lucide-react";

import { Card } from "@/app/components/ui/Card";
import { cn } from "@/lib/utils";

export type ReportStatus = "IN_PROGRESS" | "COMPLETED" | "PENDING";

export interface ReportTrackingItem {
  readonly id: string;
  readonly title: string;
  readonly dateLabel: string;
  readonly status: ReportStatus;
}

const STATUS_BADGE_CONFIG: Readonly<
  Record<ReportStatus, { readonly label: string; readonly className: string }>
> = {
  IN_PROGRESS: {
    label: "กำลังซ่อม",
    className: "bg-[#FEF3C7] text-[#B45309]",
  },
  COMPLETED: {
    label: "ซ่อมเสร็จแล้ว",
    className: "bg-[#DCFCE7] text-[#15803D]",
  },
  PENDING: {
    label: "รอดำเนินการ",
    className: "bg-[#DBEAFE] text-[#1D4ED8]",
  },
};

interface ReportTrackingCardProps {
  readonly items: readonly ReportTrackingItem[];
}

export function ReportTrackingCard({ items }: ReportTrackingCardProps) {
  // การ์ดแสดงรายการติดตามสถานะเรื่องแจ้งปัญหาหรือคำอธิบายขั้นตอนเมื่อยังไม่มีรายการ
  return (
    <Card
      variant="default"
      size="auto"
      className="rounded-[22px] border border-slate-100 bg-white p-6 shadow-[0_4px_24px_rgba(15,23,42,0.04)] sm:p-7"
    >
      <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-primary text-lg font-bold text-slate-900">
              ติดตามเรื่องที่แจ้ง
            </h2>
            <p className="font-secondary text-xs text-slate-500">
              อัปเดตสถานะการดำเนินการแบบเรียลไทม์
            </p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 font-secondary text-xs font-semibold text-slate-600">
          {items.length} รายการ
        </span>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-400 shadow-xs">
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="font-secondary text-sm font-medium text-slate-600">
              ยังไม่มีรายการแจ้งปัญหา
            </p>
            <p className="font-secondary text-xs text-slate-400">
              เมื่อคุณส่งเรื่องแล้ว รายการจะแสดงสถานะที่นี่ทันที
            </p>
          </div>

          <div className="rounded-2xl bg-[#F4F6FA] p-4">
            <p className="mb-3 font-secondary text-xs font-semibold text-slate-700">
              ขั้นตอนการดำเนินการ
            </p>
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] text-[#1D4ED8]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="font-secondary text-xs text-slate-600">
                  <strong className="font-semibold text-slate-800">รอดำเนินการ</strong> — เจ้าหน้าที่รับเรื่องและตรวจสอบข้อมูล
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[#B45309]">
                  <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="font-secondary text-xs text-slate-600">
                  <strong className="font-semibold text-slate-800">กำลังซ่อม</strong> — ทีมช่างกำลังเข้าดำเนินการแก้ไข
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="font-secondary text-xs text-slate-600">
                  <strong className="font-semibold text-slate-800">ซ่อมเสร็จแล้ว</strong> — พร้อมกลับมาใช้งานตามปกติ
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-100">
          {items.map((item) => {
            const badge = STATUS_BADGE_CONFIG[item.status];
            return (
              <li
                key={item.id}
                className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-secondary text-sm font-semibold text-slate-900">
                    {item.title}
                  </p>
                  <p className="mt-0.5 font-secondary text-xs text-slate-400">
                    {item.dateLabel}
                  </p>
                </div>

                <span
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1 font-secondary text-xs font-semibold",
                    badge.className
                  )}
                >
                  {badge.label}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
