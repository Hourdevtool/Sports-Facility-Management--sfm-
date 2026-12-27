"use client";

import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Clock,
  FileText,
  Phone,
  RotateCcw,
  TimerOff,
  User,
  Users,
} from "lucide-react";

import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/Button";
import { SlideOverSheet } from "@/app/components/ui/SlideOverSheet";
import { StatusBadge } from "@/app/components/ui/StatusBadge";
import {
  BOOKING_SOURCE_LABELS,
  BOOKING_STATUS_META,
  formatUsageSummary,
  isBookingOverdue,
} from "@/lib/checkin/helpers";
import type { StaffAssignedFacility, StaffBookingItem } from "@/types/checkin";

export interface BookingDetailSheetProps {
  readonly booking: StaffBookingItem | null;
  readonly facility: StaffAssignedFacility;
  readonly referenceMinutes: number;
  readonly onClose: () => void;
  readonly onCheckIn: (booking: StaffBookingItem) => void;
  readonly onMarkForfeited: (booking: StaffBookingItem) => void;
  readonly onCancelBooking: (booking: StaffBookingItem) => void;
  readonly onReopenBooking: (booking: StaffBookingItem) => void;
}

export function BookingDetailSheet({
  booking,
  facility,
  referenceMinutes,
  onClose,
  onCheckIn,
  onMarkForfeited,
  onCancelBooking,
  onReopenBooking,
}: BookingDetailSheetProps) {
  // แผงเลื่อนด้านข้างแสดงรายละเอียดการจอง การยืนยันก่อนเปลี่ยนสถานะ และทางเลือกคืนสถานะกรณีผิดพลาด
  const statusMeta = booking ? BOOKING_STATUS_META[booking.status] : null;
  const overdue = booking
    ? isBookingOverdue(booking, facility.checkinGraceMinutes, referenceMinutes)
    : false;

  const footerActions =
    booking && statusMeta ? (
      booking.status === "pending" ? (
        <div className="space-y-2.5">
          <Button
            type="button"
            variant="brand"
            size="lg"
            onClick={() => onCheckIn(booking)}
            className="h-11 w-full font-semibold"
          >
            <CheckCircle2 className="size-4" aria-hidden="true" />
            <span>ยืนยันเช็กอิน</span>
          </Button>

          <p className="font-secondary text-xs text-slate-600">
            เลือก &ldquo;สละสิทธิ์/เกินเวลา&rdquo; เมื่อเลยเวลา 15 นาที หรือ
            &ldquo;ยกเลิกรายการ&rdquo; เมื่อผู้จองแจ้งยกเลิก (ระบบจะถามยืนยันก่อนบันทึก)
          </p>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => onMarkForfeited(booking)}
              className="min-h-11 border-gold-300 bg-gold-50 font-medium text-gold-900 hover:bg-gold-100 sm:min-h-10"
            >
              <TimerOff className="size-4" aria-hidden="true" />
              <span>สละสิทธิ์/เกินเวลา</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => onCancelBooking(booking)}
              className="min-h-11 border-red-200 text-destructive hover:bg-red-50 sm:min-h-10"
            >
              <Ban className="size-4" aria-hidden="true" />
              <span>ยกเลิกรายการ</span>
            </Button>
          </div>
        </div>
      ) : booking.status === "forfeited" || booking.status === "cancelled" ? (
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => onReopenBooking(booking)}
            className="h-11 w-full border-slate-300 text-slate-800 hover:bg-slate-50"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>คืนสถานะเป็นรอเช็กอิน</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="lg"
            onClick={onClose}
            className="h-11 w-full"
          >
            ปิดหน้าต่าง
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={onClose}
          className="h-11 w-full"
        >
          ปิดหน้าต่าง
        </Button>
      )
    ) : null;

  return (
    <SlideOverSheet
      open={Boolean(booking)}
      onClose={onClose}
      title={
        booking ? `รายละเอียดการจอง ${booking.bookingCode}` : "รายละเอียดการจอง"
      }
      description={`ข้อมูลการจองของ${facility.facilityName}`}
      defaultWidth={460}
      footer={footerActions}
    >
      {booking && statusMeta ? (
        <div className="space-y-5">
          {/* สรุปสถานะและแหล่งที่มา */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-4 py-3">
            <div className="space-y-0.5">
              <p className="font-secondary text-xs text-slate-600">
                รหัสการจอง
              </p>
              <p className="font-primary text-lg font-bold text-slate-950 tabular-nums">
                {booking.bookingCode}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">
                {BOOKING_SOURCE_LABELS[booking.sourceType]}
              </Badge>
              <StatusBadge
                variant={statusMeta.badgeVariant}
                label={statusMeta.label}
                surface="pill"
              />
            </div>
          </div>

          {overdue ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-gold-300 bg-gold-50 px-3.5 py-2.5 text-gold-900"
            >
              <AlertCircle
                className="mt-0.5 size-4 shrink-0 text-gold-700"
                aria-hidden="true"
              />
              <p className="font-secondary text-xs leading-relaxed">
                เลยกำหนดเช็กอิน {facility.checkinGraceMinutes} นาทีของรอบ{" "}
                <strong className="tabular-nums">{booking.slotLabel}</strong>{" "}
                แล้ว สามารถบันทึกเป็น <strong>สละสิทธิ์/เกินเวลา</strong> หรือยืนยันเช็กอินหากผู้จองมาถึงแล้ว
              </p>
            </div>
          ) : null}

          {/* ข้อมูลผู้จอง */}
          <section aria-labelledby="booking-detail-booker-heading" className="space-y-2">
            <h3
              id="booking-detail-booker-heading"
              className="font-primary text-xs font-semibold tracking-wide text-slate-600"
            >
              ข้อมูลผู้จอง
            </h3>
            <dl className="divide-y divide-slate-200/80 rounded-lg border border-slate-200 bg-white">
              <div className="flex items-start justify-between gap-4 px-4 py-3">
                <dt className="inline-flex items-center gap-2 font-secondary text-xs font-medium text-slate-600">
                  <User className="size-3.5 text-slate-500" aria-hidden="true" />
                  <span>ผู้จอง</span>
                </dt>
                <dd className="text-right font-secondary text-sm font-medium text-slate-900">
                  {booking.bookerName}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-4 px-4 py-3">
                <dt className="inline-flex items-center gap-2 font-secondary text-xs font-medium text-slate-600">
                  <Phone className="size-3.5 text-slate-500" aria-hidden="true" />
                  <span>เบอร์โทรศัพท์</span>
                </dt>
                <dd className="text-right font-secondary text-sm text-slate-900 tabular-nums">
                  {booking.bookerPhone}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-4 px-4 py-3">
                <dt className="inline-flex items-center gap-2 font-secondary text-xs font-medium text-slate-600">
                  <Users className="size-3.5 text-slate-500" aria-hidden="true" />
                  <span>ประเภท / จำนวนผู้เล่น</span>
                </dt>
                <dd className="text-right font-secondary text-sm font-medium text-slate-900 tabular-nums">
                  {formatUsageSummary(booking.usageType, booking.playerCount)}
                </dd>
              </div>
            </dl>
          </section>

          {/* ข้อมูลรอบเวลาและการเช็กอิน */}
          <section aria-labelledby="booking-detail-slot-heading" className="space-y-2">
            <h3
              id="booking-detail-slot-heading"
              className="font-primary text-xs font-semibold tracking-wide text-slate-600"
            >
              ข้อมูลรอบเวลาและการเช็กอิน
            </h3>
            <dl className="divide-y divide-slate-200/80 rounded-lg border border-slate-200 bg-white">
              <div className="flex items-start justify-between gap-4 px-4 py-3">
                <dt className="inline-flex items-center gap-2 font-secondary text-xs font-medium text-slate-600">
                  <Clock className="size-3.5 text-slate-500" aria-hidden="true" />
                  <span>รอบเวลาที่จอง</span>
                </dt>
                <dd className="text-right font-secondary text-sm font-medium text-slate-900 tabular-nums">
                  {booking.slotLabel}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-4 px-4 py-3">
                <dt className="font-secondary text-xs font-medium text-slate-600">
                  เวลาที่ทำรายการ
                </dt>
                <dd className="text-right font-secondary text-sm text-slate-700 tabular-nums">
                  {booking.bookedAt}
                </dd>
              </div>

              <div className="flex items-start justify-between gap-4 px-4 py-3">
                <dt className="font-secondary text-xs font-medium text-slate-600">
                  เวลาเช็กอินจริง
                </dt>
                <dd className="text-right font-secondary text-sm font-medium text-slate-900 tabular-nums">
                  {booking.checkedInAt ?? "ยังไม่เช็กอิน"}
                </dd>
              </div>
            </dl>
          </section>

          {/* หมายเหตุ */}
          <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3">
            <p className="inline-flex items-center gap-1.5 font-secondary text-xs font-medium text-slate-600">
              <FileText className="size-3.5 text-slate-500" aria-hidden="true" />
              <span>หมายเหตุ</span>
            </p>
            <p className="font-secondary text-sm leading-relaxed text-slate-800">
              {booking.note ?? "ไม่มีหมายเหตุเพิ่มเติม"}
            </p>
          </div>
        </div>
      ) : null}
    </SlideOverSheet>
  );
}
