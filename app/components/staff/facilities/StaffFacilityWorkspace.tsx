"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  QrCode,
  RefreshCw,
  SlidersHorizontal,
  Users,
  Wrench,
} from "lucide-react";

import { FacilityForm } from "@/app/components/facilities/FacilityForm";
import { StaffDayScheduleSheet } from "@/app/components/staff/facilities/StaffDayScheduleSheet";
import { StaffFacilityCalendar } from "@/app/components/staff/facilities/StaffFacilityCalendar";
import {
  StaffFacilityWeekGrid,
  type FacilityCalendarViewMode,
} from "@/app/components/staff/facilities/StaffFacilityWeekGrid";
import { Button, buttonVariants } from "@/app/components/ui/Button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { SlideOverSheet } from "@/app/components/ui/SlideOverSheet";
import { requestJson, uploadFormFile } from "@/lib/api-client";
import { runWithViewTransition } from "@/lib/checkin/transitions";
import {
  getConsecutiveDateKeys,
  getMonthKey,
  getWeekStartDate,
  parseDateKeyToLocalDate,
  parseMonthKey,
} from "@/lib/facilities/calendar-helpers";
import { summarizeFacilityTimeSlots } from "@/lib/facilities/time-slots";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import {
  DEFAULT_STAFF_FACILITY_PERMISSIONS,
  type FacilityFormValues,
  type FacilityItemDTO,
  type FacilityStatus,
} from "@/types/facility";
import type {
  StaffCalendarDaySummaryDTO,
  StaffFacilityBootstrapDTO,
  StaffFacilityMonthScheduleDTO,
} from "@/types/staff-facility";

export interface StaffFacilityWorkspaceProps {
  readonly initialBootstrap: StaffFacilityBootstrapDTO;
  readonly todayKey: string;
}

function monthKeyToDate(monthKey: string): Date {
  const parsed = parseMonthKey(monthKey);
  if (!parsed) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  return new Date(parsed.year, parsed.monthIndex, 1);
}

export function StaffFacilityWorkspace({
  initialBootstrap,
  todayKey,
}: StaffFacilityWorkspaceProps) {
  // พื้นที่ทำงานหลักแบบ Edge-to-Edge Civic Command Calendar: แถบคำสั่งเดี่ยวด้านบน + ปฏิทินเต็มขอบ 100% + Drawer รายวัน/ตั้งค่า
  const [facilities, setFacilities] = React.useState<readonly FacilityItemDTO[]>(
    initialBootstrap.facilities
  );
  const [selectedFacilityId, setSelectedFacilityId] = React.useState<number>(
    initialBootstrap.selectedFacilityId
  );
  const [monthSchedule, setMonthSchedule] =
    React.useState<StaffFacilityMonthScheduleDTO>(
      initialBootstrap.monthSchedule
    );
  const [mergedDays, setMergedDays] = React.useState<
    Readonly<Record<string, StaffCalendarDaySummaryDTO>>
  >(initialBootstrap.monthSchedule.days);
  const [viewMode, setViewMode] =
    React.useState<FacilityCalendarViewMode>("week");
  const [currentMonth, setCurrentMonth] = React.useState<Date>(() =>
    monthKeyToDate(initialBootstrap.monthSchedule.month)
  );
  const [weekStartDate, setWeekStartDate] = React.useState<Date>(() => {
    const todayDate = parseDateKeyToLocalDate(todayKey) ?? new Date();
    const initialMonthKey = initialBootstrap.monthSchedule.month;
    if (todayKey.slice(0, 7) === initialMonthKey) {
      return getWeekStartDate(todayDate);
    }
    return getWeekStartDate(monthKeyToDate(initialMonthKey));
  });
  const [mobileStartDate, setMobileStartDate] = React.useState<Date>(() => {
    const todayDate = parseDateKeyToLocalDate(todayKey) ?? new Date();
    const initialMonthKey = initialBootstrap.monthSchedule.month;
    if (todayKey.slice(0, 7) === initialMonthKey) {
      return todayDate;
    }
    return monthKeyToDate(initialMonthKey);
  });
  const [isLoadingMonth, setIsLoadingMonth] = React.useState<boolean>(false);
  const [monthError, setMonthError] = React.useState<string | null>(null);

  const [selectedDateKey, setSelectedDateKey] = React.useState<string | null>(
    todayKey
  );
  const [daySheetOpen, setDaySheetOpen] = React.useState<boolean>(false);
  const [settingsSheetOpen, setSettingsSheetOpen] =
    React.useState<boolean>(false);
  const [isSubmittingForm, setIsSubmittingForm] =
    React.useState<boolean>(false);
  const [isTogglingStatus, setIsTogglingStatus] =
    React.useState<boolean>(false);
  const [togglingSlotIds, setTogglingSlotIds] = React.useState<
    ReadonlySet<number>
  >(() => new Set());

  const fetchSeqRef = React.useRef<number>(0);

  const syncUrlParams = React.useCallback(
    (facilityId: number, monthKey: string) => {
      if (typeof window === "undefined") return;
      const url = new URL(window.location.href);
      url.searchParams.set("facilityId", String(facilityId));
      url.searchParams.set("month", monthKey);
      window.history.replaceState(
        null,
        "",
        `${url.pathname}?${url.searchParams.toString()}`
      );
    },
    []
  );

  const currentFacility = React.useMemo<FacilityItemDTO>(() => {
    if (monthSchedule.facility.id === selectedFacilityId) {
      return monthSchedule.facility;
    }
    return (
      facilities.find((item) => item.id === selectedFacilityId) ??
      monthSchedule.facility
    );
  }, [facilities, monthSchedule.facility, selectedFacilityId]);

  const timeSummary = React.useMemo(
    () => summarizeFacilityTimeSlots(currentFacility.timeSlots),
    [currentFacility.timeSlots]
  );

  const loadedMonthsRef = React.useRef<Set<string>>(
    new Set([
      `${initialBootstrap.selectedFacilityId}:${initialBootstrap.monthSchedule.month}`,
    ])
  );

  const fetchMonthSchedule = React.useCallback(
    async (
      facilityId: number,
      monthKey: string,
      options?: { readonly merge?: boolean }
    ) => {
      const seq = ++fetchSeqRef.current;
      setIsLoadingMonth(true);
      setMonthError(null);

      const query = new URLSearchParams({
        facilityId: String(facilityId),
        month: monthKey,
      });
      const res = await requestJson<StaffFacilityMonthScheduleDTO>(
        `/api/staff/facilities?${query.toString()}`,
        "GET"
      );

      if (seq !== fetchSeqRef.current) return;
      setIsLoadingMonth(false);

      if (!res.ok) {
        setMonthError(res.message);
        notify.error(res.message);
        return;
      }

      loadedMonthsRef.current.add(`${facilityId}:${res.data.month}`);

      runWithViewTransition(() => {
        setMonthSchedule(res.data);
        setMergedDays((prev) =>
          options?.merge ? { ...prev, ...res.data.days } : res.data.days
        );
        setFacilities((prev) =>
          prev.map((item) =>
            item.id === res.data.facility.id ? res.data.facility : item
          )
        );
      });
    },
    []
  );

  const ensureMonthsLoadedForDates = React.useCallback(
    (facilityId: number, dateKeys: readonly string[]) => {
      const uniqueMonths = Array.from(
        new Set(dateKeys.map((key) => key.slice(0, 7)))
      );
      const missingMonths = uniqueMonths.filter(
        (m) => !loadedMonthsRef.current.has(`${facilityId}:${m}`)
      );
      if (missingMonths.length === 0) return;

      void (async () => {
        for (const m of missingMonths) {
          await fetchMonthSchedule(facilityId, m, { merge: true });
        }
      })();
    },
    [fetchMonthSchedule]
  );

  const syncUpdatedFacility = React.useCallback((updated: FacilityItemDTO) => {
    setFacilities((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    setMonthSchedule((prev) =>
      prev.facility.id === updated.id ? { ...prev, facility: updated } : prev
    );
  }, []);

  const handleMonthChange = (nextMonth: Date) => {
    const normalized = new Date(
      nextMonth.getFullYear(),
      nextMonth.getMonth(),
      1
    );
    const nextMonthKey = getMonthKey(normalized);
    runWithViewTransition(() => {
      setCurrentMonth(normalized);
      setWeekStartDate(getWeekStartDate(normalized));
      setMobileStartDate(normalized);
    });
    syncUrlParams(selectedFacilityId, nextMonthKey);
    void fetchMonthSchedule(selectedFacilityId, nextMonthKey, { merge: true });
  };

  const handleShiftWeek = (deltaDays: number) => {
    const nextStart = new Date(
      weekStartDate.getFullYear(),
      weekStartDate.getMonth(),
      weekStartDate.getDate() + deltaDays
    );
    const nextKeys = getConsecutiveDateKeys(nextStart, 7);
    const anchorMonth = new Date(
      nextStart.getFullYear(),
      nextStart.getMonth(),
      1
    );
    const nextMonthKey = getMonthKey(anchorMonth);

    runWithViewTransition(() => {
      setWeekStartDate(nextStart);
      setMobileStartDate(nextStart);
      setCurrentMonth(anchorMonth);
    });
    syncUrlParams(selectedFacilityId, nextMonthKey);
    ensureMonthsLoadedForDates(selectedFacilityId, nextKeys);
  };

  const handleShiftMobileDays = (deltaDays: number) => {
    const nextStart = new Date(
      mobileStartDate.getFullYear(),
      mobileStartDate.getMonth(),
      mobileStartDate.getDate() + deltaDays
    );
    const nextKeys = getConsecutiveDateKeys(nextStart, 3);
    const anchorMonth = new Date(
      nextStart.getFullYear(),
      nextStart.getMonth(),
      1
    );
    const nextMonthKey = getMonthKey(anchorMonth);

    runWithViewTransition(() => {
      setMobileStartDate(nextStart);
      setWeekStartDate(getWeekStartDate(nextStart));
      setCurrentMonth(anchorMonth);
    });
    syncUrlParams(selectedFacilityId, nextMonthKey);
    ensureMonthsLoadedForDates(selectedFacilityId, nextKeys);
  };

  const handleGoToday = () => {
    const todayDate = parseDateKeyToLocalDate(todayKey) ?? new Date();
    const todayMonthKey = todayKey.slice(0, 7);
    const todayMonthDate = monthKeyToDate(todayMonthKey);
    const nextWeekStart = getWeekStartDate(todayDate);

    runWithViewTransition(() => {
      setCurrentMonth(todayMonthDate);
      setWeekStartDate(nextWeekStart);
      setMobileStartDate(todayDate);
      setSelectedDateKey(todayKey);
    });
    syncUrlParams(selectedFacilityId, todayMonthKey);
    ensureMonthsLoadedForDates(
      selectedFacilityId,
      getConsecutiveDateKeys(nextWeekStart, 7)
    );
    if (isLoadingMonth) {
      fetchSeqRef.current += 1;
      setIsLoadingMonth(false);
      setMonthError(null);
    }
  };

  const handleViewModeChange = (nextMode: FacilityCalendarViewMode) => {
    if (nextMode === viewMode) return;
    runWithViewTransition(() => {
      setViewMode(nextMode);
    });
    if (nextMode === "week") {
      ensureMonthsLoadedForDates(
        selectedFacilityId,
        getConsecutiveDateKeys(weekStartDate, 7)
      );
    }
  };

  const handleSwitchFacility = (rawValue: string | null) => {
    if (!rawValue) return;
    const nextId = Number.parseInt(rawValue, 10);
    if (!Number.isSafeInteger(nextId) || nextId === selectedFacilityId) return;

    const currentMonthKey = getMonthKey(currentMonth);
    loadedMonthsRef.current = new Set();
    runWithViewTransition(() => {
      setSelectedFacilityId(nextId);
      setDaySheetOpen(false);
      setMergedDays({});
    });
    syncUrlParams(nextId, currentMonthKey);
    void fetchMonthSchedule(nextId, currentMonthKey);
  };

  const handleSelectDate = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    setDaySheetOpen(true);
  };

  const handleToggleFacilityStatus = async () => {
    const nextStatus: FacilityStatus =
      currentFacility.status === "open" ? "maintenance" : "open";
    const isClosing = nextStatus === "maintenance";

    let description =
      "สนามจะกลับมาเปิดให้บริการตามรอบเวลาที่เปิดใช้งานไว้";

    if (isClosing) {
      const { todayBookings, todayHeadcount, upcomingBookings } =
        monthSchedule.activeImpact;

      if (todayBookings > 0 || upcomingBookings > 0) {
        const impactParts: string[] = [];
        if (todayBookings > 0) {
          impactParts.push(
            `วันนี้มีคิวจอง ${todayBookings.toLocaleString("th-TH")} คิว (${todayHeadcount.toLocaleString("th-TH")} คน)`
          );
        }
        if (upcomingBookings > 0) {
          impactParts.push(
            todayBookings > 0
              ? `และคิวจองล่วงหน้าอีก ${upcomingBookings.toLocaleString("th-TH")} คิว`
              : `มีคิวจองล่วงหน้าอยู่ ${upcomingBookings.toLocaleString("th-TH")} คิว`
          );
        }
        description = `${impactParts.join(" ")} — ระบบจะงดรับจองใหม่ชั่วคราว แต่คิวที่จองไว้แล้วจะไม่ถูกยกเลิกอัตโนมัติและยังเช็กอินได้ตามปกติ`;
      } else {
        description =
          "ระบบจะแสดงสถานะปิดปรับปรุงทั้งสนามและงดรับจองใหม่จนกว่าจะเปิดให้บริการอีกครั้ง";
      }
    }

    const confirmed = await notify.confirm({
      title: isClosing
        ? `ปิดปรับปรุง "${currentFacility.name}" ทั้งสนาม?`
        : `เปิดให้บริการ "${currentFacility.name}" อีกครั้ง?`,
      description,
      confirmText: isClosing ? "ยืนยันปิดปรับปรุง" : "ยืนยันเปิดให้บริการ",
      cancelText: "ยกเลิก",
      tone: isClosing ? "warning" : "primary",
    });

    if (!confirmed) return;

    setIsTogglingStatus(true);
    const res = await requestJson<FacilityItemDTO>(
      `/api/staff/facilities/${currentFacility.id}`,
      "PATCH",
      { status: nextStatus }
    );
    setIsTogglingStatus(false);

    if (!res.ok) {
      notify.error(res.message);
      return;
    }

    syncUpdatedFacility(res.data);
    notify.success(
      isClosing
        ? `เปลี่ยนสถานะ "${res.data.name}" เป็นปิดปรับปรุงแล้ว`
        : `เปิดให้บริการ "${res.data.name}" เรียบร้อยแล้ว`
    );
  };

  const handleToggleTimeSlot = async (timeId: number, nextActive: boolean) => {
    setTogglingSlotIds((prev) => new Set(prev).add(timeId));

    const res = await requestJson<FacilityItemDTO>(
      `/api/staff/facilities/${currentFacility.id}/times/${timeId}`,
      "PATCH",
      { isActive: nextActive }
    );

    setTogglingSlotIds((prev) => {
      const next = new Set(prev);
      next.delete(timeId);
      return next;
    });

    if (!res.ok) {
      notify.error(res.message);
      return;
    }

    syncUpdatedFacility(res.data);
    notify.success(
      nextActive
        ? "เปิดรับจองรอบเวลาประจำวันแล้ว"
        : "ปิดรับจองรอบเวลาประจำวันแล้ว"
    );
  };

  const handleSubmitFacilityForm = async (
    values: FacilityFormValues
  ): Promise<boolean> => {
    setIsSubmittingForm(true);
    try {
      let resolvedImageUrl = values.imageUrl;

      if (values.imageFile) {
        const uploadRes = await uploadFormFile<{ readonly imageUrl: string }>(
          "/api/staff/facilities/upload",
          values.imageFile
        );
        if (!uploadRes.ok) {
          notify.error(uploadRes.message);
          return false;
        }
        resolvedImageUrl = uploadRes.data.imageUrl;
      }

      const patchRes = await requestJson<FacilityItemDTO>(
        `/api/staff/facilities/${currentFacility.id}`,
        "PATCH",
        {
          maxPlayers: values.maxPlayers,
          status: values.status,
          timeSlots: values.timeSlots,
          imageUrl: resolvedImageUrl,
        }
      );

      if (!patchRes.ok) {
        notify.error(patchRes.message);
        return false;
      }

      syncUpdatedFacility(patchRes.data);
      setSettingsSheetOpen(false);
      notify.success("บันทึกการตั้งค่าสนามและรอบเวลาเรียบร้อยแล้ว");

      void fetchMonthSchedule(currentFacility.id, getMonthKey(currentMonth));
      return true;
    } finally {
      setIsSubmittingForm(false);
    }
  };

  const facilitySwitcherItems = React.useMemo(
    () =>
      facilities.map((item) => ({
        value: String(item.id),
        label: `${item.name} (${item.sportType})`,
      })),
    [facilities]
  );

  const selectedDaySummary = selectedDateKey
    ? mergedDays[selectedDateKey]
    : undefined;

  const isOpen = currentFacility.status === "open";

  return (
    <main
      id="dashboard-main"
      tabIndex={-1}
      className="flex min-h-full w-full flex-col bg-white focus:outline-none"
    >
      {/* Edge-to-Edge Civic Command Bar (Zero Card Nesting, Zero Pill Soup) */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          {/* Identity & Live Operational Specs */}
          <div className="flex min-w-0 items-center gap-3">
            {currentFacility.imageUrl ? (
              <div className="size-10 shrink-0 overflow-hidden rounded-lg border border-slate-200/80 bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentFacility.imageUrl}
                  alt={currentFacility.name}
                  className="size-full object-cover"
                />
              </div>
            ) : (
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-navy-surface text-white">
                <Building2 className="size-5" aria-hidden="true" />
              </div>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                {initialBootstrap.canSwitchFacility ? (
                  <Select
                    value={String(selectedFacilityId)}
                    onValueChange={handleSwitchFacility}
                    items={facilitySwitcherItems}
                  >
                    <SelectTrigger
                      aria-label="เลือกสนามกีฬาที่ต้องการจัดการ"
                      className="h-9 min-h-9 w-auto max-w-[260px] rounded-md border-slate-200/80 bg-slate-50/70 px-2.5 font-primary text-sm font-bold text-slate-950 hover:bg-slate-100/80 sm:max-w-[320px] sm:text-base"
                    >
                      <SelectValue placeholder="เลือกสนามกีฬา" />
                    </SelectTrigger>
                    <SelectContent>
                      {facilitySwitcherItems.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <h1 className="truncate font-primary text-lg font-bold tracking-[-0.02em] text-slate-950 sm:text-xl">
                    {currentFacility.name}
                  </h1>
                )}

                {/* Whisper-quiet Live Status Indicator */}
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 font-primary text-xs font-semibold",
                    isOpen ? "text-emerald-700" : "text-gold-800"
                  )}
                >
                  <span className="relative flex size-2">
                    {isOpen ? (
                      <span
                        aria-hidden="true"
                        className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden"
                      />
                    ) : null}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "relative inline-flex size-2 rounded-full",
                        isOpen ? "bg-emerald-600" : "bg-gold-500"
                      )}
                    />
                  </span>
                  <span>{isOpen ? "เปิดให้บริการ" : "ปิดปรับปรุง"}</span>
                </span>
              </div>

              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-secondary text-xs text-slate-500 tabular-nums">
                <span>{currentFacility.sportType}</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="size-3 text-slate-400" aria-hidden="true" />
                  <span>สูงสุด {currentFacility.maxPlayers} คน/รอบ</span>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3 text-slate-400" aria-hidden="true" />
                  <span>
                    เปิด {timeSummary.activeCount}/{timeSummary.totalCount} รอบ
                    {timeSummary.spanLabel ? ` (${timeSummary.spanLabel} น.)` : ""}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Right Operational Actions */}
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="auto"
              disabled={
                isTogglingStatus ||
                isLoadingMonth ||
                monthSchedule.facility.id !== currentFacility.id
              }
              onClick={() => void handleToggleFacilityStatus()}
              className={cn(
                "min-h-11 flex-1 gap-1.5 rounded-lg px-3 font-primary text-xs font-semibold transition-all duration-150 active:scale-[0.98] motion-reduce:transition-none sm:h-9 sm:min-h-9 sm:flex-none",
                isOpen
                  ? "border-gold-300 bg-gold-50/80 text-gold-900 hover:bg-gold-100 hover:text-gold-900"
                  : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 hover:text-emerald-900"
              )}
            >
              {isTogglingStatus ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : isOpen ? (
                <Wrench className="size-3.5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
              )}
              <span>{isOpen ? "ปิดปรับปรุง" : "เปิดสนาม"}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="auto"
              onClick={() => setSettingsSheetOpen(true)}
              className="min-h-11 flex-1 gap-1.5 rounded-lg border-slate-200 bg-white px-3 font-primary text-xs font-semibold text-slate-800 transition-all duration-150 hover:bg-slate-50 active:scale-[0.98] motion-reduce:transition-none sm:h-9 sm:min-h-9 sm:flex-none"
            >
              <SlidersHorizontal className="size-3.5 shrink-0" aria-hidden="true" />
              <span>ตั้งค่าสนาม</span>
            </Button>

            <Link
              href="/staff/checkin"
              className={cn(
                buttonVariants({ variant: "brand", size: "auto" }),
                "min-h-11 w-full gap-1.5 rounded-lg px-4 font-primary text-xs font-bold transition-all duration-150 active:scale-[0.98] motion-reduce:transition-none sm:h-9 sm:min-h-9 sm:w-auto"
              )}
            >
              <QrCode className="size-3.5 shrink-0" aria-hidden="true" />
              <span>ไปหน้าเช็กอิน</span>
            </Link>
          </div>
        </div>

        {/* Inline Error Strip (only on fetch failure) */}
        {monthError ? (
          <div
            role="alert"
            aria-live="assertive"
            className="flex flex-wrap items-center justify-between gap-3 border-t border-red-200 bg-red-50/90 px-4 py-2 font-secondary text-xs text-red-900 sm:px-6 lg:px-8"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              <span>{monthError}</span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                void fetchMonthSchedule(
                  selectedFacilityId,
                  getMonthKey(currentMonth)
                )
              }
              className="h-8 rounded-md border-red-200 bg-white px-3 text-xs text-red-900 hover:bg-red-50"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>ลองใหม่</span>
            </Button>
          </div>
        ) : null}
      </header>

      {/* Edge-to-Edge 100% Full-Height Calendar Workspace (Default: Weekly Time-Grid | Switchable to Month) */}
      <div className="flex flex-1 flex-col">
        {viewMode === "week" ? (
          <StaffFacilityWeekGrid
            facility={currentFacility}
            weekStartDate={weekStartDate}
            mobileStartDate={mobileStartDate}
            days={mergedDays}
            selectedDateKey={selectedDateKey}
            todayKey={todayKey}
            isLoadingMonth={isLoadingMonth}
            viewMode={viewMode}
            onViewModeChange={handleViewModeChange}
            onShiftWeek={handleShiftWeek}
            onShiftMobileDays={handleShiftMobileDays}
            onGoToday={handleGoToday}
            onSelectDate={handleSelectDate}
          />
        ) : (
          <StaffFacilityCalendar
            facility={currentFacility}
            month={currentMonth}
            days={mergedDays}
            selectedDateKey={selectedDateKey}
            todayKey={todayKey}
            isLoadingMonth={isLoadingMonth}
            viewMode={viewMode}
            onViewModeChange={handleViewModeChange}
            onMonthChange={handleMonthChange}
            onGoToday={handleGoToday}
            onSelectDate={handleSelectDate}
          />
        )}
      </div>

      {/* Right Slide-Over Drawer #1: รายละเอียดคิวจองรายวันและสลับรอบประจำวัน */}
      <StaffDayScheduleSheet
        open={daySheetOpen}
        dateKey={selectedDateKey}
        facility={currentFacility}
        daySummary={selectedDaySummary}
        togglingSlotIds={togglingSlotIds}
        onClose={() => setDaySheetOpen(false)}
        onToggleTimeSlot={(timeId, nextActive) =>
          void handleToggleTimeSlot(timeId, nextActive)
        }
        onOpenSettings={() => setSettingsSheetOpen(true)}
      />

      {/* Right Slide-Over Drawer #2: ฟอร์มตั้งค่าสนามของคณะกรรมการ (ปรับสิทธิ์ฝั่งเจ้าหน้าที่) */}
      <SlideOverSheet
        open={settingsSheetOpen}
        onClose={() => {
          if (!isSubmittingForm) setSettingsSheetOpen(false);
        }}
        title="ตั้งค่าข้อมูลสนามและรอบเวลา"
        description="จัดการจำนวนผู้ใช้สูงสุด ช่วงเวลาเปิดให้บริการ สถานะสนาม และรูปภาพสนาม (ชื่อสนาม ประเภทกีฬา และผู้ดูแลสนามสงวนสิทธิ์เฉพาะคณะกรรมการ)"
        defaultWidth={540}
      >
        {settingsSheetOpen ? (
          <FacilityForm
            key={`${currentFacility.id}-${currentFacility.updatedAt ?? "init"}`}
            editingFacility={currentFacility}
            existingSportTypes={initialBootstrap.existingSportTypes}
            permissions={DEFAULT_STAFF_FACILITY_PERMISSIONS}
            isSubmitting={isSubmittingForm}
            onSubmit={handleSubmitFacilityForm}
            onCancel={() => {
              if (!isSubmittingForm) setSettingsSheetOpen(false);
            }}
          />
        ) : null}
      </SlideOverSheet>
    </main>
  );
}
