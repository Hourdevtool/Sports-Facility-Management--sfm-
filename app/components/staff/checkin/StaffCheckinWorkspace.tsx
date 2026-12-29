"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Hourglass,
  RefreshCw,
  Search,
  UserPlus,
  X,
} from "lucide-react";

import { KpiMetricStrip } from "@/app/components/dashboard/kit/KpiMetricStrip";
import { BookingDetailSheet } from "@/app/components/staff/checkin/BookingDetailSheet";
import { StaffCheckinHeader } from "@/app/components/staff/checkin/StaffCheckinHeader";
import { StaffCheckinSkeleton } from "@/app/components/staff/checkin/StaffCheckinSkeleton";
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
import { requestJson } from "@/lib/api-client";
import {
  BOOKING_STATUS_META,
  computeSlotOccupancy,
  computeStaffCheckinKpis,
  filterStaffBookings,
  formatBangkokDateLabel,
  formatCurrentThaiTimeInput,
  formatUsageSummary,
  getBangkokMinutes,
  getCurrentActiveSlot,
  isBookingOverdue,
  sortBookingsForCounter,
  STATUS_FILTER_OPTIONS,
  verifyBookingCodeForFacility,
} from "@/lib/checkin/helpers";
import { runWithViewTransition } from "@/lib/checkin/transitions";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type {
  OnsiteRegistrationInput,
  StaffBookingFilterStatus,
  StaffBookingItem,
  StaffBookingStatus,
  StaffCheckinDashboardDTO,
  StaffCheckinVerificationResult,
  UpdateBookingStatusResultDTO,
} from "@/types/checkin";
import type { KpiStripItem } from "@/types/ui/dashboard-kit";

export interface StaffCheckinWorkspaceProps {
  readonly initialDateLabel?: string;
  readonly initialReferenceMinutes?: number;
  readonly initialSearchCode?: string;
}

type WorkspaceLoadState = "loading" | "ready" | "redirecting" | "error";

function isStaffBookingFilterStatus(
  value: unknown
): value is StaffBookingFilterStatus {
  return (
    value === "all" ||
    value === "pending" ||
    value === "checked_in" ||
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
  initialDateLabel,
  initialReferenceMinutes,
  initialSearchCode,
}: StaffCheckinWorkspaceProps) {
  // พื้นที่ทำงานหลักหน้าสนาม: โหลดข้อมูลจริงจาก API และเปลี่ยนเส้นทางทันทีหากยังไม่มีสนามที่รับผิดชอบ
  const router = useRouter();

  const [loadState, setLoadState] =
    React.useState<WorkspaceLoadState>("loading");
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [dashboard, setDashboard] =
    React.useState<StaffCheckinDashboardDTO | null>(null);

  const [searchQuery, setSearchQuery] = React.useState<string>(
    () => initialSearchCode ?? ""
  );
  const appliedInitialCodeRef = React.useRef<string | null>(null);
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
  const [dateLabel, setDateLabel] = React.useState<string>(
    () => initialDateLabel ?? formatBangkokDateLabel()
  );
  const [referenceMinutes, setReferenceMinutes] = React.useState<number>(
    () => initialReferenceMinutes ?? getBangkokMinutes()
  );

  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const checkInButtonRef = React.useRef<HTMLButtonElement | null>(null);

  const applyDashboardResponse = React.useCallback(
    (
      res: Awaited<ReturnType<typeof requestJson<StaffCheckinDashboardDTO>>>
    ) => {
      if (!res.ok) {
        if (res.status === 404) {
          setLoadState("redirecting");
          router.replace("/staff/unassigned");
          return;
        }
        if (res.status === 401) {
          setLoadState("redirecting");
          router.replace("/login");
          return;
        }
        setLoadError(res.message);
        setLoadState("error");
        return;
      }

      setDashboard(res.data);
      setLoadState("ready");
    },
    [router]
  );

  const handleRetryLoad = React.useCallback(async () => {
    setLoadState("loading");
    setLoadError(null);
    const res = await requestJson<StaffCheckinDashboardDTO>(
      "/api/staff/checkin",
      "GET"
    );
    applyDashboardResponse(res);
  }, [applyDashboardResponse]);

  React.useEffect(() => {
    let cancelled = false;
    void requestJson<StaffCheckinDashboardDTO>(
      "/api/staff/checkin",
      "GET"
    ).then((res) => {
      if (!cancelled) {
        applyDashboardResponse(res);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [applyDashboardResponse]);

  // อัปเดตเวลาอ้างอิงและวันที่เขตเวลาบางกอกทุก 60 วินาที
  React.useEffect(() => {
    const timerId = window.setInterval(() => {
      setReferenceMinutes(getBangkokMinutes());
      setDateLabel(formatBangkokDateLabel());
    }, 60_000);
    return () => window.clearInterval(timerId);
  }, []);

  const currentFacility = dashboard?.facility ?? null;
  const facilityBookings = React.useMemo<readonly StaffBookingItem[]>(
    () => dashboard?.bookings ?? [],
    [dashboard]
  );

  // เมื่อเปิดหน้าเช็กอินพร้อมพารามิเตอร์ ?code=... ให้ใส่รหัสจองและตรวจสอบให้อัตโนมัติ
  React.useEffect(() => {
    const code = initialSearchCode?.trim();
    if (!code || loadState !== "ready" || !currentFacility) return;
    if (appliedInitialCodeRef.current === code) return;

    appliedInitialCodeRef.current = code;
    setSearchQuery(code);
    const result = verifyBookingCodeForFacility(
      code,
      currentFacility.facilityId,
      facilityBookings
    );
    setVerificationState(result);
  }, [initialSearchCode, loadState, currentFacility, facilityBookings]);

  const activeSlot = React.useMemo(
    () =>
      currentFacility
        ? getCurrentActiveSlot(currentFacility.timeSlots, referenceMinutes)
        : null,
    [currentFacility, referenceMinutes]
  );

  const activeSlotOccupancy = React.useMemo(
    () =>
      activeSlot && currentFacility
        ? computeSlotOccupancy(
            facilityBookings,
            activeSlot.timeSlotId,
            currentFacility.maxPlayers
          )
        : null,
    [activeSlot, currentFacility, facilityBookings]
  );

  const overduePendingCount = React.useMemo(
    () =>
      currentFacility
        ? facilityBookings.filter((item) =>
            isBookingOverdue(
              item,
              currentFacility.checkinGraceMinutes,
              referenceMinutes
            )
          ).length
        : 0,
    [facilityBookings, currentFacility, referenceMinutes]
  );

  const kpiSummary = React.useMemo(
    () => computeStaffCheckinKpis(facilityBookings),
    [facilityBookings]
  );

  const kpiItems = React.useMemo<readonly KpiStripItem[]>(() => {
    if (!currentFacility) return [];
    return [
      {
        id: "checkin-kpi-total",
        label: "จองวันนี้ทั้งหมด",
        value: kpiSummary.totalBookings.toLocaleString("th-TH"),
        unit: "คิว",
        trend: "flat",
        deltaLabel: `ยกเลิก ${kpiSummary.cancelledCount} คิว`,
        comparisonLabel: currentFacility.facilityName,
        tone: "brand",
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
        id: "checkin-kpi-pending",
        label: "รอเช็กอิน",
        value: kpiSummary.pendingCount.toLocaleString("th-TH"),
        unit: "คิว",
        trend: overduePendingCount > 0 ? "down" : "flat",
        deltaLabel:
          overduePendingCount > 0
            ? `เลยกำหนด ${overduePendingCount} คิว`
            : `ภายใน ${currentFacility.checkinGraceMinutes} นาที`,
        comparisonLabel:
          overduePendingCount > 0
            ? "เกินเวลาเช็กอินที่กำหนด"
            : "รายการที่รอเข้าสนาม",
        tone: overduePendingCount > 0 ? "warning" : "neutral",
        icon: <Hourglass className="size-4" aria-hidden="true" />,
        tooltipText: `จำนวนผู้จองที่ยังไม่ได้ยืนยันเช็กอิน (เกณฑ์เช็กอินภายใน ${currentFacility.checkinGraceMinutes} นาทีหลังเริ่มรอบเวลา)`,
      },
    ];
  }, [kpiSummary, overduePendingCount, currentFacility]);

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

  const searchHints = React.useMemo<readonly string[]>(() => {
    const pendingBookings = facilityBookings.filter(
      (item) => item.status === "pending"
    );
    const source =
      pendingBookings.length > 0 ? pendingBookings : facilityBookings;
    return source.slice(0, 3).map((item) => item.bookingCode);
  }, [facilityBookings]);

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
      ...(currentFacility?.timeSlots.map((slot) => ({
        value: String(slot.timeSlotId),
        label: slot.label,
      })) ?? []),
    ],
    [currentFacility]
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

  const verificationResult =
    React.useMemo<StaffCheckinVerificationResult | null>(() => {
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
    }, [verificationState, facilityBookings]);

  // คีย์ลัดหน้าเคาน์เตอร์: "/" โฟกัสช่องตรวจรหัส, "N" เปิดลงทะเบียนหน้าสนาม
  React.useEffect(() => {
    if (loadState !== "ready") return;

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (onsiteSheetOpen || detailBookingId !== null) return;
      if (
        document.querySelector(
          '[role="listbox"], [role="menu"], [role="dialog"], [data-slot="select-content"], [data-slot="dropdown-menu-content"]'
        )
      ) {
        return;
      }
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('[aria-expanded="true"]')
      ) {
        return;
      }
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
  }, [loadState, onsiteSheetOpen, detailBookingId]);

  const confirmMaintenanceIfNeeded = React.useCallback(
    async (actionLabel: string): Promise<boolean> => {
      if (!currentFacility || currentFacility.facilityStatus !== "maintenance") {
        return true;
      }
      return notify.confirm({
        title: `${currentFacility.facilityName} กำลังปิดปรับปรุง`,
        description: `ยืนยันต้องการดำเนินการ "${actionLabel}" ระหว่างที่สนามปิดปรับปรุงหรือไม่?`,
        confirmText: `ยืนยัน${actionLabel}`,
        cancelText: "ยกเลิก",
        tone: "warning",
      });
    },
    [currentFacility]
  );

  const patchBookingStatus = React.useCallback(
    async (
      booking: StaffBookingItem,
      nextStatus: StaffBookingStatus
    ): Promise<boolean> => {
      const res = await requestJson<UpdateBookingStatusResultDTO>(
        `/api/staff/checkin/${booking.bookingId}`,
        "PATCH",
        { status: nextStatus }
      );

      if (!res.ok) {
        notify.error(res.message);
        return false;
      }

      const nextCheckedInAt =
        nextStatus === "checked_in"
          ? `${formatCurrentThaiTimeInput()} น.`
          : nextStatus === "pending"
            ? null
            : booking.checkedInAt;

      runWithViewTransition(() => {
        setDashboard((prev) =>
          prev
            ? {
                ...prev,
                bookings: prev.bookings.map((item) =>
                  item.bookingId === booking.bookingId
                    ? {
                        ...item,
                        status: res.data.status,
                        checkedInAt: nextCheckedInAt,
                      }
                    : item
                ),
              }
            : prev
        );
      });

      return true;
    },
    []
  );

  const handleVerifyQuery = (rawQuery: string) => {
    if (!currentFacility) return;
    const result = verifyBookingCodeForFacility(
      rawQuery,
      currentFacility.facilityId,
      facilityBookings
    );
    runWithViewTransition(() => {
      setVerificationState(result);
    });
    if (result?.kind === "matched" && result.booking.status === "pending") {
      window.requestAnimationFrame(() => {
        checkInButtonRef.current?.focus();
      });
    }
  };

  const handleSelectSuggestion = (suggestion: GuidedSearchSuggestion) => {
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
    if (chosen.status === "pending") {
      window.requestAnimationFrame(() => {
        checkInButtonRef.current?.focus();
      });
    }
  };

  const handleCheckIn = async (booking: StaffBookingItem) => {
    const allowed = await confirmMaintenanceIfNeeded("เช็กอิน");
    if (!allowed) return;

    const ok = await patchBookingStatus(booking, "checked_in");
    if (!ok) return;

    notify.success(`เช็กอินรหัส ${booking.bookingCode} เรียบร้อยแล้ว`, {
      description: `${booking.bookerName} · รอบ ${booking.slotLabel}`,
      action: {
        label: "ย้อนกลับ",
        onClick: () => {
          void patchBookingStatus(booking, booking.status).then((reverted) => {
            if (reverted) {
              notify.info(
                `ย้อนสถานะรหัส ${booking.bookingCode} กลับเป็นรอเช็กอินแล้ว`
              );
            }
          });
        },
      },
    });
  };

  const handleCancelBooking = async (booking: StaffBookingItem) => {
    const confirmed = await notify.confirm({
      title: `ยกเลิกรายการ ${booking.bookingCode}?`,
      description: `${booking.bookerName} · รอบ ${booking.slotLabel} จะถูกเปลี่ยนสถานะเป็นยกเลิก`,
      confirmText: "ยืนยันยกเลิกรายการ",
      cancelText: "คงรายการไว้",
      tone: "destructive",
    });
    if (!confirmed) return;

    const ok = await patchBookingStatus(booking, "cancelled");
    if (!ok) return;

    notify.info(`ยกเลิกรายการ ${booking.bookingCode} แล้ว`, {
      action: {
        label: "ย้อนกลับ",
        onClick: () => {
          void patchBookingStatus(booking, booking.status).then((reverted) => {
            if (reverted) {
              notify.info(
                `คืนสถานะรหัส ${booking.bookingCode} กลับเป็นรอเช็กอินแล้ว`
              );
            }
          });
        },
      },
    });
  };

  const handleReopenBooking = async (booking: StaffBookingItem) => {
    const confirmed = await notify.confirm({
      title: `คืนสถานะรหัส ${booking.bookingCode} เป็นรอเช็กอิน?`,
      description: `รายการของ ${booking.bookerName} (รอบ ${booking.slotLabel}) จะกลับมาอยู่ในคิวรอเช็กอินอีกครั้ง`,
      confirmText: "คืนสถานะรอเช็กอิน",
      cancelText: "ยกเลิก",
      tone: "primary",
    });
    if (!confirmed) return;

    const ok = await patchBookingStatus(booking, "pending");
    if (!ok) return;

    notify.success(`คืนสถานะรหัส ${booking.bookingCode} เป็นรอเช็กอินแล้ว`, {
      action: {
        label: "ย้อนกลับ",
        onClick: () => {
          void patchBookingStatus(booking, booking.status).then((reverted) => {
            if (reverted) {
              notify.info(
                `กลับสู่สถานะเดิมของรหัส ${booking.bookingCode} แล้ว`
              );
            }
          });
        },
      },
    });
  };

  const handleOpenOnsiteRegistration = async () => {
    const allowed = await confirmMaintenanceIfNeeded("ลงทะเบียนหน้าสนาม");
    if (!allowed) return;
    setOnsiteSheetOpen(true);
  };

  const handleSubmitOnsiteRegistration = async (
    input: OnsiteRegistrationInput
  ): Promise<boolean> => {
    if (!currentFacility) return false;

    const res = await requestJson<StaffBookingItem>(
      "/api/staff/checkin/onsite",
      "POST",
      input
    );

    if (!res.ok) {
      notify.error(res.message);
      return false;
    }

    const newItem = res.data;
    const statusAdjusted =
      statusFilter === "pending" || statusFilter === "cancelled";
    const slotAdjusted =
      timeSlotFilter !== "all" && timeSlotFilter !== newItem.timeSlotId;

    runWithViewTransition(() => {
      setDashboard((prev) =>
        prev
          ? {
              ...prev,
              bookings: [newItem, ...prev.bookings],
            }
          : prev
      );
      setOnsiteSheetOpen(false);
      if (statusAdjusted) setStatusFilter("all");
      if (slotAdjusted) setTimeSlotFilter(newItem.timeSlotId);
      setVerificationState({
        kind: "matched",
        query: newItem.bookingCode,
        booking: newItem,
      });
    });

    notify.success(`ลงทะเบียนหน้าสนามสำเร็จ (${newItem.bookingCode})`, {
      description: `${newItem.bookerName} · รอบ ${newItem.slotLabel}`,
    });
    return true;
  };

  const handleResetFilters = () => {
    runWithViewTransition(() => {
      setSearchQuery("");
      setStatusFilter("all");
      setTimeSlotFilter("all");
      setVerificationState(null);
    });
  };

  if (loadState === "loading") {
    return <StaffCheckinSkeleton />;
  }

  if (loadState === "redirecting") {
    return null;
  }

  if (loadState === "error" || !dashboard || !currentFacility) {
    return (
      <main
        id="dashboard-main"
        tabIndex={-1}
        className="flex min-h-[calc(100dvh-2rem)] w-full flex-col justify-center bg-white px-5 py-12 focus:outline-none sm:px-10"
      >
        <div className="mx-auto w-full max-w-lg space-y-4">
          <div className="flex size-12 items-center justify-center rounded-xl bg-red-50 text-destructive">
            <AlertCircle className="size-6" aria-hidden="true" />
          </div>
          <h1 className="font-primary text-xl font-bold text-slate-950 sm:text-2xl">
            ไม่สามารถโหลดข้อมูลเช็กอินได้
          </h1>
          <p className="font-secondary text-sm leading-relaxed text-slate-600">
            {loadError ?? "เกิดข้อผิดพลาดในการเชื่อมต่อระบบ กรุณาลองใหม่อีกครั้ง"}
          </p>
          <Button
            type="button"
            variant="brand"
            size="lg"
            onClick={() => void handleRetryLoad()}
            className="min-h-11 px-5 font-semibold"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            <span>ลองใหม่อีกครั้ง</span>
          </Button>
        </div>
      </main>
    );
  }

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
    <main
      id="dashboard-main"
      tabIndex={-1}
      className="flex min-h-full flex-col bg-white pb-20 focus:outline-none md:pb-0"
    >
      {/* Grounded Header & 3-KPI Band */}
      <div className="border-b border-slate-200/80 bg-slate-50/70">
        <StaffCheckinHeader
          staff={dashboard.staff}
          facility={currentFacility}
          dateLabel={dateLabel}
          onOpenOnsiteRegistration={handleOpenOnsiteRegistration}
        />

        <div className="mx-auto w-full max-w-[1440px] px-4 pb-4 sm:px-8 sm:pb-5 lg:px-10">
          <KpiMetricStrip
            items={kpiItems}
            compactMobile
            ariaLabel="ตัวชี้วัดการเช็กอินวันนี้เฉพาะสนามที่ดูแล"
            className="rounded-lg shadow-none"
          />
        </div>
      </div>

      {/* Main Content: Active Slot Bar + Unified Search/Filter Toolbar + Table */}
      <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-4 py-4 focus:outline-none sm:px-8 sm:py-6 lg:px-10">
        {activeSlot && activeSlotOccupancy ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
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

              <div className="flex items-center gap-2">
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
                <div
                  role="progressbar"
                  aria-valuenow={activeSlotOccupancy.occupancyPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="ความจุผู้เข้าใช้งานรอบปัจจุบัน"
                  className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-200"
                >
                  <div
                    className={cn(
                      "sfm-bar-reveal h-full rounded-full transition-[width] duration-300",
                      activeSlotOccupancy.occupancyPercent >= 90
                        ? "bg-destructive"
                        : activeSlotOccupancy.occupancyPercent >= 70
                          ? "bg-gold-500"
                          : "bg-brand-blue"
                    )}
                    style={{
                      width: `${activeSlotOccupancy.occupancyPercent}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                placeholder="ค้นหารหัสจอง ชื่อผู้จอง หรือเบอร์โทร"
                ariaLabel="ค้นหาและตรวจสอบรหัสการจอง"
                shortcutHint="/"
                trailingAction={
                  searchQuery.trim().length > 0 ? (
                    <Button
                      type="button"
                      variant="primary"
                      size="xs"
                      onClick={() => handleVerifyQuery(searchQuery)}
                      className="h-7 px-2.5 font-semibold"
                    >
                      ตรวจรหัส
                    </Button>
                  ) : undefined
                }
                hints={searchHints}
                hintsLabel="ตัวอย่างรหัสจองในสนามนี้"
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

          <span
            role="status"
            aria-live="polite"
            className="font-secondary text-xs text-slate-600 tabular-nums"
          >
            แสดง {filteredBookings.length} จาก {facilityBookings.length} รายการ
          </span>
        </div>

        {/* Inline Verification Result */}
        {verificationResult ? (
          <StaffCheckinVerificationBanner
            result={verificationResult}
            currentFacilityName={currentFacility.facilityName}
            checkInButtonRef={checkInButtonRef}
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
      </div>

      {/* Sticky Mobile Bottom Thumb Bar */}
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
        onCancelBooking={handleCancelBooking}
        onReopenBooking={handleReopenBooking}
      />
    </main>
  );
}
