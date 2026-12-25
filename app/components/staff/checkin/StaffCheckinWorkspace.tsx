"use client";

import * as React from "react";
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Search,
  TimerOff,
  UserPlus,
  X,
} from "lucide-react";

import { KpiMetricStrip } from "@/app/components/dashboard/kit/KpiMetricStrip";
import { BookingDetailSheet } from "@/app/components/staff/checkin/BookingDetailSheet";
import { StaffCheckinHeader } from "@/app/components/staff/checkin/StaffCheckinHeader";
import { StaffCheckinTable } from "@/app/components/staff/checkin/StaffCheckinTable";
import { StaffCheckinVerificationBanner } from "@/app/components/staff/checkin/StaffCheckinVerificationBanner";
import { WalkinRegistrationSheet } from "@/app/components/staff/checkin/WalkinRegistrationSheet";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/Button";
import {
  GuidedSearchInput,
  type GuidedSearchSuggestion,
} from "@/app/components/ui/GuidedSearchInput";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { StatusBadge } from "@/app/components/ui/StatusBadge";
import {
  BOOKING_STATUS_META,
  computeSlotOccupancy,
  computeStaffCheckinKpis,
  createOnsiteBookingItem,
  filterStaffBookings,
  formatCurrentThaiTimeInput,
  formatThaiDateLabel,
  formatUsageSummary,
  getCurrentActiveSlot,
  getReferenceMinutes,
  isBookingOverdue,
  sortBookingsForCounter,
  STATUS_FILTER_OPTIONS,
  verifyBookingCodeForFacility,
} from "@/lib/checkin/helpers";
import {
  INITIAL_STAFF_BOOKINGS,
  STAFF_DEMO_PROFILES,
} from "@/lib/checkin/mock-data";
import { runWithViewTransition } from "@/lib/checkin/transitions";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { KpiStripItem } from "@/types/ui/dashboard-kit";
import type {
  OnsiteRegistrationInput,
  StaffBookingFilterStatus,
  StaffBookingItem,
  StaffCheckinVerificationResult,
} from "@/types/checkin";

export interface StaffCheckinWorkspaceProps {
  readonly initialStaffUsername?: string;
}

function isStaffBookingFilterStatus(
  value: unknown
): value is StaffBookingFilterStatus {
  return (
    value === "all" ||
    value === "pending" ||
    value === "checked_in" ||
    value === "forfeited" ||
    value === "cancelled"
  );
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tagName = target.tagName.toLowerCase();
  return (
    tagName === "input" ||
    tagName === "textarea" ||
    tagName === "select" ||
    target.isContentEditable
  );
}

export function StaffCheckinWorkspace({
  initialStaffUsername,
}: StaffCheckinWorkspaceProps) {
  // พื้นที่ทำงานหลักหน้าสนาม: คีย์ลัดด่วน, โฟกัสรอบปัจจุบัน, การ์ดมือถือ, ยืนยัน+Undo, และ View Transitions
  const defaultStaffId = React.useMemo(() => {
    const matched = initialStaffUsername
      ? STAFF_DEMO_PROFILES.find(
          (profile) => profile.username === initialStaffUsername
        )
      : undefined;
    return matched?.staffId ?? STAFF_DEMO_PROFILES[0]?.staffId ?? "";
  }, [initialStaffUsername]);

  const [selectedStaffId, setSelectedStaffId] =
    React.useState<string>(defaultStaffId);
  const [allBookings, setAllBookings] = React.useState<
    readonly StaffBookingItem[]
  >(INITIAL_STAFF_BOOKINGS);
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [statusFilter, setStatusFilter] =
    React.useState<StaffBookingFilterStatus>("all");
  const [timeSlotFilter, setTimeSlotFilter] = React.useState<number | "all">(
    "all"
  );
  const [verificationState, setVerificationState] =
    React.useState<StaffCheckinVerificationResult | null>(null);
  const [onsiteSheetOpen, setOnsiteSheetOpen] = React.useState<boolean>(false);
  const [detailBookingId, setDetailBookingId] = React.useState<number | null>(
    null
  );

  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

  const currentProfile = React.useMemo(
    () =>
      STAFF_DEMO_PROFILES.find(
        (profile) => profile.staffId === selectedStaffId
      ) ?? STAFF_DEMO_PROFILES[0]!,
    [selectedStaffId]
  );

  const currentFacility = currentProfile.facility;
  const dateLabel = React.useMemo(() => formatThaiDateLabel(), []);
  const referenceMinutes = React.useMemo(() => getReferenceMinutes(), []);

  const activeSlot = React.useMemo(
    () => getCurrentActiveSlot(currentFacility.timeSlots, referenceMinutes),
    [currentFacility.timeSlots, referenceMinutes]
  );

  // คัดกรองเฉพาะข้อมูลของสนามที่เจ้าหน้าที่คนปัจจุบันดูแลอยู่เท่านั้น
  const facilityBookings = React.useMemo(
    () =>
      allBookings.filter(
        (item) => item.facilityId === currentFacility.facilityId
      ),
    [allBookings, currentFacility.facilityId]
  );

  const activeSlotOccupancy = React.useMemo(
    () =>
      activeSlot
        ? computeSlotOccupancy(
            facilityBookings,
            activeSlot.timeSlotId,
            currentFacility.maxPlayers
          )
        : null,
    [activeSlot, facilityBookings, currentFacility.maxPlayers]
  );

  const overduePendingCount = React.useMemo(
    () =>
      facilityBookings.filter((item) =>
        isBookingOverdue(
          item,
          currentFacility.checkinGraceMinutes,
          referenceMinutes
        )
      ).length,
    [facilityBookings, currentFacility.checkinGraceMinutes, referenceMinutes]
  );

  const kpiSummary = React.useMemo(
    () => computeStaffCheckinKpis(facilityBookings),
    [facilityBookings]
  );

  const kpiItems = React.useMemo<readonly KpiStripItem[]>(
    () => [
      {
        id: "checkin-kpi-total",
        label: "จองวันนี้ทั้งหมด",
        value: kpiSummary.totalBookings.toLocaleString("th-TH"),
        unit: "คิว",
        trend: "flat",
        deltaLabel: `รอเช็กอิน ${kpiSummary.pendingCount} คิว`,
        comparisonLabel:
          overduePendingCount > 0
            ? `เลยกำหนด ${overduePendingCount} คิว`
            : currentFacility.facilityName,
        tone: overduePendingCount > 0 ? "warning" : "brand",
        icon: <CalendarCheck2 className="size-4" aria-hidden="true" />,
        tooltipText:
          "จำนวนคิวทั้งหมดวันนี้ภายในสนามที่ท่านดูแล (ไม่รวมรายการที่ยกเลิก)",
      },
      {
        id: "checkin-kpi-checked",
        label: "เช็กอินแล้ว",
        value: kpiSummary.checkedInCount.toLocaleString("th-TH"),
        unit: "คิว",
        trend: "up",
        deltaLabel: `${kpiSummary.checkedInPercent}%`,
        comparisonLabel:
          kpiSummary.onsiteCount > 0
            ? `รวมลงทะเบียนหน้าสนาม ${kpiSummary.onsiteCount} คิว`
            : "ของยอดจองวันนี้",
        tone: "success",
        icon: <CheckCircle2 className="size-4" aria-hidden="true" />,
        tooltipText: "จำนวนผู้จองและผู้ลงทะเบียนหน้าสนามที่เข้าใช้งานแล้ววันนี้",
      },
      {
        id: "checkin-kpi-forfeited",
        label: "สละสิทธิ์/เกินเวลา",
        value: kpiSummary.forfeitedCount.toLocaleString("th-TH"),
        unit: "คิว",
        trend: kpiSummary.forfeitedCount > 0 ? "down" : "flat",
        deltaLabel: `เกิน ${currentFacility.checkinGraceMinutes} นาที`,
        comparisonLabel: "ไม่มาเช็กอินตามรอบเวลา",
        tone: kpiSummary.forfeitedCount > 0 ? "warning" : "neutral",
        icon: <TimerOff className="size-4" aria-hidden="true" />,
        tooltipText: `ผู้จองที่ไม่มาเช็กอินภายใน ${currentFacility.checkinGraceMinutes} นาทีหลังเริ่มรอบเวลา`,
      },
    ],
    [kpiSummary, overduePendingCount, currentFacility]
  );

  const filteredBookings = React.useMemo(() => {
    const filtered = filterStaffBookings(facilityBookings, {
      query: searchQuery,
      statusFilter,
      timeSlotFilter,
    });
    return sortBookingsForCounter(filtered, activeSlot?.timeSlotId ?? null);
  }, [
    facilityBookings,
    searchQuery,
    statusFilter,
    timeSlotFilter,
    activeSlot?.timeSlotId,
  ]);

  const searchHints = React.useMemo<readonly string[]>(
    () => facilityBookings.slice(0, 3).map((item) => item.bookingCode),
    [facilityBookings]
  );

  const searchSuggestions = React.useMemo<readonly GuidedSearchSuggestion[]>(
    () =>
      filteredBookings.map((item) => {
        const meta = BOOKING_STATUS_META[item.status];
        return {
          id: String(item.bookingId),
          title: `${item.bookingCode} · ${item.bookerName}`,
          subtitle: `${item.bookerPhone} · ${formatUsageSummary(
            item.usageType,
            item.playerCount
          )}`,
          meta: `รอบ ${item.slotLabel}`,
          badge: (
            <StatusBadge
              variant={meta.badgeVariant}
              label={meta.label}
              surface="pill"
            />
          ),
        };
      }),
    [filteredBookings]
  );

  const slotFilterItems = React.useMemo(
    () => [
      { value: "all", label: "ทุกรอบเวลา" },
      ...currentFacility.timeSlots.map((slot) => ({
        value: String(slot.timeSlotId),
        label: slot.label,
      })),
    ],
    [currentFacility.timeSlots]
  );

  const statusFilterItems = React.useMemo(
    () =>
      STATUS_FILTER_OPTIONS.map((option) => ({
        value: option.value,
        label: option.label,
      })),
    []
  );

  const detailBooking = React.useMemo(
    () =>
      detailBookingId === null
        ? null
        : facilityBookings.find((item) => item.bookingId === detailBookingId) ??
          null,
    [detailBookingId, facilityBookings]
  );

  // ผสานสถานะล่าสุดของรายการจองเข้ากับผลการตรวจรหัสโดยไม่ต้องใช้ useEffect
  const verificationResult = React.useMemo<StaffCheckinVerificationResult | null>(
    () => {
      if (!verificationState) return null;
      if (verificationState.kind !== "matched") return verificationState;
      const latest = facilityBookings.find(
        (item) => item.bookingId === verificationState.booking.bookingId
      );
      return latest
        ? {
            kind: "matched",
            query: verificationState.query,
            booking: latest,
          }
        : null;
    },
    [verificationState, facilityBookings]
  );

  // คีย์ลัดหน้าเคาน์เตอร์: "/" โฟกัสช่องตรวจรหัส, "N" เปิดลงทะเบียนหน้าสนาม
  React.useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (onsiteSheetOpen || detailBookingId !== null) return;
      if (isEditableTarget(event.target)) return;

      if (event.key === "/") {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key.toLowerCase() === "n") {
        event.preventDefault();
        setOnsiteSheetOpen(true);
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [onsiteSheetOpen, detailBookingId]);

  const confirmMaintenanceIfNeeded = React.useCallback(
    async (actionLabel: string): Promise<boolean> => {
      if (currentFacility.facilityStatus !== "maintenance") return true;
      return notify.confirm({
        title: `${currentFacility.facilityName} กำลังปิดปรับปรุง`,
        description: `ยืนยันต้องการดำเนินการ "${actionLabel}" ระหว่างที่สนามปิดปรับปรุงหรือไม่?`,
        confirmText: `ยืนยัน${actionLabel}`,
        cancelText: "ยกเลิก",
        tone: "warning",
      });
    },
    [currentFacility.facilityName, currentFacility.facilityStatus]
  );

  const restoreBookingSnapshot = React.useCallback(
    (snapshot: StaffBookingItem, message: string) => {
      runWithViewTransition(() => {
        setAllBookings((prev) =>
          prev.map((item) =>
            item.bookingId === snapshot.bookingId ? snapshot : item
          )
        );
      });
      notify.info(message);
    },
    []
  );

  const handleSelectStaffProfile = (nextStaffId: string) => {
    // สลับโปรไฟล์เจ้าหน้าที่จำลองพร้อมรีเซ็ตตัวกรองและผลการค้นหาให้ตรงกับสนามใหม่
    runWithViewTransition(() => {
      setSelectedStaffId(nextStaffId);
      setSearchQuery("");
      setStatusFilter("all");
      setTimeSlotFilter("all");
      setVerificationState(null);
      setDetailBookingId(null);
      setOnsiteSheetOpen(false);
    });
  };

  const handleVerifyQuery = (rawQuery: string) => {
    // ตรวจสอบรหัสการจองเมื่อกด Enter ในช่องค้นหา และแยกเคสข้ามสนามอย่างปลอดภัย
    const result = verifyBookingCodeForFacility(
      rawQuery,
      currentFacility.facilityId,
      allBookings,
      STAFF_DEMO_PROFILES
    );
    runWithViewTransition(() => {
      setVerificationState(result);
    });
  };

  const handleSelectSuggestion = (suggestion: GuidedSearchSuggestion) => {
    // เลือกรายการแนะนำจาก GuidedSearchInput แล้วแสดงผลตรวจรหัสพร้อมปุ่มเช็กอินทันที
    const chosen = facilityBookings.find(
      (item) => String(item.bookingId) === suggestion.id
    );
    if (!chosen) return;
    runWithViewTransition(() => {
      setSearchQuery(chosen.bookingCode);
      setVerificationState({
        kind: "matched",
        query: chosen.bookingCode,
        booking: chosen,
      });
    });
  };

  const handleCheckIn = async (booking: StaffBookingItem) => {
    // ยืนยันเช็กอินเข้าใช้สนามพร้อมปุ่ม Undo ย้อนกลับได้ทันที
    const allowed = await confirmMaintenanceIfNeeded("เช็กอิน");
    if (!allowed) return;

    const previousSnapshot = booking;
    const checkedInTime = `${formatCurrentThaiTimeInput()} น.`;
    runWithViewTransition(() => {
      setAllBookings((prev) =>
        prev.map((item) =>
          item.bookingId === booking.bookingId
            ? {
                ...item,
                status: "checked_in",
                checkedInAt: checkedInTime,
              }
            : item
        )
      );
    });

    notify.success(`เช็กอินรหัส ${booking.bookingCode} เรียบร้อยแล้ว`, {
      description: `${booking.bookerName} · รอบ ${booking.slotLabel}`,
      action: {
        label: "ย้อนกลับ",
        onClick: () =>
          restoreBookingSnapshot(
            previousSnapshot,
            `ย้อนสถานะรหัส ${booking.bookingCode} กลับเป็นรอเช็กอินแล้ว`
          ),
      },
    });
  };

  const handleMarkForfeited = async (booking: StaffBookingItem) => {
    // ถามยืนยันก่อนบันทึกเป็นสละสิทธิ์/เกินเวลา พร้อมปุ่มย้อนกลับใน toast
    const confirmed = await notify.confirm({
      title: `บันทึกรหัส ${booking.bookingCode} เป็นสละสิทธิ์/เกินเวลา?`,
      description: `${booking.bookerName} (รอบ ${booking.slotLabel}) — หากผู้จองมาถึงภายหลังยังสามารถกดคืนสถานะในหน้ารายละเอียดได้`,
      confirmText: "ยืนยันสละสิทธิ์/เกินเวลา",
      cancelText: "กลับไปตรวจสอบ",
      tone: "warning",
    });
    if (!confirmed) return;

    const previousSnapshot = booking;
    runWithViewTransition(() => {
      setAllBookings((prev) =>
        prev.map((item) =>
          item.bookingId === booking.bookingId
            ? {
                ...item,
                status: "forfeited",
                note:
                  item.note ??
                  `ไม่มาเช็กอินภายใน ${currentFacility.checkinGraceMinutes} นาทีหลังเริ่มรอบเวลา`,
              }
            : item
        )
      );
    });

    notify.warning(`บันทึกรหัส ${booking.bookingCode} เป็นสละสิทธิ์/เกินเวลาแล้ว`, {
      action: {
        label: "ย้อนกลับ",
        onClick: () =>
          restoreBookingSnapshot(
            previousSnapshot,
            `ย้อนสถานะรหัส ${booking.bookingCode} กลับเป็นรอเช็กอินแล้ว`
          ),
      },
    });
  };

  const handleCancelBooking = async (booking: StaffBookingItem) => {
    // ถามยืนยันก่อนยกเลิกรายการจอง พร้อมปุ่มย้อนกลับใน toast
    const confirmed = await notify.confirm({
      title: `ยกเลิกรายการ ${booking.bookingCode}?`,
      description: `${booking.bookerName} · รอบ ${booking.slotLabel} จะถูกเปลี่ยนสถานะเป็นยกเลิก`,
      confirmText: "ยืนยันยกเลิกรายการ",
      cancelText: "คงรายการไว้",
      tone: "destructive",
    });
    if (!confirmed) return;

    const previousSnapshot = booking;
    runWithViewTransition(() => {
      setAllBookings((prev) =>
        prev.map((item) =>
          item.bookingId === booking.bookingId
            ? {
                ...item,
                status: "cancelled",
              }
            : item
        )
      );
    });

    notify.info(`ยกเลิกรายการ ${booking.bookingCode} แล้ว`, {
      action: {
        label: "ย้อนกลับ",
        onClick: () =>
          restoreBookingSnapshot(
            previousSnapshot,
            `คืนสถานะรหัส ${booking.bookingCode} กลับเป็นรอเช็กอินแล้ว`
          ),
      },
    });
  };

  const handleReopenBooking = async (booking: StaffBookingItem) => {
    // คืนสถานะรายการที่สละสิทธิ์หรือยกเลิกกลับเป็นรอเช็กอินกรณีผู้จองมาถึงหรือกดพลาด
    const confirmed = await notify.confirm({
      title: `คืนสถานะรหัส ${booking.bookingCode} เป็นรอเช็กอิน?`,
      description: `รายการของ ${booking.bookerName} (รอบ ${booking.slotLabel}) จะกลับมาอยู่ในคิวรอเช็กอินอีกครั้ง`,
      confirmText: "คืนสถานะรอเช็กอิน",
      cancelText: "ยกเลิก",
      tone: "primary",
    });
    if (!confirmed) return;

    const previousSnapshot = booking;
    runWithViewTransition(() => {
      setAllBookings((prev) =>
        prev.map((item) =>
          item.bookingId === booking.bookingId
            ? {
                ...item,
                status: "pending",
              }
            : item
        )
      );
    });

    notify.success(`คืนสถานะรหัส ${booking.bookingCode} เป็นรอเช็กอินแล้ว`, {
      action: {
        label: "ย้อนกลับ",
        onClick: () =>
          restoreBookingSnapshot(
            previousSnapshot,
            `กลับสู่สถานะเดิมของรหัส ${booking.bookingCode} แล้ว`
          ),
      },
    });
  };

  const handleOpenOnsiteRegistration = async () => {
    const allowed = await confirmMaintenanceIfNeeded("ลงทะเบียนหน้าสนาม");
    if (!allowed) return;
    setOnsiteSheetOpen(true);
  };

  const handleSubmitOnsiteRegistration = (input: OnsiteRegistrationInput) => {
    // บันทึกผู้ลงทะเบียนหน้าสนามใหม่เข้าสู่รายการของสนามปัจจุบัน และปรับตัวกรองให้เห็นรายการใหม่ทันที
    const targetSlot = currentFacility.timeSlots.find(
      (slot) => slot.timeSlotId === input.timeSlotId
    );
    if (!targetSlot) return;

    const newItem = createOnsiteBookingItem({
      facilityId: currentFacility.facilityId,
      facilityCode: currentFacility.facilityCode,
      slot: targetSlot,
      input,
      existingBookings: allBookings,
    });

    runWithViewTransition(() => {
      setAllBookings((prev) => [newItem, ...prev]);
      setOnsiteSheetOpen(false);
      if (statusFilter === "pending" || statusFilter === "forfeited" || statusFilter === "cancelled") {
        setStatusFilter("all");
      }
      if (timeSlotFilter !== "all" && timeSlotFilter !== targetSlot.timeSlotId) {
        setTimeSlotFilter(targetSlot.timeSlotId);
      }
      setVerificationState({
        kind: "matched",
        query: newItem.bookingCode,
        booking: newItem,
      });
    });

    notify.success(`ลงทะเบียนหน้าสนามสำเร็จ (${newItem.bookingCode})`, {
      description: `${newItem.bookerName} · รอบ ${targetSlot.label}`,
      action: {
        label: "ย้อนกลับ",
        onClick: () => {
          setAllBookings((prev) =>
            prev.filter((item) => item.bookingId !== newItem.bookingId)
          );
          setVerificationState(null);
          notify.info(`ยกเลิกรายการลงทะเบียน ${newItem.bookingCode} แล้ว`);
        },
      },
    });
  };

  const handleResetFilters = () => {
    // ล้างคำค้นหาและตัวกรองทั้งหมดของสนามปัจจุบัน
    runWithViewTransition(() => {
      setSearchQuery("");
      setStatusFilter("all");
      setTimeSlotFilter("all");
      setVerificationState(null);
    });
  };

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    statusFilter !== "all" ||
    timeSlotFilter !== "all";

  const highlightedBookingId =
    verificationResult?.kind === "matched"
      ? verificationResult.booking.bookingId
      : null;

  const isViewingActiveSlotOnly =
    activeSlot !== null && timeSlotFilter === activeSlot.timeSlotId;

  return (
    <div className="flex min-h-full flex-col bg-white pb-20 md:pb-0">
      {/* Grounded Header & 3-KPI Band (รูปแบบเดียวกับหน้าจัดการสนาม) */}
      <div className="border-b border-slate-200/80 bg-slate-50/70">
        <StaffCheckinHeader
          currentProfile={currentProfile}
          allProfiles={STAFF_DEMO_PROFILES}
          dateLabel={dateLabel}
          onSelectStaffProfile={handleSelectStaffProfile}
          onOpenOnsiteRegistration={handleOpenOnsiteRegistration}
        />

        <div className="mx-auto w-full max-w-[1440px] px-4 pb-4 sm:px-8 sm:pb-5 lg:px-10">
          <KpiMetricStrip
            items={kpiItems}
            ariaLabel="ตัวชี้วัดการเช็กอินวันนี้เฉพาะสนามที่ดูแล"
            className="rounded-lg shadow-none"
          />
        </div>
      </div>

      {/* Main Content: Active Slot Bar + Unified Search/Filter Toolbar + Table */}
      <main
        id="dashboard-main"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-4 py-5 focus:outline-none sm:px-8 sm:py-6 lg:px-10"
      >
        {/* Active Slot Quick Focus Bar (1-click focus + Live Capacity) */}
        {activeSlot && activeSlotOccupancy ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={isViewingActiveSlotOnly}
                onClick={() =>
                  runWithViewTransition(() => {
                    setVerificationState(null);
                    setTimeSlotFilter(
                      isViewingActiveSlotOnly ? "all" : activeSlot.timeSlotId
                    );
                  })
                }
                className={cn(
                  "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border px-3 font-secondary text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40",
                  isViewingActiveSlotOnly
                    ? "border-brand-blue bg-brand-blue text-white"
                    : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50"
                )}
              >
                <Clock className="size-3.5" aria-hidden="true" />
                <span className="tabular-nums">
                  เฉพาะรอบปัจจุบัน ({activeSlot.label})
                </span>
              </button>

              <span className="font-secondary text-xs text-slate-700 tabular-nums">
                ความจุรอบนี้{" "}
                <strong className="font-semibold text-slate-950">
                  {activeSlotOccupancy.usedPlayers}/
                  {activeSlotOccupancy.maxPlayers}
                </strong>{" "}
                คน (ว่าง{" "}
                <strong className="font-semibold text-emerald-700">
                  {activeSlotOccupancy.remainingPlayers}
                </strong>{" "}
                คน)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="warning" className="gap-1.5 px-2.5 py-1">
                <Clock className="size-3.5" aria-hidden="true" />
                <span className="tabular-nums">
                  เช็กอินภายใน {currentFacility.checkinGraceMinutes} นาที
                </span>
              </Badge>
            </div>
          </div>
        ) : null}

        {/* Unified Toolbar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="w-full sm:max-w-md">
              <GuidedSearchInput
                inputRef={searchInputRef}
                value={searchQuery}
                onChange={(nextValue) => {
                  setSearchQuery(nextValue);
                  if (
                    verificationState &&
                    nextValue.trim().toUpperCase() !==
                      verificationState.query.toUpperCase()
                  ) {
                    setVerificationState(null);
                  }
                }}
                placeholder="ค้นหารหัสจอง ชื่อผู้จอง หรือเบอร์โทร (กด Enter ตรวจรหัส)"
                ariaLabel="ค้นหาและตรวจสอบรหัสการจอง"
                hints={searchHints}
                hintsTitle="ตัวอย่างรหัสจองในสนามนี้"
                suggestions={searchSuggestions}
                onSelectSuggestion={handleSelectSuggestion}
                onSubmitQuery={handleVerifyQuery}
              />
            </div>

            <Select
              value={statusFilter}
              items={statusFilterItems}
              onValueChange={(nextValue) => {
                if (isStaffBookingFilterStatus(nextValue)) {
                  runWithViewTransition(() => {
                    setStatusFilter(nextValue);
                    setVerificationState(null);
                  });
                }
              }}
            >
              <SelectTrigger
                aria-label="กรองตามสถานะการจอง"
                className="min-h-11 min-w-[148px] border-slate-200 bg-white text-slate-800 sm:min-h-9"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start">
                {STATUS_FILTER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={String(timeSlotFilter)}
              items={slotFilterItems}
              onValueChange={(nextValue) => {
                if (nextValue === "all") {
                  runWithViewTransition(() => {
                    setTimeSlotFilter("all");
                    setVerificationState(null);
                  });
                } else if (typeof nextValue === "string") {
                  const parsed = Number(nextValue);
                  if (!Number.isNaN(parsed)) {
                    runWithViewTransition(() => {
                      setTimeSlotFilter(parsed);
                      setVerificationState(null);
                    });
                  }
                }
              }}
            >
              <SelectTrigger
                aria-label="กรองตามรอบเวลา"
                className="min-h-11 min-w-[160px] border-slate-200 bg-white text-slate-800 sm:min-h-9"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start" className="min-w-[200px]">
                {slotFilterItems.map((slot) => (
                  <SelectItem key={slot.value} value={slot.value}>
                    {slot.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {hasActiveFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="min-h-11 rounded-lg px-3 text-xs text-slate-700 sm:min-h-9"
              >
                <span>รีเซ็ต</span>
                <X className="size-3.5" aria-hidden="true" />
              </Button>
            ) : null}
          </div>

          <span className="font-secondary text-xs text-slate-600 tabular-nums">
            แสดง {filteredBookings.length} จาก {facilityBookings.length} รายการ
          </span>
        </div>

        {/* Inline Verification Result (แสดงเมื่อกดเลือกจาก GuidedSearch หรือกด Enter) */}
        {verificationResult ? (
          <StaffCheckinVerificationBanner
            result={verificationResult}
            currentFacilityName={currentFacility.facilityName}
            onCheckIn={handleCheckIn}
            onOpenDetail={(booking) => setDetailBookingId(booking.bookingId)}
            onDismiss={() =>
              runWithViewTransition(() => setVerificationState(null))
            }
          />
        ) : null}

        {/* Responsive Booking List / Table */}
        <StaffCheckinTable
          bookings={filteredBookings}
          highlightedBookingId={highlightedBookingId}
          activeSlotId={activeSlot?.timeSlotId ?? null}
          graceMinutes={currentFacility.checkinGraceMinutes}
          referenceMinutes={referenceMinutes}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={handleResetFilters}
          onCheckIn={handleCheckIn}
          onOpenDetail={(booking) => setDetailBookingId(booking.bookingId)}
        />
      </main>

      {/* Sticky Mobile Bottom Thumb Bar (390px: เข้าถึงปุ่มค้นหารหัสและลงทะเบียนหน้าสนามด้วยมือเดียว) */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white px-4 py-2.5 md:hidden">
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => {
              searchInputRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "center",
              });
              searchInputRef.current?.focus();
            }}
            className="min-h-11 w-full text-slate-800"
          >
            <Search className="size-4" aria-hidden="true" />
            <span>ค้นหารหัส</span>
          </Button>
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={handleOpenOnsiteRegistration}
            className="min-h-11 w-full font-semibold"
          >
            <UserPlus className="size-4" aria-hidden="true" />
            <span>ลงทะเบียนหน้าสนาม</span>
          </Button>
        </div>
      </div>

      {/* แผงลงทะเบียนหน้าสนาม */}
      <WalkinRegistrationSheet
        open={onsiteSheetOpen}
        facility={currentFacility}
        facilityBookings={facilityBookings}
        activeSlotId={activeSlot?.timeSlotId ?? null}
        onClose={() => setOnsiteSheetOpen(false)}
        onSubmit={handleSubmitOnsiteRegistration}
      />

      {/* แผงรายละเอียดการจอง */}
      <BookingDetailSheet
        booking={detailBooking}
        facility={currentFacility}
        referenceMinutes={referenceMinutes}
        onClose={() => setDetailBookingId(null)}
        onCheckIn={handleCheckIn}
        onMarkForfeited={handleMarkForfeited}
        onCancelBooking={handleCancelBooking}
        onReopenBooking={handleReopenBooking}
      />
    </div>
  );
}
