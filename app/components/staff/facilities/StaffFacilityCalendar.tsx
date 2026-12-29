"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Loader2,
  QrCode,
  TriangleAlert,
} from "lucide-react";
import type { DayProps } from "react-day-picker";

import { Calendar } from "@/app/components/ui/calendar";
import {
  buildCheckinSearchHref,
  formatThaiMonthYearBE,
  getDayOccupancyTone,
  THAI_WEEKDAY_SHORT_NAMES,
  toCalendarCellDateKey,
} from "@/lib/facilities/calendar-helpers";
import { cn } from "@/lib/utils";
import type { StaffBookingStatus } from "@/types/checkin";
import type { FacilityItemDTO } from "@/types/facility";
import type {
  DayOccupancyTone,
  StaffCalendarDaySummaryDTO,
} from "@/types/staff-facility";

export interface StaffFacilityCalendarProps {
  readonly facility: FacilityItemDTO;
  readonly month: Date;
  readonly days: Readonly<Record<string, StaffCalendarDaySummaryDTO>>;
  readonly selectedDateKey: string | null;
  readonly todayKey: string;
  readonly isLoadingMonth: boolean;
  readonly onMonthChange: (nextMonth: Date) => void;
  readonly onGoToday: () => void;
  readonly onSelectDate: (dateKey: string) => void;
}

const MAX_VISIBLE_EVENT_BARS = 3;

const TONE_DOT_CLASS: Readonly<Record<DayOccupancyTone, string>> = {
  available: "bg-emerald-500",
  booked: "bg-brand-blue",
  full: "bg-destructive",
  closed: "bg-slate-400",
};

const EVENT_BAR_STYLES: Readonly<Record<StaffBookingStatus, string>> = {
  pending:
    "bg-brand-blue text-white shadow-[0_1px_2px_rgba(37,99,235,0.2)] hover:bg-button-primary",
  checked_in:
    "bg-emerald-600 text-white shadow-[0_1px_2px_rgba(5,150,105,0.2)] hover:bg-emerald-700",
  cancelled:
    "bg-slate-100 text-slate-500 line-through hover:bg-slate-200/80",
};

const THAI_WEEKDAY_FULL_NAMES: readonly string[] = [
  "วันอาทิตย์",
  "วันจันทร์",
  "วันอังคาร",
  "วันพุธ",
  "วันพฤหัสบดี",
  "วันศุกร์",
  "วันเสาร์",
] as const;

interface StaffCalendarCellContextValue {
  readonly facility: FacilityItemDTO;
  readonly days: Readonly<Record<string, StaffCalendarDaySummaryDTO>>;
  readonly selectedDateKey: string | null;
  readonly todayKey: string;
  readonly onSelectDate: (dateKey: string) => void;
}

const StaffCalendarCellContext =
  React.createContext<StaffCalendarCellContextValue | null>(null);

function StaffCalendarDayCell({
  day,
  modifiers,
  className,
  children,
  ...tdProps
}: DayProps) {
  void children;
  const ctx = React.useContext(StaffCalendarCellContext);
  if (!ctx) {
    return <td {...tdProps} className={className} />;
  }

  const { facility, days, selectedDateKey, todayKey, onSelectDate } = ctx;
  const dateKey = toCalendarCellDateKey(day.date);
  const daySummary = days[dateKey];
  const isOutside = Boolean(modifiers.outside);
  const isToday = dateKey === todayKey;
  const isSelected = selectedDateKey === dateKey;
  const dayOfWeek = day.date.getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const tone = getDayOccupancyTone(daySummary, facility);

  // แสดงรายการที่ใช้งานอยู่ก่อนรายการที่ยกเลิก เพื่อไม่ให้คิวที่ยกเลิกบังคิวจริง
  const allBookings = daySummary?.bookings ?? [];
  const prioritizedBookings =
    allBookings.length > MAX_VISIBLE_EVENT_BARS
      ? [
          ...allBookings.filter((b) => b.status !== "cancelled"),
          ...allBookings.filter((b) => b.status === "cancelled"),
        ]
      : allBookings;
  const visibleBookings = prioritizedBookings.slice(0, MAX_VISIBLE_EVENT_BARS);
  const overflowCount = Math.max(
    0,
    prioritizedBookings.length - visibleBookings.length
  );

  return (
    <td
      {...tdProps}
      data-date-key={dateKey}
      onClick={() => {
        if (!isOutside) {
          onSelectDate(dateKey);
        }
      }}
      className={cn(
        "group/cell align-top border-r border-b border-slate-200/75 p-0 transition-colors duration-150 last:border-r-0",
        isOutside
          ? "bg-slate-50/75 text-slate-300"
          : facility.status === "maintenance"
            ? "cursor-pointer bg-slate-50/50 hover:bg-slate-100/70"
            : isToday
              ? "cursor-pointer bg-blue-50/30 hover:bg-blue-50/55"
              : isWeekend
                ? "cursor-pointer bg-slate-50/35 hover:bg-blue-50/35"
                : "cursor-pointer bg-white hover:bg-blue-50/30",
        isSelected &&
          !isOutside &&
          "bg-blue-50/55 ring-2 ring-inset ring-brand-blue",
        className
      )}
    >
      <div className="flex min-h-[118px] flex-col p-2 sm:min-h-[138px] sm:p-2.5">
        {/* หัวช่องวันที่: เลขวัน + ป้ายวันนี้ / สรุปจำนวนคน */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isOutside}
              onClick={(event) => {
                event.stopPropagation();
                if (!isOutside) onSelectDate(dateKey);
              }}
              aria-label={`เปิดตารางวันที่ ${day.date.getDate()} ${formatThaiMonthYearBE(
                day.date.getFullYear(),
                day.date.getMonth()
              )}`}
              className={cn(
                "inline-flex size-7 cursor-pointer items-center justify-center rounded-full font-primary text-xs font-bold transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/50 sm:size-8 sm:text-sm",
                isToday
                  ? "bg-brand-blue text-white shadow-[0_2px_6px_rgba(37,99,235,0.3)]"
                  : isOutside
                    ? "cursor-default font-medium text-slate-300"
                    : dayOfWeek === 0
                      ? "text-rose-700 group-hover/cell:bg-rose-50"
                      : "text-slate-900 group-hover/cell:bg-slate-100"
              )}
            >
              {day.date.getDate()}
            </button>

            {isToday && !isOutside ? (
              <span className="hidden rounded-full bg-brand-blue/10 px-2 py-0.5 font-primary text-xs font-semibold text-brand-blue lg:inline-block">
                วันนี้
              </span>
            ) : null}
          </div>

          {!isOutside ? (
            <div className="flex items-center gap-1.5">
              {tone === "full" ? (
                <span className="rounded-full bg-red-50 px-2 py-0.5 font-primary text-xs font-semibold text-destructive">
                  เต็ม
                </span>
              ) : daySummary && daySummary.activeBookings > 0 ? (
                <span className="hidden rounded-full bg-slate-100 px-2 py-0.5 font-secondary text-xs font-medium text-slate-700 tabular-nums md:inline-block">
                  {daySummary.totalHeadcount} คน
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    TONE_DOT_CLASS[tone]
                  )}
                />
              )}
            </div>
          ) : null}
        </div>

        {/* แถบกำหนดการจองแบบ Google Calendar (คลิกเพื่อไปค้นหารหัสในหน้าเช็กอินทันที) */}
        {!isOutside && visibleBookings.length > 0 ? (
          <div className="mt-2 flex flex-1 flex-col gap-1">
            {visibleBookings.map((booking) => (
              <Link
                key={booking.bookingId}
                href={buildCheckinSearchHref(booking.bookingCode)}
                onClick={(event) => event.stopPropagation()}
                title={`คลิกเพื่อค้นหารหัส ${booking.bookingCode} (${booking.userName}) ที่หน้าเช็กอิน`}
                className={cn(
                  "group/bar flex items-center justify-between gap-1 rounded-md px-2 py-1 font-secondary text-xs leading-tight transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/60 focus-visible:ring-offset-1",
                  EVENT_BAR_STYLES[booking.status]
                )}
              >
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                  <span className="shrink-0 font-primary text-xs font-bold tabular-nums">
                    {booking.openTime}
                  </span>
                  <span className="hidden truncate font-medium sm:inline">
                    {booking.bookingCode}
                  </span>
                  <span
                    className={cn(
                      "hidden truncate xl:inline",
                      booking.status === "cancelled"
                        ? "text-slate-400"
                        : "text-white/85"
                    )}
                  >
                    · {booking.userName}
                  </span>
                </span>
                <ArrowUpRight
                  className="hidden size-3 shrink-0 opacity-0 transition-opacity group-hover/bar:opacity-100 sm:block"
                  aria-hidden="true"
                />
              </Link>
            ))}

            {overflowCount > 0 ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectDate(dateKey);
                }}
                className="mt-0.5 flex w-full cursor-pointer items-center justify-center rounded-md bg-slate-100/90 px-2 py-1 font-primary text-xs font-semibold text-slate-700 transition-colors hover:bg-blue-50 hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
              >
                +{overflowCount} รายการเพิ่มเติม
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </td>
  );
}

const CALENDAR_COMPONENTS = {
  Day: StaffCalendarDayCell,
} as const;

export function StaffFacilityCalendar({
  facility,
  month,
  days,
  selectedDateKey,
  todayKey,
  isLoadingMonth,
  onMonthChange,
  onGoToday,
  onSelectDate,
}: StaffFacilityCalendarProps) {
  // ปฏิทินรายเดือนเต็มความกว้าง 100% บน shadcn Calendar พร้อมแถบกำหนดการจองแบบ Google Calendar
  const monthBookingTotals = React.useMemo(() => {
    let activeBookings = 0;
    let totalHeadcount = 0;
    for (const summary of Object.values(days)) {
      activeBookings += summary.activeBookings;
      totalHeadcount += summary.totalHeadcount;
    }
    return { activeBookings, totalHeadcount };
  }, [days]);

  const cellContextValue = React.useMemo<StaffCalendarCellContextValue>(
    () => ({
      facility,
      days,
      selectedDateKey,
      todayKey,
      onSelectDate,
    }),
    [facility, days, selectedDateKey, todayKey, onSelectDate]
  );

  const handlePrevMonth = () => {
    onMonthChange(new Date(month.getFullYear(), month.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    onMonthChange(new Date(month.getFullYear(), month.getMonth() + 1, 1));
  };

  return (
    <section
      aria-label="ปฏิทินตารางการจองสนามรายเดือน"
      className="w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_24px_rgba(15,23,42,0.04)]"
    >
      {/* แถบควบคุมเดือน/ปี พ.ศ. และคำอธิบายสีสถานะ */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 bg-white px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          {/* ปุ่มควบคุมเดือนแบบ Segmented Pill */}
          <div className="inline-flex items-center overflow-hidden rounded-[10px] border border-slate-200 bg-slate-50/70">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="เดือนก่อนหน้า"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-slate-700 transition-colors hover:bg-white hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/50"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onGoToday}
              className="h-9 cursor-pointer border-x border-slate-200 px-3.5 font-primary text-xs font-semibold text-slate-800 transition-colors hover:bg-white hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/50"
            >
              วันนี้
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="เดือนถัดไป"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center text-slate-700 transition-colors hover:bg-white hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/50"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="font-primary text-xl font-bold tracking-[-0.02em] text-slate-950 sm:text-2xl">
              {formatThaiMonthYearBE(month.getFullYear(), month.getMonth())}
            </h2>

            {isLoadingMonth ? (
              <span className="inline-flex items-center gap-1.5 font-secondary text-xs text-slate-500">
                <Loader2
                  className="size-3.5 animate-spin text-brand-blue"
                  aria-hidden="true"
                />
                <span>กำลังโหลดตาราง...</span>
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 font-secondary text-xs font-medium text-slate-600 tabular-nums">
                {monthBookingTotals.activeBookings.toLocaleString("th-TH")} คิว ·{" "}
                {monthBookingTotals.totalHeadcount.toLocaleString("th-TH")} คน
              </span>
            )}
          </div>
        </div>

        {/* Legend สถานะแบบกะทัดรัด */}
        <div className="flex flex-wrap items-center gap-2 font-secondary text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 font-medium text-brand-blue">
            <span
              className="size-2 rounded-full bg-brand-blue"
              aria-hidden="true"
            />
            <span>รอเช็กอิน</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-800">
            <span
              className="size-2 rounded-full bg-emerald-600"
              aria-hidden="true"
            />
            <span>เช็กอินแล้ว</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 font-medium text-destructive">
            <span
              className="size-2 rounded-full bg-destructive"
              aria-hidden="true"
            />
            <span>เต็มทุกคิว</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-600">
            <span
              className="size-2 rounded-full bg-emerald-500"
              aria-hidden="true"
            />
            <span>ว่าง</span>
          </span>
        </div>
      </div>

      {/* แบนเนอร์แจ้งเตือนเมื่อสนามทั้งสนามอยู่ในสถานะปิดปรับปรุง */}
      {facility.status === "maintenance" ? (
        <div className="flex items-center gap-2.5 border-b border-gold-200 bg-gold-50 px-5 py-2.5 font-secondary text-xs text-gold-900 sm:px-6">
          <TriangleAlert
            className="size-4 shrink-0 text-gold-700"
            aria-hidden="true"
          />
          <span>
            ขณะนี้สนามอยู่ในสถานะ{" "}
            <strong className="font-semibold">ปิดปรับปรุงทั้งสนาม</strong> —
            งดรับจองชั่วคราว แต่ยังคลิกดูรายการจองเดิมและจัดการรอบเวลาได้ตามปกติ
          </span>
        </div>
      ) : null}

      {/* ปฏิทิน shadcn ขยายเต็มความกว้าง 100% */}
      <div className="w-full overflow-x-auto">
        <StaffCalendarCellContext.Provider value={cellContextValue}>
          <Calendar
            mode="single"
            month={month}
            onMonthChange={onMonthChange}
            hideNavigation
            showOutsideDays
            weekStartsOn={0}
            formatters={{
              formatCaption: (date) =>
                formatThaiMonthYearBE(date.getFullYear(), date.getMonth()),
              formatWeekdayName: (date) =>
                THAI_WEEKDAY_SHORT_NAMES[date.getDay()] ?? "",
            }}
            labels={{
              labelGrid: (date) =>
                formatThaiMonthYearBE(date.getFullYear(), date.getMonth()),
              labelWeekday: (date) =>
                THAI_WEEKDAY_FULL_NAMES[date.getDay()] ?? "",
            }}
            className="w-full min-w-[680px] p-0"
            classNames={{
              root: "w-full",
              months: "w-full flex flex-col",
              month: "w-full flex flex-col gap-0",
              month_caption: "hidden",
              month_grid: "w-full table-fixed border-collapse",
              weekdays: "table-row border-b border-slate-200/80 bg-slate-50/90",
              weekday:
                "table-cell py-3 text-center font-primary text-xs font-bold tracking-wide text-slate-600 select-none border-r border-slate-200/60 last:border-r-0 first:text-rose-700 last:text-slate-700",
              week: "table-row mt-0",
              day: "table-cell p-0 align-top",
              today: "bg-transparent",
              outside: "text-slate-300",
            }}
            components={CALENDAR_COMPONENTS}
          />
        </StaffCalendarCellContext.Provider>
      </div>

      {/* คำแนะนำสั้นด้านล่างปฏิทิน */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-slate-50/60 px-5 py-2.5 font-secondary text-xs text-slate-600 sm:px-6">
        <span className="inline-flex items-center gap-1.5">
          <QrCode
            className="size-3.5 shrink-0 text-brand-blue"
            aria-hidden="true"
          />
          <span>
            คลิกที่แถบการจองเพื่อเปิดหน้าเช็กอินและค้นหารหัสให้อัตโนมัติ
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays
            className="size-3.5 shrink-0 text-slate-500"
            aria-hidden="true"
          />
          <span>
            คลิกที่ช่องวันที่เพื่อดูตารางรอบเวลาและสลับเปิด–ปิดรอบประจำวัน
          </span>
        </span>
      </div>
    </section>
  );
}
