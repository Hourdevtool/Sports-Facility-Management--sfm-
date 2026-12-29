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
  TriangleAlert,
} from "lucide-react";

import {
  buildCheckinSearchHref,
  formatThaiDayColumnHeader,
  formatThaiFullDateBE,
  formatThaiWeekRangeBE,
  getBangkokNowMinutesAndLabel,
  getConsecutiveDateKeys,
  parseHHMMToMinutes,
} from "@/lib/facilities/calendar-helpers";
import { cn } from "@/lib/utils";
import type { StaffBookingStatus } from "@/types/checkin";
import type { FacilityItemDTO } from "@/types/facility";
import type {
  StaffCalendarDaySummaryDTO,
  StaffFacilityBookingSummaryDTO,
} from "@/types/staff-facility";

export type FacilityCalendarViewMode = "week" | "month";

export interface StaffFacilityWeekGridProps {
  readonly facility: FacilityItemDTO;
  readonly weekStartDate: Date;
  readonly mobileStartDate: Date;
  readonly days: Readonly<Record<string, StaffCalendarDaySummaryDTO>>;
  readonly selectedDateKey: string | null;
  readonly todayKey: string;
  readonly isLoadingMonth: boolean;
  readonly viewMode: FacilityCalendarViewMode;
  readonly onViewModeChange: (mode: FacilityCalendarViewMode) => void;
  readonly onShiftWeek: (deltaDays: number) => void;
  readonly onShiftMobileDays: (deltaDays: number) => void;
  readonly onGoToday: () => void;
  readonly onSelectDate: (dateKey: string) => void;
}

const HOUR_HEIGHT_PX = 64;

const BLOCK_TONE_STYLES: Readonly<
  Record<
    StaffBookingStatus,
    {
      readonly container: string;
      readonly dot: string;
      readonly meta: string;
    }
  >
> = {
  pending: {
    container:
      "border-blue-200/90 bg-blue-50/90 text-blue-950 hover:border-blue-300 hover:bg-blue-100/80",
    dot: "bg-brand-blue",
    meta: "text-blue-800/80",
  },
  checked_in: {
    container:
      "border-emerald-200/90 bg-emerald-50/90 text-emerald-950 hover:border-emerald-300 hover:bg-emerald-100/80",
    dot: "bg-emerald-600",
    meta: "text-emerald-800/80",
  },
  cancelled: {
    container:
      "border-slate-200/90 bg-slate-100/80 text-slate-500 line-through hover:bg-slate-200/70",
    dot: "bg-slate-400",
    meta: "text-slate-500",
  },
};

interface GroupedSlotBlock {
  readonly timeId: number;
  readonly openTime: string;
  readonly closeTime: string;
  readonly startMin: number;
  readonly endMin: number;
  readonly bookings: readonly StaffFacilityBookingSummaryDTO[];
  readonly activeCount: number;
  readonly activeHeadcount: number;
  readonly primaryStatus: StaffBookingStatus;
}

function groupDayBookingsBySlot(
  bookings: readonly StaffFacilityBookingSummaryDTO[]
): readonly GroupedSlotBlock[] {
  const byTimeId = new Map<number, StaffFacilityBookingSummaryDTO[]>();
  for (const booking of bookings) {
    const existing = byTimeId.get(booking.timeId);
    if (existing) {
      existing.push(booking);
    } else {
      byTimeId.set(booking.timeId, [booking]);
    }
  }

  const blocks: GroupedSlotBlock[] = [];
  for (const [timeId, list] of byTimeId) {
    const sorted = [
      ...list.filter((b) => b.status !== "cancelled"),
      ...list.filter((b) => b.status === "cancelled"),
    ];
    const first = sorted[0];
    if (!first) continue;

    const activeItems = sorted.filter((b) => b.status !== "cancelled");
    const activeHeadcount = activeItems.reduce(
      (sum, item) => sum + item.headcount,
      0
    );

    const hasPending = activeItems.some((b) => b.status === "pending");
    const hasCheckedIn = activeItems.some((b) => b.status === "checked_in");
    const primaryStatus: StaffBookingStatus = hasPending
      ? "pending"
      : hasCheckedIn
        ? "checked_in"
        : "cancelled";

    blocks.push({
      timeId,
      openTime: first.openTime,
      closeTime: first.closeTime,
      startMin: parseHHMMToMinutes(first.openTime),
      endMin: parseHHMMToMinutes(first.closeTime),
      bookings: sorted,
      activeCount: activeItems.length,
      activeHeadcount,
      primaryStatus,
    });
  }

  return blocks.sort((a, b) => a.startMin - b.startMin);
}

export function StaffFacilityWeekGrid({
  facility,
  weekStartDate,
  mobileStartDate,
  days,
  selectedDateKey,
  todayKey,
  isLoadingMonth,
  viewMode,
  onViewModeChange,
  onShiftWeek,
  onShiftMobileDays,
  onGoToday,
  onSelectDate,
}: StaffFacilityWeekGridProps) {
  const gridBodyRef = React.useRef<HTMLDivElement | null>(null);
  const [nowInfo, setNowInfo] = React.useState<{
    readonly minutes: number;
    readonly label: string;
  } | null>(null);

  // อัปเดตเส้นเวลาปัจจุบัน (Asia/Bangkok) ทุก 1 นาทีบนฝั่งไคลเอนต์
  React.useEffect(() => {
    const update = () => setNowInfo(getBangkokNowMinutesAndLabel());
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const desktopDateKeys = React.useMemo(
    () => getConsecutiveDateKeys(weekStartDate, 7),
    [weekStartDate]
  );

  const mobileDateKeys = React.useMemo(
    () => getConsecutiveDateKeys(mobileStartDate, 3),
    [mobileStartDate]
  );

  // คำนวณช่วงชั่วโมงบนแกนตั้งให้ครอบคลุมรอบเปิด–ปิดจริงของสนาม
  const { startHour, endHour, hours } = React.useMemo(() => {
    let minHour = 6;
    let maxHour = 22;

    for (const slot of facility.timeSlots) {
      const openH = Math.floor(parseHHMMToMinutes(slot.openTime) / 60);
      const closeH = Math.ceil(parseHHMMToMinutes(slot.closeTime) / 60);
      if (openH < minHour) minHour = openH;
      if (closeH > maxHour) maxHour = closeH;
    }

    minHour = Math.max(0, minHour);
    maxHour = Math.min(24, Math.max(minHour + 6, maxHour));

    const list: number[] = [];
    for (let h = minHour; h < maxHour; h += 1) {
      list.push(h);
    }
    return { startHour: minHour, endHour: maxHour, hours: list };
  }, [facility.timeSlots]);

  const totalHeightPx = (endHour - startHour) * HOUR_HEIGHT_PX;
  const weekKey = desktopDateKeys[0] ?? todayKey;

  const weekTotals = React.useMemo(() => {
    let activeBookings = 0;
    let totalHeadcount = 0;
    for (const key of desktopDateKeys) {
      const summary = days[key];
      if (!summary) continue;
      activeBookings += summary.activeBookings;
      totalHeadcount += summary.totalHeadcount;
    }
    return { activeBookings, totalHeadcount };
  }, [desktopDateKeys, days]);

  // GSAP staggered entrance สำหรับบล็อกเวลาเมื่อเปลี่ยนสัปดาห์หรือสลับสนาม
  React.useEffect(() => {
    if (isLoadingMonth) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const container = gridBodyRef.current;
    if (!container) return;

    const ctx = gsap.context(() => {
      const blocks = container.querySelectorAll("[data-week-block]");
      if (blocks.length === 0) return;
      gsap.fromTo(
        blocks,
        { opacity: 0, y: 6 },
        {
          opacity: 1,
          y: 0,
          duration: 0.26,
          stagger: { each: 0.02, from: "start" },
          ease: "power3.out",
          clearProps: "transform,opacity",
        }
      );
    }, container);

    return () => ctx.revert();
  }, [weekKey, facility.id, isLoadingMonth]);

  // คีย์ลัด [ / ] เปลี่ยนสัปดาห์ และ T ไปวันนี้ (บล็อกเมื่อเปิด modal/dialog)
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
        onShiftWeek(-7);
      } else if (event.key === "]") {
        event.preventDefault();
        onShiftWeek(7);
      } else if (event.key === "t" || event.key === "T") {
        event.preventDefault();
        onGoToday();
      }
    };

    window.addEventListener("keydown", handleWindowKeyDown);
    return () => window.removeEventListener("keydown", handleWindowKeyDown);
  }, [onShiftWeek, onGoToday]);

  const nowTopPx = React.useMemo(() => {
    if (!nowInfo) return null;
    const minVisible = startHour * 60;
    const maxVisible = endHour * 60;
    if (nowInfo.minutes < minVisible || nowInfo.minutes > maxVisible) {
      return null;
    }
    return ((nowInfo.minutes - minVisible) / 60) * HOUR_HEIGHT_PX;
  }, [nowInfo, startHour, endHour]);

  const renderColumns = (dateKeys: readonly string[], isMobile: boolean) => {
    const hasTodayInView = dateKeys.includes(todayKey);

    return (
      <div className="flex flex-1 flex-col">
        {/* Sticky Day Column Headers */}
        <div className="sticky top-0 z-10 flex border-b border-slate-200/80 bg-white">
          <div className="w-14 shrink-0 border-r border-slate-200/60 sm:w-16" />
          <div
            className={cn(
              "grid flex-1",
              isMobile ? "grid-cols-3" : "grid-cols-7"
            )}
          >
            {dateKeys.map((dateKey, idx) => {
              const info = formatThaiDayColumnHeader(dateKey);
              const isToday = dateKey === todayKey;
              const isSelected = selectedDateKey === dateKey;
              const daySummary = days[dateKey];
              const bookingCount = daySummary?.activeBookings ?? 0;

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => onSelectDate(dateKey)}
                  aria-current={isToday ? "date" : undefined}
                  aria-label={`เปิดจัดการรอบเวลาวันที่ ${formatThaiFullDateBE(dateKey)} (${bookingCount} คิว)`}
                  className={cn(
                    "group flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 border-r border-slate-200/60 px-1 py-2 transition-colors last:border-r-0 hover:bg-slate-50/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60",
                    isSelected && "bg-blue-50/40"
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        "font-primary text-xs font-semibold",
                        isToday
                          ? "text-brand-blue"
                          : info.isSunday
                            ? "text-rose-700"
                            : "text-slate-500"
                      )}
                    >
                      {info.weekday}
                    </span>
                    <span
                      className={cn(
                        "inline-flex min-w-6 items-center justify-center rounded-md px-1.5 py-0.5 font-primary text-sm font-bold tabular-nums transition-colors",
                        isToday
                          ? "bg-brand-blue text-white"
                          : info.isSunday
                            ? "text-rose-700 group-hover:bg-rose-50"
                            : "text-slate-900 group-hover:bg-slate-100"
                      )}
                    >
                      {info.dayNumber}
                    </span>
                  </div>
                  <span
                    className={cn(
                      "font-secondary text-xs tabular-nums",
                      bookingCount > 0 ? "text-slate-600" : "text-slate-400"
                    )}
                  >
                    {bookingCount > 0 ? `${bookingCount} คิว` : "ว่าง"}
                  </span>
                  {idx === 0 ? null : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Time-Grid Canvas */}
        <div
          className="relative flex w-full"
          style={{ height: `${totalHeightPx}px` }}
        >
          {/* Left Hourly Axis Gutter */}
          <div
            aria-hidden="true"
            className="relative w-14 shrink-0 border-r border-slate-200/60 bg-white select-none sm:w-16"
          >
            {hours.map((hour, idx) => (
              <div
                key={hour}
                style={{ top: `${idx * HOUR_HEIGHT_PX}px` }}
                className="absolute right-2 -translate-y-2 font-primary text-xs font-medium text-slate-400 tabular-nums sm:right-2.5"
              >
                {idx === 0 ? "" : `${String(hour).padStart(2, "0")}:00`}
              </div>
            ))}

            {/* ป้ายเวลาปัจจุบันสีแดงในแกนเวลา */}
            {hasTodayInView && nowTopPx !== null && nowInfo ? (
              <div
                style={{ top: `${nowTopPx}px` }}
                className="absolute right-1.5 z-20 -translate-y-1/2 rounded bg-rose-600 px-1 py-0.5 font-primary text-xs font-bold text-white tabular-nums"
              >
                {nowInfo.label}
              </div>
            ) : null}
          </div>

          {/* Day Columns */}
          <div
            className={cn(
              "relative grid flex-1",
              isMobile ? "grid-cols-3" : "grid-cols-7"
            )}
          >
            {/* เส้นแบ่งชั่วโมงแนวนอนบาง 1px */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0"
            >
              {hours.map((hour, idx) => (
                <div
                  key={hour}
                  style={{
                    top: `${idx * HOUR_HEIGHT_PX}px`,
                    height: `${HOUR_HEIGHT_PX}px`,
                  }}
                  className="absolute inset-x-0 border-b border-slate-100"
                />
              ))}
            </div>

            {dateKeys.map((dateKey) => {
              const isToday = dateKey === todayKey;
              const daySummary = days[dateKey];
              const slotBlocks = groupDayBookingsBySlot(
                daySummary?.bookings ?? []
              );

              return (
                <div
                  key={dateKey}
                  className={cn(
                    "relative border-r border-slate-200/60 last:border-r-0",
                    isToday && "bg-blue-50/15"
                  )}
                >
                  {/* พื้นหลังรอบเวลาที่ปิดชั่วคราวหรือสนามปิดปรับปรุง */}
                  {facility.timeSlots.map((slot) => {
                    const isSlotClosed =
                      !slot.isActive || facility.status === "maintenance";
                    if (!isSlotClosed) return null;
                    const sMin = parseHHMMToMinutes(slot.openTime);
                    const eMin = parseHHMMToMinutes(slot.closeTime);
                    const top = ((sMin - startHour * 60) / 60) * HOUR_HEIGHT_PX;
                    const height = Math.max(
                      28,
                      ((eMin - sMin) / 60) * HOUR_HEIGHT_PX
                    );

                    return (
                      <div
                        key={`closed-${slot.id}`}
                        aria-hidden="true"
                        style={{ top: `${top}px`, height: `${height}px` }}
                        className="pointer-events-none absolute inset-x-1 z-0 flex items-start justify-end rounded-md bg-slate-100/75 p-1.5"
                      >
                        <span className="font-secondary text-xs text-slate-400">
                          ปิดรอบ
                        </span>
                      </div>
                    );
                  })}

                  {/* ปุ่มครอบพื้นที่ว่างของคอลัมน์เพื่อคลิกเปิด Drawer จัดการรอบเวลา */}
                  <button
                    type="button"
                    onClick={() => onSelectDate(dateKey)}
                    aria-label={`จัดการตารางและรอบเวลาวันที่ ${formatThaiFullDateBE(dateKey)}`}
                    className="absolute inset-0 z-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60"
                  />

                  {/* บล็อกกำหนดการจองแบบ Soft Pastel Time-Block */}
                  {slotBlocks.map((block) => {
                    const top =
                      ((block.startMin - startHour * 60) / 60) * HOUR_HEIGHT_PX;
                    const rawHeight =
                      ((block.endMin - block.startMin) / 60) * HOUR_HEIGHT_PX;
                    const height = Math.max(52, rawHeight - 4);
                    const style = BLOCK_TONE_STYLES[block.primaryStatus];
                    const isFull =
                      block.activeHeadcount >= facility.maxPlayers &&
                      block.activeCount > 0;

                    // กรณีมี 1 คิวในรอบนี้: แสดงเป็นบล็อก Link เต็มชิ้นคลิกไปเช็กอินทันที
                    if (block.bookings.length === 1) {
                      const booking = block.bookings[0]!;
                      return (
                        <Link
                          key={`${dateKey}-${block.timeId}`}
                          data-week-block=""
                          href={buildCheckinSearchHref(booking.bookingCode)}
                          style={{ top: `${top + 2}px`, height: `${height}px` }}
                          title={`คลิกเพื่อค้นหารหัส ${booking.bookingCode} (${booking.userName}) ที่หน้าเช็กอิน`}
                          className={cn(
                            "group/block absolute inset-x-1.5 z-10 flex flex-col justify-between overflow-hidden rounded-lg border px-2.5 py-2 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:shadow-xs motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/60",
                            style.container
                          )}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <span className="flex min-w-0 items-center gap-1.5 truncate">
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    "size-2 shrink-0 rounded-full",
                                    style.dot
                                  )}
                                />
                                <span className="truncate font-primary text-xs font-bold tabular-nums">
                                  {booking.bookingCode}
                                </span>
                              </span>
                              <ArrowUpRight
                                className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover/block:opacity-100 motion-reduce:transition-none"
                                aria-hidden="true"
                              />
                            </div>
                            <p className="truncate font-secondary text-xs font-medium">
                              {booking.userName}
                            </p>
                          </div>

                          <div
                            className={cn(
                              "flex flex-wrap items-center justify-between gap-1 font-secondary text-xs tabular-nums",
                              style.meta
                            )}
                          >
                            <span>
                              {block.openTime}–{block.closeTime}
                            </span>
                            <span>{booking.headcount} คน</span>
                          </div>
                        </Link>
                      );
                    }

                    // กรณีมีหลายคิวในรอบเดียวกัน: แสดงการ์ดกลุ่มรอบเวลาพร้อมลิงก์ย่อยแต่ละคิว
                    const maxInline = height >= 112 ? 2 : 1;
                    const inlineBookings = block.bookings.slice(0, maxInline);
                    const moreCount = Math.max(
                      0,
                      block.bookings.length - inlineBookings.length
                    );

                    return (
                      <div
                        key={`${dateKey}-${block.timeId}`}
                        data-week-block=""
                        style={{ top: `${top + 2}px`, height: `${height}px` }}
                        className={cn(
                          "absolute inset-x-1.5 z-10 flex flex-col overflow-hidden rounded-lg border px-2 py-1.5 transition-shadow duration-150 hover:shadow-xs",
                          style.container
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-primary text-xs font-bold tabular-nums">
                            {block.openTime}–{block.closeTime}
                          </span>
                          <span
                            className={cn(
                              "shrink-0 font-primary text-xs font-semibold tabular-nums",
                              isFull ? "text-destructive" : style.meta
                            )}
                          >
                            {block.activeHeadcount}/{facility.maxPlayers}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-1 flex-col gap-1 overflow-hidden">
                          {inlineBookings.map((booking) => (
                            <Link
                              key={booking.bookingId}
                              href={buildCheckinSearchHref(booking.bookingCode)}
                              className="group/item flex items-center justify-between gap-1 truncate rounded bg-white/80 px-1.5 py-0.5 font-secondary text-xs text-slate-900 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/60"
                            >
                              <span className="truncate font-primary font-semibold tabular-nums">
                                {booking.bookingCode}
                              </span>
                              <span className="hidden truncate text-slate-600 lg:inline">
                                {booking.userName}
                              </span>
                              <ArrowUpRight
                                className="size-3 shrink-0 text-slate-400 group-hover/item:text-brand-blue"
                                aria-hidden="true"
                              />
                            </Link>
                          ))}

                          {moreCount > 0 ? (
                            <button
                              type="button"
                              onClick={() => onSelectDate(dateKey)}
                              className="w-fit cursor-pointer rounded px-1.5 py-0.5 font-primary text-xs font-semibold text-brand-blue transition-colors hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/60"
                            >
                              +{moreCount} คิว
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}

                  {/* เส้นบอกเวลาปัจจุบันสีแดง (Live Current-Time Line) เฉพาะคอลัมน์วันนี้ */}
                  {isToday && nowTopPx !== null ? (
                    <div
                      aria-hidden="true"
                      style={{ top: `${nowTopPx}px` }}
                      className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                    >
                      <span className="-ml-1.5 size-2.5 shrink-0 rounded-full bg-rose-500" />
                      <span className="h-[1.5px] w-full bg-rose-500" />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label="ตารางเวลารายสัปดาห์ของสนามกีฬา"
      className="flex w-full flex-1 flex-col bg-white"
    >
      {/* แถบควบคุมสัปดาห์ + สลับมุมมอง สัปดาห์ | เดือน */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-3">
          {/* Desktop 7-day shift */}
          <div className="hidden items-center overflow-hidden rounded-md border border-slate-200/90 bg-white md:inline-flex">
            <button
              type="button"
              onClick={() => onShiftWeek(-7)}
              aria-label="สัปดาห์ก่อนหน้า"
              title="สัปดาห์ก่อนหน้า ([)"
              className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-950 active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onGoToday}
              title="กลับไปยังวันนี้ (T)"
              className="min-h-8 cursor-pointer border-x border-slate-200/90 px-3 font-primary text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 hover:text-brand-blue active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60"
            >
              วันนี้
            </button>
            <button
              type="button"
              onClick={() => onShiftWeek(7)}
              aria-label="สัปดาห์ถัดไป"
              title="สัปดาห์ถัดไป (])"
              className="inline-flex min-h-8 min-w-8 cursor-pointer items-center justify-center text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-950 active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>

          {/* Mobile 3-day shift */}
          <div className="inline-flex items-center overflow-hidden rounded-md border border-slate-200/90 bg-white md:hidden">
            <button
              type="button"
              onClick={() => onShiftMobileDays(-3)}
              aria-label="3 วันก่อนหน้า"
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center text-slate-600 transition-colors hover:bg-slate-50 active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60"
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onGoToday}
              className="min-h-11 cursor-pointer border-x border-slate-200/90 px-3 font-primary text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60"
            >
              วันนี้
            </button>
            <button
              type="button"
              onClick={() => onShiftMobileDays(3)}
              aria-label="3 วันถัดไป"
              className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center text-slate-600 transition-colors hover:bg-slate-50 active:scale-[0.97] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="hidden font-primary text-xl font-bold tracking-[-0.03em] text-slate-950 md:block lg:text-2xl">
              {formatThaiWeekRangeBE(desktopDateKeys)}
            </h2>
            <h2 className="font-primary text-lg font-bold tracking-[-0.02em] text-slate-950 md:hidden">
              {formatThaiWeekRangeBE(mobileDateKeys)}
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
                  {weekTotals.activeBookings.toLocaleString("th-TH")} คิว ·{" "}
                  {weekTotals.totalHeadcount.toLocaleString("th-TH")} คน
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Minimalist Legend + View Switcher (สัปดาห์ | เดือน) */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden items-center gap-3.5 font-secondary text-xs text-slate-600 lg:flex">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="size-2 rounded-full bg-brand-blue"
                aria-hidden="true"
              />
              <span>รอเช็กอิน</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="size-2 rounded-full bg-emerald-600"
                aria-hidden="true"
              />
              <span>เช็กอินแล้ว</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="size-2 rounded-full bg-slate-300"
                aria-hidden="true"
              />
              <span>ปิดรอบ</span>
            </span>
          </div>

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

      {/* Time-Grid Body */}
      <div
        ref={gridBodyRef}
        aria-busy={isLoadingMonth}
        className={cn(
          "flex w-full flex-1 flex-col transition-opacity duration-200 motion-reduce:transition-none",
          isLoadingMonth && "pointer-events-none opacity-45"
        )}
      >
        <div className="md:hidden">{renderColumns(mobileDateKeys, true)}</div>
        <div className="hidden md:block">
          {renderColumns(desktopDateKeys, false)}
        </div>
      </div>

      {/* Quiet Footer */}
      <div className="border-t border-slate-200/80 bg-white px-4 py-2.5 font-secondary text-xs text-slate-500 sm:px-6 lg:px-8">
        <div className="flex items-center gap-1.5 md:hidden">
          <QrCode
            className="size-3.5 shrink-0 text-brand-blue"
            aria-hidden="true"
          />
          <span>แตะบล็อกการจองเพื่อเช็กอิน หรือแตะหัววันเพื่อจัดการรอบเวลา</span>
        </div>
        <div className="hidden flex-wrap items-center justify-between gap-3 md:flex">
          <span className="inline-flex items-center gap-1.5">
            <QrCode
              className="size-3.5 shrink-0 text-brand-blue"
              aria-hidden="true"
            />
            <span>คลิกบล็อกการจองเพื่อค้นหารหัสในหน้าเช็กอินทันที</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays
              className="size-3.5 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <span>
              คลิกหัววันหรือช่องว่างเพื่อจัดการรอบเวลา · คีย์ลัด [ ] เปลี่ยนสัปดาห์
              · T ไปวันนี้
            </span>
          </span>
        </div>
      </div>
    </section>
  );
}
