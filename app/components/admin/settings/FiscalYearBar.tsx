"use client";

import { CalendarRange, Lock, LockOpen, Pencil, Plus } from "lucide-react";

import { formatThaiShortDate } from "@/lib/budget/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { FiscalYearRecord } from "@/types/budget";

export interface FiscalYearBarProps {
  readonly fiscalYears: readonly FiscalYearRecord[];
  readonly selectedYear: FiscalYearRecord;
  readonly hasAvailableYears: boolean;
  readonly onSelectYear: (id: string) => void;
  readonly onOpenCreateYear: () => void;
  readonly onOpenEditDates: () => void;
  readonly onToggleYearStatus: (id: string) => void;
}

export function FiscalYearBar({
  fiscalYears,
  selectedYear,
  hasAvailableYears,
  onSelectYear,
  onOpenCreateYear,
  onOpenEditDates,
  onToggleYearStatus,
}: FiscalYearBarProps) {
  // แถบเลือกปีงบประมาณและปุ่มควบคุมช่วงวันที่หรือสถานะเปิด-ปิดปีงบ
  const isClosed = selectedYear.status === "closed";

  const handleRequestEditDates = async () => {
    // ถามยืนยันเมื่อปีงบปิดแล้วก่อนเปิดฟอร์มแก้ไขช่วงวันที่
    if (isClosed) {
      const confirmed = await notify.confirm({
        title: `แก้ไขช่วงวันที่ของปีงบ ${selectedYear.fiscalYear}?`,
        description:
          "ปีงบประมาณนี้ปิดงบไปแล้ว การแก้ไขจะปรับเฉพาะวันเริ่มต้นและวันสิ้นสุดโดยไม่กระทบยอดงบประมาณ",
        confirmText: "เปิดแก้ไขช่วงวันที่",
        cancelText: "ยกเลิก",
        tone: "warning",
      });
      if (!confirmed) return;
    }
    onOpenEditDates();
  };

  const handleRequestToggleStatus = async () => {
    // ถามยืนยันก่อนสลับสถานะเปิดใช้งานหรือปิดปีงบประมาณ
    const isClosing = !isClosed;
    const confirmed = await notify.confirm({
      title: isClosing
        ? `ยืนยันการปิดปีงบประมาณ ${selectedYear.fiscalYear}?`
        : `เปิดใช้งานปีงบประมาณ ${selectedYear.fiscalYear} อีกครั้ง?`,
      description: isClosing
        ? "เมื่อปิดปีงบประมาณแล้ว จะไม่สามารถเพิ่มหรือลบรายการก้อนงบได้ และจะแสดงเป็นข้อมูลย้อนหลังแบบอ่านอย่างเดียว"
        : "เมื่อเปิดใช้งานอีกครั้ง จะสามารถเพิ่มหรือแก้ไขรายการก้อนงบประมาณในปีนี้ได้",
      confirmText: isClosing ? "ปิดปีงบประมาณ" : "เปิดใช้งานอีกครั้ง",
      cancelText: "ยกเลิก",
      tone: isClosing ? "warning" : "primary",
    });

    if (!confirmed) return;
    onToggleYearStatus(selectedYear.id);
  };

  return (
    <div className="flex flex-col gap-4 border-b border-slate-200/70 pb-5 lg:flex-row lg:items-center lg:justify-between">
      {/* Left: Year Tabs + Quiet Meta */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div
          role="tablist"
          aria-label="เลือกปีงบประมาณ"
          className="inline-flex flex-wrap items-center gap-1 rounded-[10px] bg-slate-100/90 p-1"
        >
          {fiscalYears.map((item) => {
            const isSelected = item.id === selectedYear.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectYear(item.id)}
                className={cn(
                  "flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] px-3 font-primary text-sm font-semibold tabular-nums transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40",
                  isSelected
                    ? "bg-white text-slate-950 shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                    : "text-slate-500 hover:text-slate-900"
                )}
              >
                <span>ปี {item.fiscalYear}</span>
                {item.status === "closed" ? (
                  <Lock className="size-3 text-slate-400" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="inline-flex items-center gap-1.5 font-secondary text-slate-600 tabular-nums">
            <CalendarRange
              className="size-4 text-slate-400"
              strokeWidth={1.65}
              aria-hidden="true"
            />
            <span>
              {formatThaiShortDate(selectedYear.startDate)} –{" "}
              {formatThaiShortDate(selectedYear.endDate)}
            </span>
          </span>

          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>

          <span
            className={cn(
              "inline-flex items-center gap-1.5 font-secondary text-xs font-medium",
              isClosed ? "text-slate-500" : "text-brand-blue"
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full",
                isClosed ? "bg-slate-400" : "bg-brand-blue"
              )}
            />
            {isClosed ? "ปิดงบแล้ว (อ่านอย่างเดียว)" : "กำลังใช้งาน"}
          </span>
        </div>
      </div>

      {/* Right: Quiet Secondary Text Controls */}
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => void handleRequestEditDates()}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 font-secondary text-xs font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
        >
          <Pencil className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>แก้ไขช่วงวันที่</span>
        </button>

        <button
          type="button"
          onClick={() => void handleRequestToggleStatus()}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 font-secondary text-xs font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
        >
          {isClosed ? (
            <>
              <LockOpen
                className="size-3.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>เปิดใช้งานอีกครั้ง</span>
            </>
          ) : (
            <>
              <Lock
                className="size-3.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>ปิดปีงบประมาณ</span>
            </>
          )}
        </button>

        {hasAvailableYears ? (
          <button
            type="button"
            onClick={onOpenCreateYear}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 font-secondary text-xs font-semibold text-brand-blue transition-colors duration-150 hover:bg-brand-blue/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
          >
            <Plus className="size-3.5" strokeWidth={2} aria-hidden="true" />
            <span>เพิ่มปีงบใหม่</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default FiscalYearBar;
