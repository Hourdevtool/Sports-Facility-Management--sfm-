"use client";

import * as React from "react";
import Link from "next/link";
import gsap from "gsap";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Loader2,
  QrCode,
  SlidersHorizontal,
  TriangleAlert,
} from "lucide-react";
import type { DayProps } from "react-day-picker";

import { Calendar } from "@/app/components/ui/calendar";
import {
  buildCheckinSearchHref,
  formatThaiFullDateBE,
  formatThaiMonthYearBE,
  getDayOccupancyTone,
  getMonthKey,
  THAI_WEEKDAY_SHORT_NAMES,
  toCalendarCellDateKey,
} from "@/lib/facilities/calendar-helpers";
import { cn } from "@/lib/utils";
import type { StaffBookingStatus } from "@/types/checkin";
import type { FacilityItemDTO } from "@/types/facility";
import type {
  DayOccupancyTone,
  StaffCalendarDaySummaryDTO,
  StaffFacilityBookingSummaryDTO,
} from "@/types/staff-facility";

export interface StaffFacilityCalendarProps {
  readonly facility: FacilityItemDTO;
  readonly month: Date;
  readonly days: Readonly<Record<string, StaffCalendarDaySummaryDTO>>;
  readonly selectedDateKey: string | null;
  readonly todayKey: string;
  readonly isLoadingMonth: boolean;
  readonly viewMode?: "week" | "month";
  readonly onViewModeChange?: (mode: "week" | "month") => void;
  readonly onMonthChange: (nextMonth: Date) => void;
  readonly onGoToday: () => void;
  readonly onSelectDate: (dateKey: string) => void;
}

const MAX_VISIBLE_EVENT_BARS = 3;

const TONE_DOT_CLASS: Readonly<Record<DayOccupancyTone, string>> = {
  available: "border border-slate-300 bg-white",
  booked: "bg-brand-blue",
  full: "bg-destructive",
  closed: "bg-slate-400",
};

const TONE_SR_LABEL: Readonly<Record<DayOccupancyTone, string>> = {
  available: "ว่าง",
  booked: "มีจอง",
  full: "เต็มทุกคิว",
  closed: "ปิดปรับปรุง",
};

const EVENT_BAR_STYLES: Readonly<Record<StaffBookingStatus, string>> = {
  pending:
    "bg-brand-blue text-white hover:bg-button-primary",
  checked_in:
    "bg-emerald-600 text-white hover:bg-emerald-700",
  cancelled:
    "bg-slate-100 text-slate-500 line-through hover:bg-slate-200/80",
};

const BOOKING_STATUS_LABEL: Readonly<Record<StaffBookingStatus, string>> = {
  pending: "รอเช็กอิน",
  checked_in: "เช็กอินแล้ว",
  cancelled: "ยกเลิก",
};

const BOOKING_STATUS_TEXT_CLASS: Readonly<Record<StaffBookingStatus, string>> =
  {
    pending: "text-brand-blue",
    checked_in: "text-emerald-700",
    cancelled: "text-slate-500",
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

function prioritizeBookings(
  bookings: readonly StaffFacilityBookingSummaryDTO[]
): readonly StaffFacilityBookingSummaryDTO[] {
  return [
    ...bookings.filter((b) => b.status !== "cancelled"),
    ...bookings.filter((b) => b.status === "cancelled"),
  ];
}

function shiftDateKey(dateKey: string, deltaDays: number): string | null {
  const parts = dateKey.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return null;
  }
  const [year, month, day] = parts as [number, number, number];
  const shifted = new Date(year, month - 1, day + deltaDays);
  return toCalendarCellDateKey(shifted);
}

interface StaffCalendarCellContextValue {
  readonly facility: FacilityItemDTO;
  readonly days: Readonly<Record<string, StaffCalendarDaySummaryDTO>>;
  readonly selectedDateKey: string | null;
  readonly mobileActiveDateKey: string;
  readonly todayKey: string;
  readonly onSelectDate: (dateKey: string) => void;
  readonly onSelectMobileDate: (dateKey: string) => void;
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

  const {
    facility,
    days,
    selectedDateKey,
    mobileActiveDateKey,
    todayKey,
    onSelectDate,
    onSelectMobileDate,
  } = ctx;
  const dateKey = toCalendarCellDateKey(day.date);
  const daySummary = days[dateKey];
  const isOutside = Boolean(modifiers.outside);
  const isToday = dateKey === todayKey;
  const isSelected = selectedDateKey === dateKey;
  const dayOfWeek = day.date.getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const tone = getDayOccupancyTone(daySummary, facility);

  const allBookings = daySummary?.bookings ?? [];
  const prioritizedBookings =
    allBookings.length > MAX_VISIBLE_EVENT_BARS
      ? prioritizeBookings(allBookings)
      : allBookings;
  const visibleBookings = prioritizedBookings.slice(0, MAX_VISIBLE_EVENT_BARS);
  const overflowCount = Math.max(
    0,
    prioritizedBookings.length - visibleBookings.length
  );

  const formattedMonthYear = formatThaiMonthYearBE(
    day.date.getFullYear(),
    day.date.getMonth()
  );

  const handleDayKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    let delta = 0;
    if (event.key === "ArrowLeft") delta = -1;
    else if (event.key === "ArrowRight") delta = 1;
    else if (event.key === "ArrowUp") delta = -7;
    else if (event.key === "ArrowDown") delta = 7;
    else return;

    event.preventDefault();
    const targetKey = shiftDateKey(dateKey, delta);
    if (!targetKey) return;

    const grid = event.currentTarget.closest("table");
    if (!grid) return;

    const nextButton = grid.querySelector<HTMLButtonElement>(
      `button[data-calendar-day="${targetKey}"]:not([disabled])`
    );
    if (nextButton) {
      onSelectMobileDate(targetKey);
      nextButton.focus();
    }
  };

  return (
    <td
      {...tdProps}
      data-date-key={dateKey}
      className={cn(
        "group/cell align-top border-r border-b border-slate-200/70 p-0 transition-colors duration-150 motion-reduce:transition-none last:border-r-0",
        isOutside
          ? "bg-slate-50/55 text-slate-300"
          : facility.status === "maintenance"
            ? "bg-slate-50/40 hover:bg-slate-100/60"
            : isToday
              ? "bg-blue-50/25 hover:bg-blue-50/45"
              : isWeekend
                ? "bg-slate-50/25 hover:bg-blue-50/25"
                : "bg-white hover:bg-blue-50/25",
        isSelected &&
          !isOutside &&
          "bg-blue-50/40 ring-1 ring-inset ring-brand-blue/70",
        className
      )}
    >
      <div className="relative flex min-h-[136px] flex-col p-2.5 xl:min-h-[152px]">
        {/* ปุ่มครอบเต็มช่องวันเป็น sibling (ไม่ซ้อน interactive) เพื่อให้คลิกเปิดได้ทุกพื้นที่ของช่อง */}
        {!isOutside ? (
          <button
            type="button"
            data-calendar-day={dateKey}
            tabIndex={dateKey === mobileActiveDateKey ? 0 : -1}
            onClick={() => onSelectDate(dateKey)}
            onKeyDown={handleDayKeyDown}
            aria-current={isToday ? "date" : undefined}
            aria-label={`เปิดตารางวันที่ ${day.date.getDate()} ${formattedMonthYear} (${TONE_SR_LABEL[tone]})`}
            className="absolute inset-0 z-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/70"
          />
        ) : null}

        {/* หัวช่องวันที่: เลขวันที่แบบ sculptural + สรุปจำนวนคนแบบ hairline */}
        <div className="pointer-events-none relative z-10 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                "inline-flex size-7 items-center justify-center rounded-md font-primary text-sm font-bold transition-colors duration-150 motion-reduce:transition-none tabular-nums",
                isToday && !isOutside
                  ? "bg-navy-surface text-white"
                  : isOutside
                    ? "font-medium text-slate-300"
                    : dayOfWeek === 0
                      ? "text-rose-700 group-hover/cell:bg-rose-50"
                      : "text-slate-900 group-hover/cell:bg-slate-100"
              )}
            >
              {day.date.getDate()}
            </span>

            {isToday && !isOutside ? (
              <span className="hidden font-primary text-xs font-semibold text-navy-surface lg:inline">
                วันนี้
              </span>
            ) : null}
          </div>

          {!isOutside ? (
            <div className="flex items-center gap-1.5">
              {tone === "full" ? (
                <span className="font-primary text-xs font-bold text-destructive">
                  เต็ม
                </span>
              ) : daySummary && daySummary.activeBookings > 0 ? (
                <span className="font-secondary text-xs font-medium text-slate-500 tabular-nums">
                  {daySummary.totalHeadcount} คน
                </span>
              ) : (
                <span className="inline-flex items-center">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 shrink-0 rounded-full",
                      TONE_DOT_CLASS[tone]
                    )}
                  />
                  <span className="sr-only">{TONE_SR_LABEL[tone]}</span>
                </span>
              )}
            </div>
          ) : null}
        </div>

        {/* แถบกำหนดการจองแบบ Kinetic Timeline (Sibling Link อยู่ชั้น z-10) */}
        {!isOutside && visibleBookings.length > 0 ? (
          <div className="relative z-10 mt-2 flex flex-col gap-1">
            {visibleBookings.map((booking) => (
              <Link
                key={booking.bookingId}
                data-cal-event=""
                href={buildCheckinSearchHref(booking.bookingCode)}
                title={`คลิกเพื่อค้นหารหัส ${booking.bookingCode} (${booking.userName}) ที่หน้าเช็กอิน`}
                className={cn(
                  "group/bar flex items-center justify-between gap-1 rounded-[6px] px-2 py-1 font-secondary text-xs leading-tight transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:shadow-xs motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/60 focus-visible:ring-offset-1",
                  EVENT_BAR_STYLES[booking.status]
                )}
              >
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                  <span className="shrink-0 font-primary text-xs font-bold tabular-nums">
                    {booking.openTime}
                  </span>
                  <span className="truncate font-medium">
                    {booking.bookingCode}
                  </span>
                  <span
                    className={cn(
                      "hidden truncate xl:inline",
                      booking.status === "cancelled"
                        ? "text-slate-500"
                        : "text-white/85"
                    )}
                  >
                    · {booking.userName}
                  </span>
                </span>
                <ArrowUpRight
                  className="size-3 shrink-0 opacity-0 transition-opacity duration-150 group-hover/bar:opacity-100 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </Link>
            ))}

            {overflowCount > 0 ? (
              <button
                type="button"
                onClick={() => onSelectDate(dateKey)}
                className="mt-0.5 flex w-full cursor-pointer items-center justify-start rounded-[6px] px-2 py-0.5 font-primary text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/60"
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

function StaffMobileCalendarDayCell({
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

  const { facility, days, mobileActiveDateKey, todayKey, onSelectMobileDate } =
    ctx;
  const dateKey = toCalendarCellDateKey(day.date);
  const daySummary = days[dateKey];
  const isOutside = Boolean(modifiers.outside);
  const isToday = dateKey === todayKey;
  const isActive = !isOutside && mobileActiveDateKey === dateKey;
  const dayOfWeek = day.date.getDay();
  const tone = getDayOccupancyTone(daySummary, facility);

  const formattedMonthYear = formatThaiMonthYearBE(
    day.date.getFullYear(),
    day.date.getMonth()
  );

  const handleMobileDayKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    let delta = 0;
    if (event.key === "ArrowLeft") delta = -1;
    else if (event.key === "ArrowRight") delta = 1;
    else if (event.key === "ArrowUp") delta = -7;
    else if (event.key === "ArrowDown") delta = 7;
    else return;

    event.preventDefault();
    const targetKey = shiftDateKey(dateKey, delta);
    if (!targetKey) return;

    const grid = event.currentTarget.closest("table");
    if (!grid) return;

    const nextButton = grid.querySelector<HTMLButtonElement>(
      `button[data-calendar-day="${targetKey}"]:not([disabled])`
    );
    if (nextButton) {
      onSelectMobileDate(targetKey);
      nextButton.focus();
    }
  };

  return (
    <td
      {...tdProps}
      data-date-key={dateKey}
      className={cn("p-0.5 align-middle", className)}
    >
      <button
        type="button"
        disabled={isOutside}
        data-calendar-day={dateKey}
        tabIndex={!isOutside && dateKey === mobileActiveDateKey ? 0 : -1}
        onClick={() => {
          if (!isOutside) onSelectMobileDate(dateKey);
        }}
        onKeyDown={handleMobileDayKeyDown}
        aria-pressed={isActive}
        aria-current={isToday && !isOutside ? "date" : undefined}
        aria-label={`เลือกวันที่ ${day.date.getDate()} ${formattedMonthYear} (${TONE_SR_LABEL[tone]})`}
        className={cn(
          "flex min-h-11 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-md px-1 py-1.5 transition-all duration-150 active:scale-[0.96] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/60",
          isOutside
            ? "cursor-default text-slate-300 active:scale-100"
            : isActive
              ? "bg-blue-50/80 ring-1 ring-inset ring-brand-blue"
              : isToday
                ? "bg-slate-100/80 hover:bg-slate-100"
                : "hover:bg-slate-50"
        )}
      >
        <span
          className={cn(
            "inline-flex size-6 items-center justify-center rounded-md font-primary text-xs font-bold tabular-nums",
            isToday && !isOutside
              ? "bg-navy-surface text-white"
              : isOutside
                ? "font-medium text-slate-300"
                : dayOfWeek === 0
                  ? "text-rose-700"
                  : "text-slate-900"
          )}
        >
          {day.date.getDate()}
        </span>

        {!isOutside ? (
          <span className="inline-flex items-center">
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                TONE_DOT_CLASS[tone]
              )}
            />
            <span className="sr-only">{TONE_SR_LABEL[tone]}</span>
          </span>
        ) : (
          <span className="size-1.5" aria-hidden="true" />
        )}
      </button>
    </td>
  );
}

const DESKTOP_CALENDAR_COMPONENTS = {
  Day: StaffCalendarDayCell,
} as const;

const MOBILE_CALENDAR_COMPONENTS = {
  Day: StaffMobileCalendarDayCell,
} as const;

export function StaffFacilityCalendar({
  facility,
  month,
  days,
  selectedDateKey,
  todayKey,
  isLoadingMonth,
  viewMode = "month",
  onViewModeChange,
  onMonthChange,
  onGoToday,
  onSelectDate,
}: StaffFacilityCalendarProps) {
  const viewedMonthKey = getMonthKey(month);
  const desktopGridRef = React.useRef<HTMLDivElement | null>(null);
  const mobileAgendaRef = React.useRef<HTMLDivElement | null>(null);

  const [mobileOverride, setMobileOverride] = React.useState<{
    readonly baseSelected: string | null;
    readonly dateKey: string;
  } | null>(null);

  const candidateDateKey =
    mobileOverride && mobileOverride.baseSelected === selectedDateKey
      ? mobileOverride.dateKey
      : (selectedDateKey ?? todayKey);

  const activeDateKey =
    candidateDateKey.slice(0, 7) === viewedMonthKey
      ? candidateDateKey
      : viewedMonthKey === todayKey.slice(0, 7)
        ? todayKey
        : `${viewedMonthKey}-01`;

  const handleSelectMobileDate = React.useCallback(
    (dateKey: string) => {
      setMobileOverride({ baseSelected: selectedDateKey, dateKey });
    },
    [selectedDateKey]
  );

  // GSAP staggered spring entrance สำหรับแถบการจองเมื่อเปลี่ยนเดือนหรือสลับสนาม
  React.useEffect(() => {
    if (isLoadingMonth) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const container = desktopGridRef.current;
    if (!container) return;

    const ctx = gsap.context(() => {
      const bars = container.querySelectorAll("[data-cal-event]");
      if (bars.length === 0) return;
      gsap.fromTo(
        bars,
        { opacity: 0, y: 5 },
        {
          opacity: 1,
          y: 0,
          duration: 0.28,
          stagger: { each: 0.014, from: "start" },
          ease: "power3.out",
          clearProps: "transform,opacity",
        }
      );
    }, container);

    return () => ctx.revert();
  }, [viewedMonthKey, facility.id, isLoadingMonth]);

  // GSAP subtle reveal สำหรับรายการ Mobile Daily Agenda ตอนเปลี่ยนวัน
  React.useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const container = mobileAgendaRef.current;
    if (!container) return;

    const ctx = gsap.context(() => {
      const items = container.querySelectorAll("[data-agenda-row]");
      if (items.length === 0) return;
      gsap.fromTo(
        items,
        { opacity: 0, y: 6 },
        {
          opacity: 1,
          y: 0,
          duration: 0.24,
          stagger: 0.03,
          ease: "power2.out",
          clearProps: "transform,opacity",
        }
      );
    }, container);

    return () => ctx.revert();
  }, [activeDateKey, viewedMonthKey]);

  const monthBookingTotals = React.useMemo(() => {
    let activeBookings = 0;
    let totalHeadcount = 0;
    for (const summary of Object.values(days)) {
      activeBookings += summary.activeBookings;
      totalHeadcount += summary.totalHeadcount;
    }
    return { activeBookings, totalHeadcount };
  }, [days]);

  const activeDaySummary = days[activeDateKey];
  const activeDayBookings = React.useMemo(
    () => prioritizeBookings(activeDaySummary?.bookings ?? []),
    [activeDaySummary]
  );
  const activeDayNumber = Number.parseInt(activeDateKey.slice(8, 10), 10);

  const cellContextValue = React.useMemo<StaffCalendarCellContextValue>(
    () => ({
      facility,
      days,
      selectedDateKey,
      mobileActiveDateKey: activeDateKey,
      todayKey,
      onSelectDate,
      onSelectMobileDate: handleSelectMobileDate,
    }),
    [
      facility,
      days,
      selectedDateKey,
      activeDateKey,
      todayKey,
      onSelectDate,
      handleSelectMobileDate,
    ]
  );

  const handlePrevMonth = React.useCallback(() => {
    onMonthChange(new Date(month.getFullYear(), month.getMonth() - 1, 1));
  }, [month, onMonthChange]);

  const handleNextMonth = React.useCallback(() => {
    onMonthChange(new Date(month.getFullYear(), month.getMonth() + 1, 1));
  }, [month, onMonthChange]);

  const handleGoToday = React.useCallback(() => {
    setMobileOverride(null);
    onGoToday();
  }, [onGoToday]);

  React.useEffect(() => {
    const handleWindowKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        return;
      }

      const target = event.target;
      if (target instanceof HTMLElement) {
        if (
          target.isContentEditable ||
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT"
        ) {
          return;
        }
      }

      if (event.key === "[") {
        event.preventDefault();
        handlePrevMonth();
      } else if (event.key === "]") {
        event.preventDefault();
        handleNextMonth();
      } else if (event.key === "t" || event.key === "T") {
        event.preventDefault();
        handleGoToday();
      }
    };

    window.addEventListener("keydown", handleWindowKeyDown);
    return () => {
      window.removeEventListener("keydown", handleWindowKeyDown);
    };
  }, [handlePrevMonth, handleNextMonth, handleGoToday]);

  return (
    <section
      aria-label="ปฏิทินตารางการจองสนามรายเดือน"
      className="flex w-full flex-1 flex-col bg-white"
    >
      {/* แถบควบคุมเดือน/ปี พ.ศ. แบบ Edge-to-Edge ไร้กรอบหุ้ม */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center overflow-hidden rounded-md border border-slate-200/90 bg-white">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="เดือนก่อนหน้า"
              title="เดือนก่อนหน้า ([)"
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-950 active:scale-[0.97] motion-reduce:transition-none sm:min-h-8 sm:min-w-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleGoToday}
              title="กลับไปยังวันนี้ (T)"
              className="min-h-11 cursor-pointer border-x border-slate-200/90 px-3 font-primary text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 hover:text-brand-blue active:scale-[0.97] motion-reduce:transition-none sm:min-h-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60"
            >
              วันนี้
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="เดือนถัดไป"
              title="เดือนถัดไป (])"
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-950 active:scale-[0.97] motion-reduce:transition-none sm:min-h-8 sm:min-w-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="font-primary text-xl font-bold tracking-[-0.03em] text-slate-950 sm:text-2xl">
              {formatThaiMonthYearBE(month.getFullYear(), month.getMonth())}
            </h2>

            <div aria-live="polite" aria-atomic="true">
              {isLoadingMonth ? (
                <span className="inline-flex items-center gap-1.5 font-secondary text-xs text-slate-500">
                  <Loader2
                    className="size-3.5 animate-spin text-brand-blue motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  <span>กำลังโหลด...</span>
                </span>
              ) : (
                <span className="font-secondary text-xs font-medium text-slate-500 tabular-nums">
                  {monthBookingTotals.activeBookings.toLocaleString("th-TH")}{" "}
                  คิว ·{" "}
                  {monthBookingTotals.totalHeadcount.toLocaleString("th-TH")} คน
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Minimalist Hairline Legend + View Switcher */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex max-w-full flex-nowrap items-center gap-x-4 gap-y-1 overflow-x-auto font-secondary text-xs text-slate-600 sm:flex-wrap sm:overflow-visible">
            <span className="inline-flex shrink-0 items-center gap-1.5">
              <span
                className="size-2 rounded-full border border-slate-400 bg-white"
                aria-hidden="true"
              />
              <span>ว่าง</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5">
              <span
                className="size-2 rounded-full bg-brand-blue"
                aria-hidden="true"
              />
              <span>มีจอง</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5">
              <span
                className="size-2 rounded-full bg-destructive"
                aria-hidden="true"
              />
              <span>เต็ม</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5">
              <span
                className="size-2 rounded-full bg-slate-400"
                aria-hidden="true"
              />
              <span>ปิดปรับปรุง</span>
            </span>
          </div>

          {onViewModeChange ? (
            <div
              role="group"
              aria-label="สลับมุมมองปฏิทิน"
              className="inline-flex items-center rounded-md border border-slate-200/90 bg-slate-50/80 p-0.5"
            >
              <button
                type="button"
                aria-pressed={viewMode === "week"}
                onClick={() => onViewModeChange("week")}
                className={cn(
                  "min-h-9 cursor-pointer rounded px-3 font-primary text-xs font-semibold transition-colors sm:min-h-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/60",
                  viewMode === "week"
                    ? "bg-white text-slate-950 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                สัปดาห์
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "month"}
                onClick={() => onViewModeChange("month")}
                className={cn(
                  "min-h-9 cursor-pointer rounded px-3 font-primary text-xs font-semibold transition-colors sm:min-h-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/60",
                  viewMode === "month"
                    ? "bg-white text-slate-950 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                เดือน
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* แบนเนอร์แจ้งเตือนเมื่อสนามอยู่ในสถานะปิดปรับปรุง */}
      {facility.status === "maintenance" ? (
        <div className="flex items-center gap-2.5 border-b border-gold-200 bg-gold-50 px-4 py-2 font-secondary text-xs text-gold-900 sm:px-6 lg:px-8">
          <TriangleAlert
            className="size-4 shrink-0 text-gold-700"
            aria-hidden="true"
          />
          <span>
            สนามอยู่ในสถานะ{" "}
            <strong className="font-semibold">ปิดปรับปรุงทั้งสนาม</strong> —
            งดรับจองใหม่ชั่วคราว แต่คิวเดิมยังเช็กอินและจัดการรอบเวลาได้ตามปกติ
          </span>
        </div>
      ) : null}

      <StaffCalendarCellContext.Provider value={cellContextValue}>
        <div
          aria-busy={isLoadingMonth}
          className={cn(
            "flex w-full flex-1 flex-col transition-opacity duration-200 motion-reduce:transition-none",
            isLoadingMonth && "pointer-events-none opacity-45"
          )}
        >
          {/* มุมมองมือถือ (<md): มินิปฏิทินเต็มขอบ + Daily Agenda Stream */}
          <div className="md:hidden">
            <div className="px-2 py-2.5">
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
                className="w-full p-0"
                classNames={{
                  root: "w-full",
                  months: "w-full flex flex-col",
                  month: "w-full flex flex-col gap-0",
                  month_caption: "hidden",
                  month_grid: "w-full table-fixed border-collapse",
                  weekdays: "table-row border-b border-slate-200/80",
                  weekday:
                    "table-cell py-2 text-center font-primary text-xs font-bold text-slate-500 select-none first:text-rose-700 last:text-slate-700",
                  week: "table-row mt-0",
                  day: "table-cell p-0 align-middle",
                  today: "bg-transparent",
                  outside: "text-slate-300",
                }}
                components={MOBILE_CALENDAR_COMPONENTS}
              />
            </div>

            {/* Edge-to-Edge Daily Agenda Stream */}
            <div
              ref={mobileAgendaRef}
              className="border-t border-slate-200/80 bg-white px-4 py-4"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-navy-surface font-primary text-sm font-bold text-white tabular-nums"
                  >
                    {Number.isFinite(activeDayNumber) ? activeDayNumber : ""}
                  </span>
                  <div className="min-w-0">
                    <h3 className="truncate font-primary text-sm font-bold text-slate-950">
                      {formatThaiFullDateBE(activeDateKey)}
                    </h3>
                    <p className="font-secondary text-xs text-slate-500 tabular-nums">
                      {(activeDaySummary?.activeBookings ?? 0).toLocaleString(
                        "th-TH"
                      )}{" "}
                      คิว ·{" "}
                      {(activeDaySummary?.totalHeadcount ?? 0).toLocaleString(
                        "th-TH"
                      )}{" "}
                      คน
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectDate(activeDateKey)}
                  className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 font-primary text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.98] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/60"
                >
                  <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                  <span>จัดการรอบ</span>
                </button>
              </div>

              {activeDayBookings.length > 0 ? (
                <ul
                  aria-label={`รายการจองวันที่ ${formatThaiFullDateBE(activeDateKey)}`}
                  className="mt-3 divide-y divide-slate-100 border-t border-slate-100"
                >
                  {activeDayBookings.map((booking) => (
                    <li key={booking.bookingId} data-agenda-row="">
                      <Link
                        href={buildCheckinSearchHref(booking.bookingCode)}
                        className="group flex items-center justify-between gap-3 py-3 transition-colors hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-primary text-xs font-bold text-slate-900 tabular-nums">
                              {booking.openTime}–{booking.closeTime}
                            </span>
                            <span
                              className={cn(
                                "font-primary text-xs font-semibold",
                                BOOKING_STATUS_TEXT_CLASS[booking.status]
                              )}
                            >
                              · {BOOKING_STATUS_LABEL[booking.status]}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 font-secondary text-xs">
                            <span
                              className={cn(
                                "font-primary font-semibold",
                                booking.status === "cancelled"
                                  ? "text-slate-500 line-through"
                                  : "text-brand-blue"
                              )}
                            >
                              {booking.bookingCode}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="truncate text-slate-700">
                              {booking.userName}
                            </span>
                            <span className="text-slate-500 tabular-nums">
                              ({booking.headcount} คน)
                            </span>
                          </div>
                        </div>

                        <ArrowUpRight
                          className="size-4 shrink-0 text-slate-400 transition-colors group-hover:text-brand-blue"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-3 border-t border-slate-100 py-8 text-center">
                  <p className="font-secondary text-xs text-slate-500">
                    ยังไม่มีรายการจองในวันที่เลือก
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* มุมมองเดสก์ท็อป (md+): Edge-to-Edge Full-Bleed Calendar Grid */}
          <div ref={desktopGridRef} className="hidden w-full flex-1 md:block">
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
              className="w-full p-0"
              classNames={{
                root: "w-full",
                months: "w-full flex flex-col",
                month: "w-full flex flex-col gap-0",
                month_caption: "hidden",
                month_grid: "w-full table-fixed border-collapse",
                weekdays: "table-row border-b border-slate-200/80 bg-white",
                weekday:
                  "table-cell py-2.5 text-center font-primary text-xs font-bold tracking-wider text-slate-500 select-none border-r border-slate-200/60 last:border-r-0 first:text-rose-700 last:text-slate-700",
                week: "table-row mt-0",
                day: "table-cell p-0 align-top",
                today: "bg-transparent",
                outside: "text-slate-300",
              }}
              components={DESKTOP_CALENDAR_COMPONENTS}
            />
          </div>
        </div>
      </StaffCalendarCellContext.Provider>

      {/* Whisper-quiet Operational Footer */}
      <div className="border-t border-slate-200/80 bg-white px-4 py-2.5 font-secondary text-xs text-slate-500 sm:px-6 lg:px-8">
        <div className="flex items-center gap-1.5 md:hidden">
          <QrCode
            className="size-3.5 shrink-0 text-brand-blue"
            aria-hidden="true"
          />
          <span>แตะที่วันที่หรือรายการจองเพื่อดูรายละเอียดและเช็กอิน</span>
        </div>
        <div className="hidden flex-wrap items-center justify-between gap-3 md:flex">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <QrCode
                className="size-3.5 shrink-0 text-brand-blue"
                aria-hidden="true"
              />
              <span>แถบการจอง:</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-3.5 rounded-[3px] bg-brand-blue"
                aria-hidden="true"
              />
              <span>รอเช็กอิน</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-3.5 rounded-[3px] bg-emerald-600"
                aria-hidden="true"
              />
              <span>เช็กอินแล้ว</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-3.5 rounded-[3px] bg-slate-200"
                aria-hidden="true"
              />
              <span className="line-through">ยกเลิก</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays
              className="size-3.5 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <span>
              คลิกช่องวันเพื่อจัดการรอบเวลา · คีย์ลัด [ ] เปลี่ยนเดือน · T ไปวันนี้
            </span>
          </span>
        </div>
      </div>
    </section>
  );
}
