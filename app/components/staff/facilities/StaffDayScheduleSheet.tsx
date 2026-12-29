"use client";

import * as React from "react";
import Link from "next/link";
import {
  Archive,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Power,
  QrCode,
  SlidersHorizontal,
  Users,
} from "lucide-react";

import { Button, buttonVariants } from "@/app/components/ui/Button";
import { SlideOverSheet } from "@/app/components/ui/SlideOverSheet";
import { StatusBadge } from "@/app/components/ui/StatusBadge";
import {
  buildCheckinSearchHref,
  formatThaiFullDateBE,
} from "@/lib/facilities/calendar-helpers";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { StaffBookingStatus } from "@/types/checkin";
import type { FacilityItemDTO } from "@/types/facility";
import type {
  StaffCalendarDaySummaryDTO,
  StaffFacilityBookingSummaryDTO,
} from "@/types/staff-facility";

export interface StaffDayScheduleSheetProps {
  readonly open: boolean;
  readonly dateKey: string | null;
  readonly facility: FacilityItemDTO;
  readonly daySummary: StaffCalendarDaySummaryDTO | undefined;
  readonly togglingSlotIds: ReadonlySet<number>;
  readonly onClose: () => void;
  readonly onToggleTimeSlot: (timeId: number, nextActive: boolean) => void;
  readonly onOpenSettings: () => void;
}

const BOOKING_STATUS_BADGE: Readonly<
  Record<
    StaffBookingStatus,
    {
      readonly label: string;
      readonly variant: "pending" | "active" | "suspended";
    }
  >
> = {
  pending: { label: "รอเช็กอิน", variant: "pending" },
  checked_in: { label: "เช็กอินแล้ว", variant: "active" },
  cancelled: { label: "ยกเลิก", variant: "suspended" },
};

export function StaffDayScheduleSheet({
  open,
  dateKey,
  facility,
  daySummary,
  togglingSlotIds,
  onClose,
  onToggleTimeSlot,
  onOpenSettings,
}: StaffDayScheduleSheetProps) {
  // แผงด้านขวาแสดงรายละเอียดคิวจองของวันที่เลือก และปุ่มสลับเปิด-ปิดรอบเวลาประจำวัน
  const bookingsByTimeId = React.useMemo(() => {
    const map = new Map<number, StaffFacilityBookingSummaryDTO[]>();
    if (!daySummary) return map;
    for (const booking of daySummary.bookings) {
      const list = map.get(booking.timeId);
      if (list) {
        list.push(booking);
      } else {
        map.set(booking.timeId, [booking]);
      }
    }
    return map;
  }, [daySummary]);

  // จัดกลุ่มคิวจองที่ผูกกับรอบเวลาเดิมซึ่งถูก Soft-Archive ไปแล้ว เพื่อให้ประวัติไม่สูญหาย
  const archivedSlotGroups = React.useMemo(() => {
    if (!daySummary) return [];
    const activeIds = new Set(facility.timeSlots.map((slot) => slot.id));
    const groups = new Map<
      number,
      {
        readonly timeId: number;
        readonly openTime: string;
        readonly closeTime: string;
        readonly bookings: StaffFacilityBookingSummaryDTO[];
      }
    >();

    for (const booking of daySummary.bookings) {
      if (activeIds.has(booking.timeId)) continue;
      const existing = groups.get(booking.timeId);
      if (existing) {
        existing.bookings.push(booking);
      } else {
        groups.set(booking.timeId, {
          timeId: booking.timeId,
          openTime: booking.openTime,
          closeTime: booking.closeTime,
          bookings: [booking],
        });
      }
    }

    return Array.from(groups.values()).sort((a, b) =>
      a.openTime.localeCompare(b.openTime)
    );
  }, [daySummary, facility.timeSlots]);

  const checkedInCount = React.useMemo(() => {
    if (!daySummary) return 0;
    return daySummary.bookings.filter((b) => b.status === "checked_in").length;
  }, [daySummary]);

  const handleToggleSlot = async (
    slot: FacilityItemDTO["timeSlots"][number],
    activeBookingCount: number,
    activeHeadcount: number
  ): Promise<void> => {
    const confirmed = slot.isActive
      ? await notify.confirm({
          title: `ปิดรับจองรอบ ${slot.openTime}–${slot.closeTime} น. ทุกวัน?`,
          description:
            activeBookingCount > 0
              ? `การปิดรอบนี้มีผลกับตารางประจำวันของสนามทุกวัน (วันที่เลือกมีคิวจองอยู่ ${activeBookingCount.toLocaleString("th-TH")} คิว / ${activeHeadcount.toLocaleString("th-TH")} คน — คิวเดิมจะไม่ถูกยกเลิกอัตโนมัติ)`
              : "การปิดรอบนี้มีผลกับตารางประจำวันของสนามทุกวัน ผู้ใช้งานจะไม่สามารถจองรอบนี้ได้จนกว่าจะเปิดอีกครั้ง",
          confirmText: "ยืนยันปิดรอบประจำวัน",
          cancelText: "ยกเลิก",
          tone: "warning",
        })
      : await notify.confirm({
          title: `เปิดรับจองรอบ ${slot.openTime}–${slot.closeTime} น. ทุกวัน?`,
          description:
            "รอบเวลานี้จะกลับมาเปิดให้ประชาชนและโค้ชจองได้ในตารางประจำวันทุกวัน",
          confirmText: "ยืนยันเปิดรับจอง",
          cancelText: "ยกเลิก",
          tone: "primary",
        });

    if (!confirmed) return;
    onToggleTimeSlot(slot.id, !slot.isActive);
  };

  const title = dateKey ? formatThaiFullDateBE(dateKey) : "ตารางการจองรายวัน";
  const description = `${facility.name} · ${facility.sportType} (สูงสุด ${facility.maxPlayers} คน/รอบ)`;

  return (
    <SlideOverSheet
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      defaultWidth={520}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="auto"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="min-h-11 w-full rounded-lg border-slate-200 px-3 font-secondary text-xs font-medium text-slate-700 transition-all duration-150 active:scale-[0.98] motion-reduce:transition-none sm:h-9 sm:min-h-9 sm:w-auto"
          >
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            <span>ตั้งค่าสนาม / รอบเวลา</span>
          </Button>

          <Link
            href="/staff/checkin"
            className={cn(
              buttonVariants({ variant: "brand", size: "auto" }),
              "min-h-11 w-full rounded-[10px] px-4 font-primary text-xs font-semibold transition-all duration-150 active:scale-[0.98] motion-reduce:transition-none sm:h-9 sm:min-h-9 sm:w-auto"
            )}
          >
            <QrCode className="size-3.5" aria-hidden="true" />
            <span>ไปหน้าเช็กอินสนาม</span>
          </Link>
        </div>
      }
    >
      <div className="space-y-5">
        {/* สรุปยอดจองของวันที่เลือก */}
        <div className="grid grid-cols-3 gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
          <div>
            <p className="font-secondary text-xs text-slate-500">
              คิวจองใช้งาน
            </p>
            <p className="mt-0.5 font-primary text-lg font-bold text-slate-950 tabular-nums">
              {(daySummary?.activeBookings ?? 0).toLocaleString("th-TH")}{" "}
              <span className="font-secondary text-xs font-normal text-slate-500">
                คิว
              </span>
            </p>
          </div>
          <div>
            <p className="font-secondary text-xs text-slate-500">
              ผู้เข้าใช้รวม
            </p>
            <p className="mt-0.5 font-primary text-lg font-bold text-slate-950 tabular-nums">
              {(daySummary?.totalHeadcount ?? 0).toLocaleString("th-TH")}{" "}
              <span className="font-secondary text-xs font-normal text-slate-500">
                คน
              </span>
            </p>
          </div>
          <div>
            <p className="font-secondary text-xs text-slate-500">
              เช็กอินแล้ว
            </p>
            <p className="mt-0.5 font-primary text-lg font-bold text-emerald-700 tabular-nums">
              {checkedInCount.toLocaleString("th-TH")}{" "}
              <span className="font-secondary text-xs font-normal text-slate-500">
                คิว
              </span>
            </p>
          </div>
        </div>

        {/* คำชี้แจงเรื่องรอบเวลาประจำวัน */}
        <div className="flex items-start gap-2 rounded-lg border border-slate-200/80 bg-slate-50/60 px-3 py-2.5 font-secondary text-xs leading-relaxed text-slate-600">
          <Info className="mt-0.5 size-4 shrink-0 text-brand-blue" aria-hidden="true" />
          <span>
            การสลับเปิด–ปิดรอบเวลาด้านล่างมีผลกับ{" "}
            <strong className="font-medium text-slate-800">
              ตารางรอบประจำวันของสนามทุกวัน
            </strong>{" "}
            และคลิกที่รายการจองแต่ละแถวเพื่อค้นหารหัสในหน้าเช็กอินได้ทันที
          </span>
        </div>

        {/* รายการแต่ละรอบเวลาและคิวจอง */}
        {facility.timeSlots.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-10 text-center">
            <CalendarClock
              className="size-8 text-slate-300"
              aria-hidden="true"
            />
            <p className="mt-2 font-primary text-sm font-semibold text-slate-700">
              ยังไม่ได้กำหนดรอบเวลาเปิดให้บริการ
            </p>
            <p className="mt-1 font-secondary text-xs text-slate-500">
              กดปุ่ม &ldquo;ตั้งค่าสนาม / รอบเวลา&rdquo; ด้านล่างเพื่อเพิ่มรอบเวลา
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {facility.timeSlots.map((slot) => {
              const slotBookings = bookingsByTimeId.get(slot.id) ?? [];
              const activeBookings = slotBookings.filter(
                (b) => b.status !== "cancelled"
              );
              const activeBookingCount = activeBookings.length;
              const activeHeadcount = activeBookings.reduce(
                (sum, b) => sum + b.headcount,
                0
              );
              const isToggling = togglingSlotIds.has(slot.id);
              const isFull = activeHeadcount >= facility.maxPlayers;

              return (
                <div
                  key={slot.id}
                  className={cn(
                    "animate-in fade-in-0 overflow-hidden rounded-xl border transition-colors duration-200 motion-reduce:animate-none",
                    slot.isActive
                      ? "border-slate-200/90 bg-white"
                      : "border-slate-200/70 bg-slate-50/70"
                  )}
                >
                  {/* หัวรอบเวลา */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <Clock
                        className={cn(
                          "size-4 shrink-0",
                          slot.isActive ? "text-brand-blue" : "text-slate-400"
                        )}
                        aria-hidden="true"
                      />
                      <span className="font-primary text-sm font-semibold text-slate-900 tabular-nums">
                        {slot.openTime}–{slot.closeTime} น.
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-secondary text-xs font-medium tabular-nums",
                          isFull
                            ? "bg-red-50 text-red-800"
                            : activeHeadcount > 0
                              ? "bg-blue-50 text-brand-blue"
                              : "bg-slate-100 text-slate-600"
                        )}
                      >
                        <Users className="size-3" aria-hidden="true" />
                        <span>
                          {activeHeadcount}/{facility.maxPlayers} คน
                        </span>
                      </span>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={slot.isActive}
                      aria-label={
                        slot.isActive
                          ? `ปิดรับจองรอบ ${slot.openTime}–${slot.closeTime} น. ทุกวัน`
                          : `เปิดรับจองรอบ ${slot.openTime}–${slot.closeTime} น. ทุกวัน`
                      }
                      disabled={isToggling}
                      onClick={() => {
                        void handleToggleSlot(
                          slot,
                          activeBookingCount,
                          activeHeadcount
                        );
                      }}
                      className={cn(
                        "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md border px-3 font-secondary text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none sm:h-9 sm:min-h-9",
                        slot.isActive
                          ? "border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                      )}
                    >
                      {isToggling ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      ) : slot.isActive ? (
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      ) : (
                        <Power className="size-3.5" aria-hidden="true" />
                      )}
                      <span>{slot.isActive ? "เปิดรับจอง" : "ปิดรอบ"}</span>
                    </button>
                  </div>

                  {/* รายการจองในรอบนี้ */}
                  {slotBookings.length === 0 ? (
                    <div className="px-3.5 py-3 font-secondary text-xs text-slate-500">
                      ยังไม่มีรายการจองในรอบนี้
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {[...slotBookings]
                        .sort(
                          (a, b) =>
                            Number(a.status === "cancelled") -
                            Number(b.status === "cancelled")
                        )
                        .map((booking) => {
                        const badge = BOOKING_STATUS_BADGE[booking.status];
                        return (
                          <li key={booking.bookingId}>
                            <Link
                              href={buildCheckinSearchHref(booking.bookingCode)}
                              className="group flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-blue-50/50 focus-visible:bg-blue-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-primary text-xs font-bold text-brand-blue group-hover:underline tabular-nums">
                                    {booking.bookingCode}
                                  </span>
                                  <StatusBadge
                                    variant={badge.variant}
                                    label={badge.label}
                                    surface="pill"
                                  />
                                </div>
                                <p className="truncate font-secondary text-xs font-medium text-slate-800">
                                  {booking.userName}{" "}
                                  <span className="font-normal text-slate-500 tabular-nums">
                                    · {booking.headcount} คน
                                  </span>
                                </p>
                              </div>

                              <span className="inline-flex shrink-0 items-center gap-1 font-secondary text-xs font-medium text-slate-500 transition-colors group-hover:text-brand-blue">
                                <span>
                                  {booking.status === "pending"
                                    ? "เช็กอิน"
                                    : "ดูข้อมูล"}
                                </span>
                                <ArrowUpRight
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}

            {/* คิวจองจากรอบเวลาเดิมที่ถูกเก็บเข้าคลังประวัติ (Soft-Archive) */}
            {archivedSlotGroups.length > 0 ? (
              <div className="space-y-2.5 pt-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-primary text-xs font-semibold text-gold-800">
                    <Archive className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>รอบเวลาเดิมที่มีคิวจองค้างอยู่</span>
                  </div>
                  <p className="font-secondary text-xs text-slate-600">
                    ผู้จองเดิมยังคงเข้าเช็กอินและใช้งานได้ตามเวลาที่จองไว้
                  </p>
                </div>

                {archivedSlotGroups.map((group) => (
                  <div
                    key={group.timeId}
                    className="animate-in fade-in-0 overflow-hidden rounded-xl border border-gold-300/80 bg-gold-50/40 duration-200 motion-reduce:animate-none"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-gold-200/80 px-3.5 py-2">
                      <div className="flex items-center gap-2">
                        <Clock
                          className="size-4 shrink-0 text-gold-700"
                          aria-hidden="true"
                        />
                        <span className="font-primary text-sm font-semibold text-gold-900 tabular-nums">
                          {group.openTime}–{group.closeTime} น.
                        </span>
                      </div>
                      <span className="rounded-md bg-gold-100 px-2 py-0.5 font-secondary text-xs font-medium text-gold-900">
                        รอบเวลาเดิม
                      </span>
                    </div>

                    <ul className="divide-y divide-gold-200/50 bg-white">
                      {[...group.bookings]
                        .sort(
                          (a, b) =>
                            Number(a.status === "cancelled") -
                            Number(b.status === "cancelled")
                        )
                        .map((booking) => {
                        const badge = BOOKING_STATUS_BADGE[booking.status];
                        return (
                          <li key={booking.bookingId}>
                            <Link
                              href={buildCheckinSearchHref(booking.bookingCode)}
                              className="group flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-blue-50/50 focus-visible:bg-blue-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-blue/60"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-primary text-xs font-bold text-brand-blue group-hover:underline tabular-nums">
                                    {booking.bookingCode}
                                  </span>
                                  <StatusBadge
                                    variant={badge.variant}
                                    label={badge.label}
                                    surface="pill"
                                  />
                                </div>
                                <p className="truncate font-secondary text-xs font-medium text-slate-800">
                                  {booking.userName}{" "}
                                  <span className="font-normal text-slate-500 tabular-nums">
                                    · {booking.headcount} คน
                                  </span>
                                </p>
                              </div>

                              <span className="inline-flex shrink-0 items-center gap-1 font-secondary text-xs font-medium text-slate-500 transition-colors group-hover:text-brand-blue">
                                <span>
                                  {booking.status === "pending"
                                    ? "เช็กอิน"
                                    : "ดูข้อมูล"}
                                </span>
                                <ArrowUpRight
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </SlideOverSheet>
  );
}
