"use client";

import * as React from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  Users,
  Wrench,
} from "lucide-react";

import { FacilityForm } from "@/app/components/facilities/FacilityForm";
import { StaffDayScheduleSheet } from "@/app/components/staff/facilities/StaffDayScheduleSheet";
import { StaffFacilityCalendar } from "@/app/components/staff/facilities/StaffFacilityCalendar";
import { Button } from "@/app/components/ui/Button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { SlideOverSheet } from "@/app/components/ui/SlideOverSheet";
import { StatusBadge } from "@/app/components/ui/StatusBadge";
import { requestJson, uploadFormFile } from "@/lib/api-client";
import {
  getMonthKey,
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
  // พื้นที่ทำงานหลักหน้าจัดการสนามฝั่งเจ้าหน้าที่: แถบสถานะสนาม + ปฏิทินเต็มความกว้าง + Drawer รายวัน & ฟอร์มตั้งค่าสนาม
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
  const [currentMonth, setCurrentMonth] = React.useState<Date>(() =>
    monthKeyToDate(initialBootstrap.monthSchedule.month)
  );
  const [isLoadingMonth, setIsLoadingMonth] = React.useState<boolean>(false);
  const [monthError, setMonthError] = React.useState<string | null>(null);

  const [selectedDateKey, setSelectedDateKey] = React.useState<string | null>(
    null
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

  const fetchMonthSchedule = React.useCallback(
    async (facilityId: number, monthKey: string) => {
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

      setMonthSchedule(res.data);
      setFacilities((prev) =>
        prev.map((item) =>
          item.id === res.data.facility.id ? res.data.facility : item
        )
      );
    },
    []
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
    setCurrentMonth(normalized);
    void fetchMonthSchedule(selectedFacilityId, getMonthKey(normalized));
  };

  const handleGoToday = () => {
    const todayMonthKey = todayKey.slice(0, 7);
    const todayMonthDate = monthKeyToDate(todayMonthKey);
    setCurrentMonth(todayMonthDate);
    setSelectedDateKey(todayKey);
    if (monthSchedule.month !== todayMonthKey) {
      void fetchMonthSchedule(selectedFacilityId, todayMonthKey);
    } else if (isLoadingMonth) {
      // ยกเลิกผลลัพธ์ของคำขอเดือนอื่นที่กำลังโหลดค้างอยู่ เพื่อไม่ให้เขียนทับเดือนปัจจุบัน
      fetchSeqRef.current += 1;
      setIsLoadingMonth(false);
      setMonthError(null);
    }
  };

  const handleSwitchFacility = (rawValue: string | null) => {
    if (!rawValue) return;
    const nextId = Number.parseInt(rawValue, 10);
    if (!Number.isSafeInteger(nextId) || nextId === selectedFacilityId) return;

    setSelectedFacilityId(nextId);
    setDaySheetOpen(false);
    setSelectedDateKey(null);
    void fetchMonthSchedule(nextId, getMonthKey(currentMonth));
  };

  const handleSelectDate = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    setDaySheetOpen(true);
  };

  const handleToggleFacilityStatus = async () => {
    const nextStatus: FacilityStatus =
      currentFacility.status === "open" ? "maintenance" : "open";
    const isClosing = nextStatus === "maintenance";

    const confirmed = await notify.confirm({
      title: isClosing
        ? `ปิดปรับปรุง "${currentFacility.name}" ทั้งสนาม?`
        : `เปิดให้บริการ "${currentFacility.name}" อีกครั้ง?`,
      description: isClosing
        ? "ระบบจะแสดงสถานะปิดปรับปรุงทั้งสนามและงดรับจองใหม่จนกว่าจะเปิดให้บริการอีกครั้ง"
        : "สนามจะกลับมาเปิดให้บริการตามรอบเวลาที่เปิดใช้งานไว้",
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

      // โหลดตารางเดือนปัจจุบันซ้ำเพื่อให้ slotStats สะท้อนรอบเวลาล่าสุด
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
    ? monthSchedule.days[selectedDateKey]
    : undefined;

  return (
    <main
      id="dashboard-main"
      tabIndex={-1}
      className="flex min-h-full flex-col bg-white pb-10 focus:outline-none"
    >
      {/* Grounded Header & Quick Facility Status Band */}
      <div className="border-b border-slate-200/80 bg-slate-50/70">
        <div className="mx-auto w-full max-w-[1440px] space-y-4 px-4 py-5 sm:px-8 lg:px-10">
          {/* Header Row */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <h1 className="font-primary text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                จัดการสนามกีฬา
              </h1>
              <p className="font-secondary text-sm text-slate-600">
                ตารางการจองรายเดือนและสถานะการให้บริการของ{" "}
                <span className="font-medium text-slate-900">
                  {currentFacility.name}
                </span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {initialBootstrap.canSwitchFacility ? (
                <Select
                  value={String(selectedFacilityId)}
                  onValueChange={handleSwitchFacility}
                  items={facilitySwitcherItems}
                >
                  <SelectTrigger
                    aria-label="เลือกสนามกีฬาที่ต้องการจัดการ"
                    className="h-10 min-w-[220px] rounded-[10px] border-slate-200/90 bg-white font-secondary text-sm text-slate-800"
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
              ) : null}

              <Button
                type="button"
                variant="brand"
                size="auto"
                onClick={() => setSettingsSheetOpen(true)}
                className="h-10 rounded-[10px] px-4 font-primary text-sm font-semibold"
              >
                <SlidersHorizontal className="size-4" aria-hidden="true" />
                <span>ตั้งค่าข้อมูลสนาม / รอบเวลา</span>
              </Button>
            </div>
          </div>

          {/* Quick Facility Open/Close Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              {currentFacility.imageUrl ? (
                <div className="size-11 shrink-0 overflow-hidden rounded-lg border border-slate-200/80 bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentFacility.imageUrl}
                    alt={currentFacility.name}
                    className="size-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50 text-brand-blue">
                  <Building2 className="size-5" aria-hidden="true" />
                </div>
              )}

              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-primary text-sm font-bold text-slate-950 sm:text-base">
                    {currentFacility.name}
                  </p>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-secondary text-xs font-medium text-slate-700">
                    {currentFacility.sportType}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-secondary text-xs text-slate-500 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5 text-slate-400" aria-hidden="true" />
                    <span>รองรับสูงสุด {currentFacility.maxPlayers} คน/รอบ</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5 text-slate-400" aria-hidden="true" />
                    <span>
                      เปิด {timeSummary.activeCount}/{timeSummary.totalCount} รอบ
                      {timeSummary.spanLabel ? ` (${timeSummary.spanLabel} น.)` : ""}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge
                variant={
                  currentFacility.status === "open" ? "active" : "warning"
                }
                label={
                  currentFacility.status === "open"
                    ? "เปิดให้บริการ"
                    : "ปิดปรับปรุง"
                }
                surface="pill"
              />

              <button
                type="button"
                disabled={isTogglingStatus}
                onClick={() => void handleToggleFacilityStatus()}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] border px-3.5 font-primary text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                  currentFacility.status === "open"
                    ? "border-gold-300 bg-gold-50 text-gold-900 hover:bg-gold-100"
                    : "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                )}
              >
                {isTogglingStatus ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : currentFacility.status === "open" ? (
                  <Wrench className="size-3.5" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                )}
                <span>
                  {currentFacility.status === "open"
                    ? "ปิดปรับปรุงทั้งสนาม"
                    : "เปิดให้บริการสนาม"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main 100% Full-Width Calendar Area */}
      <div className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-4 py-5 sm:px-8 lg:px-10">
        {monthError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 font-secondary text-xs text-red-900">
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
              className="h-8 rounded-lg border-red-200 bg-white px-3 text-xs text-red-900 hover:bg-red-50"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>ลองใหม่</span>
            </Button>
          </div>
        ) : null}

        <StaffFacilityCalendar
          facility={currentFacility}
          month={currentMonth}
          days={monthSchedule.days}
          selectedDateKey={selectedDateKey}
          todayKey={todayKey}
          isLoadingMonth={isLoadingMonth}
          onMonthChange={handleMonthChange}
          onGoToday={handleGoToday}
          onSelectDate={handleSelectDate}
        />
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
