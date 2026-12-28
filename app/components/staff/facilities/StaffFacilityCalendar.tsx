"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  TriangleAlert,
} from "lucide-react";
import type { DayProps } from "react-day-picker";

import { Button } from "@/app/components/ui/Button";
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
    "border-blue-200/90 bg-blue-50/90 text-blue-950 hover:border-blue-300 hover:bg-blue-100/90",
  checked_in:
    "border-emerald-200/90 bg-emerald-50/90 text-emerald-950 hover:border-emerald-300 hover:bg-emerald-100/90",
  cancelled:
    "border-slate-200 bg-slate-100/80 text-slate-500 line-through hover:bg-slate-200/70",
};

const EVENT_DOT_STYLES: Readonly<Record<StaffBookingStatus, string>> = {
  pending: "bg-brand-blue",
  checked_in: "bg-emerald-600",
  cancelled: "bg-slate-400",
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
        "align-top border-r border-b border-slate-200/80 p-0 last:border-r-0",
        isOutside
          ? "bg-slate-50/70 text-slate-400"
          : facility.status === "maintenance"
            ? "cursor-pointer bg-slate-50/45 transition-colors hover:bg-slate-100/70"
            : "cursor-pointer bg-white transition-colors hover:bg-blue-50/35",
        isSelected &&
          !isOutside &&
          "bg-blue-50/60 ring-1 ring-inset ring-brand-blue",
        className
      )}
    >
      <div className="flex min-h-[104px] flex-col p-1.5 sm:min-h-[126px] sm:p-2">
        {/* หัวช่องวันที่: เลขวัน + จุดสีสถานะ + สรุปจำนวนคน */}
        <div className="flex items-center justify-between gap-1">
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
              "inline-flex size-7 cursor-pointer items-center justify-center rounded-full font-primary text-xs font-semibold transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/50 sm:text-sm",
              isToday
                ? "bg-brand-blue text-white"
                : isOutside
                  ? "cursor-default text-slate-400"
                  : "text-slate-800 hover:bg-slate-100"
            )}
          >
            {day.date.getDate()}
          </button>

          {!isOutside ? (
            <div className="flex items-center gap-1.5">
              {daySummary && daySummary.activeBookings > 0 ? (
                <span className="hidden rounded bg-slate-100 px-1.5 py-0.5 font-secondary text-xs font-medium text-slate-600 tabular-nums md:inline-block">
                  {daySummary.totalHeadcount} คน
                </span>
              ) : null}
              <span
                aria-hidden="true"
                className={cn(
                  "size-2 shrink-0 rounded-full",
                  TONE_DOT_CLASS[tone]
                )}
              />
            </div>
          ) : null}
        </div>

        {/* แถบกำหนดการจองแบบ Google Calendar (คลิกเพื่อไปค้นหารหัสในหน้าเช็กอินทันที) */}
        {!isOutside && visibleBookings.length > 0 ? (
          <div className="mt-1.5 flex flex-1 flex-col gap-1">
            {visibleBookings.map((booking) => (
              <Link
                key={booking.bookingId}
                href={buildCheckinSearchHref(booking.bookingCode)}
                onClick={(event) => event.stopPropagation()}
                title={`คลิกเพื่อค้นหารหัส ${booking.bookingCode} (${booking.userName}) ที่หน้าเช็กอิน`}
                className={cn(
                  "group/bar flex items-center gap-1 truncate rounded-md border px-1.5 py-0.5 font-secondary text-xs leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/50",
                  EVENT_BAR_STYLES[booking.status]
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    EVENT_DOT_STYLES[booking.status]
                  )}
                />
                <span className="shrink-0 font-primary font-semibold tabular-nums">
                  {booking.openTime}
                </span>
                <span className="hidden truncate font-medium sm:inline">
                  {booking.bookingCode}
                </span>
                <span className="hidden truncate text-slate-600 lg:inline">
                  · {booking.userName}
                </span>
              </Link>
            ))}

            {overflowCount > 0 ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectDate(dateKey);
                }}
                className="mt-0.5 w-fit cursor-pointer rounded px-1.5 py-0.5 font-secondary text-xs font-medium text-brand-blue transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
              >
                +{overflowCount} รายการ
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
      className="w-full overflow-hidden rounded-xl border border-slate-200/80 bg-white"
    >
      {/* แถบควบคุมเดือน/ปี พ.ศ. และคำอธิบายสีสถานะ */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-200/90 bg-slate-50/70 p-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handlePrevMonth}
              aria-label="เดือนก่อนหน้า"
              className="rounded-md text-slate-700 hover:bg-white"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleNextMonth}
              aria-label="เดือนถัดไป"
              className="rounded-md text-slate-700 hover:bg-white"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </div>

          <h2 className="min-w-[148px] font-primary text-lg font-bold tracking-tight text-slate-950 sm:text-xl">
            {formatThaiMonthYearBE(month.getFullYear(), month.getMonth())}
          </h2>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onGoToday}
            className="h-8 rounded-lg border-slate-200 px-3 font-secondary text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            วันนี้
          </Button>

          {isLoadingMonth ? (
            <span className="inline-flex items-center gap-1.5 font-secondary text-xs text-slate-500">
              <Loader2 className="size-3.5 animate-spin text-brand-blue" aria-hidden="true" />
              <span>กำลังโหลดตาราง...</span>
            </span>
          ) : (
            <span className="hidden rounded-md bg-slate-100 px-2 py-1 font-secondary text-xs text-slate-600 tabular-nums md:inline-block">
              เดือนนี้ {monthBookingTotals.activeBookings.toLocaleString("th-TH")} คิว ·{" "}
              {monthBookingTotals.totalHeadcount.toLocaleString("th-TH")} คน
            </span>
          )}
        </div>

        {/* Legend สถานะ */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-secondary text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>ว่าง</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-brand-blue" aria-hidden="true" />
            <span>มีจอง</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-destructive" aria-hidden="true" />
            <span>เต็มทุกคิว</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-slate-400" aria-hidden="true" />
            <span>ปิดปรับปรุง</span>
          </span>
        </div>
      </div>

      {/* แบนเนอร์แจ้งเตือนเมื่อสนามทั้งสนามอยู่ในสถานะปิดปรับปรุง */}
      {facility.status === "maintenance" ? (
        <div className="flex items-center gap-2 border-b border-gold-200 bg-gold-50 px-4 py-2.5 font-secondary text-xs text-gold-900 sm:px-5">
          <TriangleAlert className="size-4 shrink-0 text-gold-700" aria-hidden="true" />
          <span>
            ขณะนี้สนามอยู่ในสถานะ <strong>ปิดปรับปรุงทั้งสนาม</strong> — งดรับจองชั่วคราว แต่ยังสามารถคลิกดูรายการจองเดิมและจัดการรอบเวลาได้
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
            className="w-full min-w-[640px] p-0"
            classNames={{
              root: "w-full",
              months: "w-full flex flex-col",
              month: "w-full flex flex-col gap-0",
              month_caption: "hidden",
              month_grid: "w-full table-fixed border-collapse",
              weekdays: "table-row border-b border-slate-200/80 bg-slate-50/80",
              weekday:
                "table-cell py-2.5 text-center font-primary text-xs font-semibold text-slate-600 select-none border-r border-slate-200/60 last:border-r-0",
              week: "table-row mt-0",
              day: "table-cell p-0 align-top",
              today: "bg-transparent",
              outside: "text-slate-400",
            }}
            components={CALENDAR_COMPONENTS}
          />
        </StaffCalendarCellContext.Provider>
      </div>

      {/* คำแนะนำสั้นด้านล่างปฏิทิน */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-slate-50/50 px-4 py-2 font-secondary text-xs text-slate-500 sm:px-5">
        <span>คลิกที่แถบการจองเพื่อเปิดหน้าเช็กอินและค้นหารหัสให้อัตโนมัติ</span>
        <span>คลิกที่ช่องวันที่เพื่อดูตารางรอบเวลาและจัดการเปิด–ปิดรอบประจำวัน</span>
      </div>
    </section>
  );
}
