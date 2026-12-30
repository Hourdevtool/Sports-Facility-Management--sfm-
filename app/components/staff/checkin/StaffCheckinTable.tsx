"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Phone,
  RotateCcw,
  Users,
} from "lucide-react";

import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/Button";
import {
  QueueLedgerList,
  QueueLedgerPagination,
  QueueLedgerRow,
} from "@/app/components/ui/QueueLedger";
import { StatusBadge } from "@/app/components/ui/StatusBadge";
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
  readonly isLoading?: boolean;
  readonly fullBleed?: boolean;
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
  isLoading = false,
  fullBleed = false,
  onResetFilters,
  onCheckIn,
  onOpenDetail,
}: StaffCheckinTableProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const totalPages = Math.max(1, Math.ceil(bookings.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedBookings = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return bookings.slice(start, start + pageSize);
  }, [bookings, pageSize, safePage]);

  if (!isLoading && bookings.length === 0) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-3 bg-white px-6 py-16 text-center",
          !fullBleed && "rounded-lg border border-slate-200/80",
        )}
      >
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
    <div
      className={cn(
        "flex flex-1 flex-col bg-white",
        !fullBleed && "overflow-hidden rounded-lg border border-slate-200/85",
      )}
    >
      <QueueLedgerList
        isLoading={isLoading}
        aria-label="รายการจองและเช็กอินสนามวันนี้"
        className="flex-1"
      >
        {paginatedBookings.map((item) => {
          const statusMeta = BOOKING_STATUS_META[item.status];
          const isHighlighted = item.bookingId === highlightedBookingId;
          const isCurrentSlot =
            activeSlotId !== null && item.timeSlotId === activeSlotId;
          const overdue = isBookingOverdue(item, graceMinutes, referenceMinutes);

          return (
            <QueueLedgerRow
              key={item.bookingId}
              selected={isHighlighted}
              onClick={() => onOpenDetail(item)}
              className={fullBleed ? undefined : "sm:px-5"}
            >
              {/* Left: Booking Code + Booker + Slot/Phone/People Metadata */}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-primary text-sm font-bold text-slate-950 tabular-nums">
                    {item.bookingCode}
                  </span>
                  <span className="font-primary text-sm font-semibold text-slate-900">
                    {item.bookerName}
                  </span>
                  <Badge
                    variant={item.usageType === "group" ? "primary" : "default"}
                    className="gap-1 px-2 py-0.5 text-xs"
                  >
                    <Users className="size-3" aria-hidden="true" />
                    <span>
                      {formatUsageSummary(item.usageType, item.playerCount)}
                    </span>
                  </Badge>
                  {isCurrentSlot ? (
                    <Badge variant="primary" className="px-2 py-0.5 text-xs">
                      รอบปัจจุบัน
                    </Badge>
                  ) : null}
                  {overdue ? (
                    <Badge
                      variant="warning"
                      className="gap-1 px-2 py-0.5 text-xs"
                    >
                      <AlertCircle className="size-3" aria-hidden="true" />
                      <span>เลยเวลา</span>
                    </Badge>
                  ) : null}
                </div>

                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-secondary text-xs text-slate-600">
                  <span className="tabular-nums">รอบ {item.slotLabel}</span>
                  {item.bookerPhone ? (
                    <>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Phone className="size-3 text-slate-400" aria-hidden="true" />
                        {item.bookerPhone}
                      </span>
                    </>
                  ) : null}
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span>{BOOKING_SOURCE_LABELS[item.sourceType]}</span>
                  {item.checkedInAt ? (
                    <>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="tabular-nums">
                        เช็กอิน {item.checkedInAt} น.
                      </span>
                    </>
                  ) : null}
                </p>
              </div>

              {/* Right: Status + Check-In / View Actions */}
              <div
                className="flex shrink-0 items-center justify-between gap-2.5 sm:justify-end"
                onClick={(event) => event.stopPropagation()}
              >
                <StatusBadge
                  variant={statusMeta.badgeVariant}
                  label={statusMeta.label}
                  surface="pill"
                />

                {item.status === "pending" ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="auto"
                    onClick={() => onCheckIn(item)}
                    className={cn(
                      "h-10 gap-1.5 rounded-[6px] bg-brand-yellow px-3 font-primary text-xs font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 sm:h-9",
                    )}
                  >
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span>เช็กอิน</span>
                  </Button>
                ) : null}

                <Button
                  type="button"
                  variant="outline"
                  size="auto"
                  onClick={() => onOpenDetail(item)}
                  aria-label={`ดูรายละเอียดการจอง ${item.bookingCode}`}
                  className="h-10 gap-1 rounded-[6px] border-slate-200 bg-white px-2.5 font-primary text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:h-9"
                >
                  <Eye className="size-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">รายละเอียด</span>
                </Button>
              </div>
            </QueueLedgerRow>
          );
        })}
      </QueueLedgerList>

      {bookings.length > 0 ? (
        <QueueLedgerPagination
          currentPage={safePage}
          totalItems={bookings.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setCurrentPage(1);
          }}
          isLoading={isLoading}
          itemUnit="คิว"
          className={fullBleed ? undefined : "sm:px-5"}
        />
      ) : null}
    </div>
  );
}
