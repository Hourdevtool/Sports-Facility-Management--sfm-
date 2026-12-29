"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Phone,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";

import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/Button";
import { StatusBadge } from "@/app/components/ui/StatusBadge";
import {
  BOOKING_SOURCE_LABELS,
  BOOKING_STATUS_META,
  formatUsageSummary,
} from "@/lib/checkin/helpers";
import type {
  StaffBookingItem,
  StaffCheckinVerificationResult,
} from "@/types/checkin";

export interface StaffCheckinVerificationBannerProps {
  readonly result: StaffCheckinVerificationResult;
  readonly currentFacilityName: string;
  readonly checkInButtonRef?: React.RefObject<HTMLButtonElement | null>;
  readonly onCheckIn: (booking: StaffBookingItem) => void;
  readonly onOpenDetail: (booking: StaffBookingItem) => void;
  readonly onDismiss: () => void;
}

export function StaffCheckinVerificationBanner({
  result,
  currentFacilityName,
  checkInButtonRef,
  onCheckIn,
  onOpenDetail,
  onDismiss,
}: StaffCheckinVerificationBannerProps) {
  // แสดงผลการตรวจสอบรหัสการจองแบบกระชับ พร้อมปุ่มเช็กอินทันทีหรือแจ้งเตือนเมื่อรหัสอยู่คนละสนาม
  if (result.kind === "other_facility") {
    return (
      <div
        role="alert"
        className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50/80 px-4 py-3 text-red-950 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-2.5">
          <ShieldAlert
            className="mt-0.5 size-4 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <p className="font-primary text-sm font-semibold text-red-950">
              รหัส{" "}
              <span className="tabular-nums">{result.query.toUpperCase()}</span>{" "}
              เป็นของ{result.otherFacilityName}
            </p>
            <p className="font-secondary text-xs text-red-900">
              ท่านดูแลเฉพาะ{currentFacilityName}{" "}
              จึงไม่สามารถตรวจสอบหรือเช็กอินรายการของสนามอื่นได้
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onDismiss}
          aria-label="ปิดการแจ้งเตือนผลการค้นหา"
          className="min-h-11 min-w-11 self-end text-red-900 hover:bg-red-100 sm:min-h-8 sm:min-w-8 sm:self-center"
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
    );
  }

  if (result.kind === "not_found") {
    return (
      <div
        role="status"
        className="flex flex-col gap-3 rounded-lg border border-gold-300 bg-gold-50 px-4 py-3 text-gold-900 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-2.5">
          <AlertCircle
            className="mt-0.5 size-4 shrink-0 text-gold-700"
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <p className="font-primary text-sm font-semibold text-gold-900">
              ไม่พบ &ldquo;{result.query}&rdquo; ใน{currentFacilityName}
            </p>
            <p className="font-secondary text-xs text-gold-800">
              ตรวจสอบรหัสการจอง ชื่อผู้จอง หรือเบอร์โทรอีกครั้ง
              หรือกดลงทะเบียนหน้าสนามหากยังไม่มีคิว
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onDismiss}
          aria-label="ปิดการแจ้งเตือนไม่พบข้อมูล"
          className="min-h-11 min-w-11 self-end text-gold-900 hover:bg-gold-100 sm:min-h-8 sm:min-w-8 sm:self-center"
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
    );
  }

  const { booking } = result;
  const statusMeta = BOOKING_STATUS_META[booking.status];

  return (
    <section
      role="status"
      aria-live="polite"
      aria-label="ผลการตรวจสอบรหัสการจอง"
      className="flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50/55 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-primary text-base font-bold tracking-tight text-slate-950 tabular-nums">
            {booking.bookingCode}
          </span>
          <StatusBadge
            variant={statusMeta.badgeVariant}
            label={statusMeta.label}
            surface="pill"
          />
          <Badge variant="outline">
            {BOOKING_SOURCE_LABELS[booking.sourceType]}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-secondary text-xs text-slate-700">
          <span className="font-medium text-slate-900">
            {booking.bookerName}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Phone className="size-3.5 text-slate-500" aria-hidden="true" />
            {booking.bookerPhone}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Users className="size-3.5 text-slate-500" aria-hidden="true" />
            {formatUsageSummary(booking.usageType, booking.playerCount)}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="size-3.5 text-slate-500" aria-hidden="true" />
            รอบ {booking.slotLabel}
            {booking.checkedInAt
              ? ` · เช็กอินเข้าสนามแล้ว (${booking.checkedInAt})`
              : ""}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        {booking.status === "pending" ? (
          <Button
            ref={checkInButtonRef}
            type="button"
            variant="brand"
            size="default"
            onClick={() => onCheckIn(booking)}
            className="min-h-11 font-semibold sm:min-h-9"
          >
            <CheckCircle2 className="size-4" aria-hidden="true" />
            <span>เช็กอินทันที</span>
          </Button>
        ) : null}

        <Button
          type="button"
          variant="outline"
          size="default"
          onClick={() => onOpenDetail(booking)}
          className="min-h-11 bg-white sm:min-h-9"
        >
          <span>รายละเอียด</span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={onDismiss}
          aria-label="ปิดผลการตรวจสอบรหัสการจอง"
          className="min-h-11 min-w-11 text-slate-600 hover:bg-white/80 sm:min-h-8 sm:min-w-8"
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </section>
  );
}
