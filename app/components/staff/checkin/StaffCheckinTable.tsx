"use client";

import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Phone,
  RotateCcw,
  User,
  Users,
} from "lucide-react";

import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/Button";
import { StatusBadge } from "@/app/components/ui/StatusBadge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";
import {
  BOOKING_SOURCE_LABELS,
  BOOKING_STATUS_META,
  formatUsageSummary,
  isBookingOverdue,
} from "@/lib/checkin/helpers";
import { cn } from "@/lib/utils";
import type { StaffBookingItem } from "@/types/checkin";

export interface StaffCheckinTableProps {
  readonly bookings: readonly StaffBookingItem[];
  readonly highlightedBookingId: number | null;
  readonly activeSlotId: number | null;
  readonly graceMinutes: number;
  readonly referenceMinutes: number;
  readonly hasActiveFilters: boolean;
  readonly onResetFilters: () => void;
  readonly onCheckIn: (booking: StaffBookingItem) => void;
  readonly onOpenDetail: (booking: StaffBookingItem) => void;
}

export function StaffCheckinTable({
  bookings,
  highlightedBookingId,
  activeSlotId,
  graceMinutes,
  referenceMinutes,
  hasActiveFilters,
  onResetFilters,
  onCheckIn,
  onOpenDetail,
}: StaffCheckinTableProps) {
  // แสดงรายการจองวันนี้แบบ Responsive (การ์ดกดง่ายบนมือถือ + ตารางคมชัดบนเดสก์ท็อป)
  if (bookings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-slate-200/80 bg-white px-6 py-12 text-center">
        <p className="font-primary text-base font-semibold text-slate-900">
          ไม่พบรายการจองที่ตรงกับเงื่อนไข
        </p>
        <p className="max-w-md font-secondary text-sm text-slate-600">
          {hasActiveFilters
            ? "ลองเปลี่ยนคำค้นหา สถานะ หรือรอบเวลาใหม่อีกครั้ง"
            : "ยังไม่มีรายการจองสำหรับสนามนี้ในวันนี้"}
        </p>
        {hasActiveFilters ? (
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={onResetFilters}
            className="mt-1 min-h-11 sm:min-h-9"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>ล้างตัวกรองทั้งหมด</span>
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <>
      {/* Mobile Card List (390px – 767px: ไร้การเลื่อนแนวนอน ปุ่มเช็กอินขนาด 44px กดด้วยนิ้วโป้งได้ทันที) */}
      <ul
        aria-label="รายการจองวันนี้บนมือถือ"
        className="space-y-3 md:hidden"
      >
        {bookings.map((item) => {
          const statusMeta = BOOKING_STATUS_META[item.status];
          const isHighlighted = item.bookingId === highlightedBookingId;
          const isCurrentSlot =
            activeSlotId !== null && item.timeSlotId === activeSlotId;
          const overdue = isBookingOverdue(
            item,
            graceMinutes,
            referenceMinutes
          );

          return (
            <li
              key={item.bookingId}
              className={cn(
                "rounded-lg border bg-white p-4 transition-colors",
                isHighlighted
                  ? "border-brand-blue bg-blue-50/45"
                  : "border-slate-200/90"
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenDetail(item)}
                      className="cursor-pointer rounded font-primary text-base font-bold text-slate-950 tabular-nums underline-offset-4 hover:text-brand-blue hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
                    >
                      {item.bookingCode}
                    </button>
                    {item.sourceType === "onsite" ? (
                      <Badge variant="primary">
                        {BOOKING_SOURCE_LABELS.onsite}
                      </Badge>
                    ) : null}
                    {isCurrentSlot ? (
                      <Badge variant="outline">รอบปัจจุบัน</Badge>
                    ) : null}
                  </div>

                  <p className="font-secondary text-sm font-medium text-slate-900">
                    {item.bookerName}
                  </p>
                </div>

                <StatusBadge
                  variant={statusMeta.badgeVariant}
                  label={statusMeta.label}
                  surface="pill"
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-secondary text-xs text-slate-600 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Phone className="size-3.5 text-slate-500" aria-hidden="true" />
                  {item.bookerPhone}
                </span>
                <span className="inline-flex items-center gap-1">
                  {item.usageType === "group" ? (
                    <Users className="size-3.5 text-slate-500" aria-hidden="true" />
                  ) : (
                    <User className="size-3.5 text-slate-500" aria-hidden="true" />
                  )}
                  {formatUsageSummary(item.usageType, item.playerCount)}
                </span>
                <span className="font-medium text-slate-900">
                  รอบ {item.slotLabel}
                </span>
              </div>

              {item.checkedInAt ? (
                <p className="mt-1.5 font-secondary text-xs text-emerald-700 tabular-nums">
                  เช็กอินจริงเมื่อ {item.checkedInAt}
                </p>
              ) : overdue ? (
                <p className="mt-1.5 inline-flex items-center gap-1 font-secondary text-xs font-medium text-gold-900">
                  <AlertCircle className="size-3.5 text-gold-700" aria-hidden="true" />
                  <span>เลยกำหนดเช็กอิน {graceMinutes} นาที</span>
                </p>
              ) : null}

              <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {item.status === "pending" ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="lg"
                    onClick={() => onCheckIn(item)}
                    className="min-h-11 w-full bg-brand-blue font-semibold text-white hover:bg-button-primary hover:text-white"
                  >
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    <span>เช็กอิน</span>
                  </Button>
                ) : null}

                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => onOpenDetail(item)}
                  className={cn(
                    "min-h-11 w-full text-slate-800",
                    item.status !== "pending" && "sm:col-span-2"
                  )}
                >
                  <Eye className="size-4" aria-hidden="true" />
                  <span>รายละเอียด</span>
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Desktop Table (md+: คมชัด สแกนไว รองรับคีย์บอร์ดเต็มรูปแบบ) */}
      <div className="hidden overflow-hidden rounded-lg border border-slate-200/80 bg-white md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-5 text-slate-600">รหัสการจอง</TableHead>
              <TableHead className="text-slate-600">ผู้จอง / เบอร์โทร</TableHead>
              <TableHead className="text-slate-600">ประเภท</TableHead>
              <TableHead className="text-slate-600">รอบเวลา</TableHead>
              <TableHead className="text-slate-600">สถานะ</TableHead>
              <TableHead className="pr-5 text-right text-slate-600">ดำเนินการ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bookings.map((item) => {
              const statusMeta = BOOKING_STATUS_META[item.status];
              const isHighlighted = item.bookingId === highlightedBookingId;
              const isCurrentSlot =
                activeSlotId !== null && item.timeSlotId === activeSlotId;
              const overdue = isBookingOverdue(
                item,
                graceMinutes,
                referenceMinutes
              );

              return (
                <TableRow
                  key={item.bookingId}
                  data-state={isHighlighted ? "selected" : undefined}
                  className={cn(
                    isHighlighted && "bg-blue-50/60 hover:bg-blue-50/80"
                  )}
                >
                  <TableCell className="pl-5">
                    <div className="flex flex-col items-start gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(item)}
                        aria-label={`เปิดรายละเอียดการจอง ${item.bookingCode}`}
                        className="cursor-pointer rounded font-primary text-sm font-semibold text-slate-950 tabular-nums underline-offset-4 hover:text-brand-blue hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
                      >
                        {item.bookingCode}
                      </button>
                      <div className="flex flex-wrap items-center gap-1">
                        {item.sourceType === "onsite" ? (
                          <Badge variant="primary">
                            {BOOKING_SOURCE_LABELS.onsite}
                          </Badge>
                        ) : null}
                        {isCurrentSlot ? (
                          <Badge variant="outline">รอบปัจจุบัน</Badge>
                        ) : null}
                      </div>
                    </div>
                  </TableCell>

                  <TableCell>
                    <div className="space-y-0.5">
                      <p className="font-secondary text-sm font-medium text-slate-900">
                        {item.bookerName}
                      </p>
                      <p className="inline-flex items-center gap-1 font-secondary text-xs text-slate-600 tabular-nums">
                        <Phone
                          className="size-3 text-slate-500"
                          aria-hidden="true"
                        />
                        <span>{item.bookerPhone}</span>
                      </p>
                    </div>
                  </TableCell>

                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 font-secondary text-xs font-medium text-slate-700 tabular-nums">
                      {item.usageType === "group" ? (
                        <Users
                          className="size-3.5 text-slate-500"
                          aria-hidden="true"
                        />
                      ) : (
                        <User
                          className="size-3.5 text-slate-500"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {formatUsageSummary(item.usageType, item.playerCount)}
                      </span>
                    </span>
                  </TableCell>

                  <TableCell>
                    <div className="space-y-0.5 tabular-nums">
                      <p className="font-secondary text-sm font-medium text-slate-900">
                        {item.slotLabel}
                      </p>
                      {item.checkedInAt ? (
                        <p className="font-secondary text-xs text-emerald-700">
                          เช็กอินจริง {item.checkedInAt}
                        </p>
                      ) : overdue ? (
                        <p className="inline-flex items-center gap-1 font-secondary text-xs font-medium text-gold-900">
                          <AlertCircle
                            className="size-3 text-gold-700"
                            aria-hidden="true"
                          />
                          <span>เลยกำหนด {graceMinutes} นาที</span>
                        </p>
                      ) : null}
                    </div>
                  </TableCell>

                  <TableCell>
                    <StatusBadge
                      variant={statusMeta.badgeVariant}
                      label={statusMeta.label}
                      surface="pill"
                    />
                  </TableCell>

                  <TableCell className="pr-5 text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-2">
                      {item.status === "pending" ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => onCheckIn(item)}
                          className="min-h-9 bg-brand-blue px-3 font-semibold text-white hover:bg-button-primary hover:text-white"
                        >
                          <CheckCircle2
                            className="size-3.5"
                            aria-hidden="true"
                          />
                          <span>เช็กอิน</span>
                        </Button>
                      ) : null}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onOpenDetail(item)}
                        aria-label={`ดูรายละเอียดรหัส ${item.bookingCode}`}
                        className="min-h-9 px-2.5 text-slate-700"
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        <span>รายละเอียด</span>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
