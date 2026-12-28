"use client";

import * as React from "react";
import {
  AlertCircle,
  Clock,
  Phone,
  RotateCcw,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";

import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/Button";
import {
  GuidedSearchInput,
  type GuidedSearchSuggestion,
} from "@/app/components/ui/GuidedSearchInput";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { SlideOverSheet } from "@/app/components/ui/SlideOverSheet";
import { requestJson } from "@/lib/api-client";
import {
  computeSlotOccupancy,
  findNextAvailableSlot,
  formatCurrentThaiTimeInput,
  isValidTimeHHMM,
} from "@/lib/checkin/helpers";
import { onsiteRegistrationDraftStore } from "@/lib/checkin/onsite-draft";
import { cn } from "@/lib/utils";
import type {
  BookableUserOptionDTO,
  BookingUsageType,
  OnsiteRegistrationInput,
  StaffAssignedFacility,
  StaffBookingItem,
} from "@/types/checkin";

export interface WalkinRegistrationSheetProps {
  readonly open: boolean;
  readonly facility: StaffAssignedFacility;
  readonly facilityBookings: readonly StaffBookingItem[];
  readonly activeSlotId: number | null;
  readonly onClose: () => void;
  readonly onSubmit: (input: OnsiteRegistrationInput) => Promise<boolean>;
}

interface FormErrors {
  readonly userId?: string;
  readonly playerCount?: string;
  readonly timeSlotId?: string;
  readonly checkinTime?: string;
}

const FIELD_SURFACE_CLASS = "rounded-lg border-slate-300 bg-white";

const ROLE_BADGE_LABELS: Readonly<Record<BookableUserOptionDTO["role"], string>> =
  {
    user: "ผู้ใช้ทั่วไป",
    coach: "โค้ช",
  };

interface WalkinRegistrationFormProps {
  readonly facility: StaffAssignedFacility;
  readonly facilityBookings: readonly StaffBookingItem[];
  readonly activeSlotId: number | null;
  readonly isSubmitting: boolean;
  readonly onSubmit: (input: OnsiteRegistrationInput) => Promise<boolean>;
}

function WalkinRegistrationForm({
  facility,
  facilityBookings,
  activeSlotId,
  isSubmitting,
  onSubmit,
}: WalkinRegistrationFormProps) {
  // ฟอร์มลงทะเบียนหน้าสนาม: ค้นหาผู้ใช้จริงด้วย GuidedSearchInput, บังคับกฎครึ่งหนึ่งของ max_player สำหรับกลุ่ม และไม่มีหมายเหตุ
  const maxGroupPlayers = Math.floor(facility.maxPlayers / 2);
  const canBookGroup = maxGroupPlayers >= 2;

  const defaultSlotId = React.useMemo(() => {
    if (
      activeSlotId !== null &&
      facility.timeSlots.some((slot) => slot.timeSlotId === activeSlotId)
    ) {
      return activeSlotId;
    }
    const activeSlot = facility.timeSlots.find((slot) => slot.isActive);
    return activeSlot?.timeSlotId ?? facility.timeSlots[0]?.timeSlotId ?? 0;
  }, [activeSlotId, facility.timeSlots]);

  const initialDraft = React.useMemo(() => {
    const saved = onsiteRegistrationDraftStore.read();
    return saved && saved.facilityId === facility.facilityId ? saved : null;
  }, [facility.facilityId]);

  const [timeSlotId, setTimeSlotId] = React.useState<number>(
    initialDraft?.timeSlotId ?? defaultSlotId
  );
  const [selectedUser, setSelectedUser] =
    React.useState<BookableUserOptionDTO | null>(
      initialDraft?.selectedUser ?? null
    );
  const [userSearchQuery, setUserSearchQuery] = React.useState<string>("");
  const [userResults, setUserResults] = React.useState<
    readonly BookableUserOptionDTO[]
  >([]);
  const [isSearchingUsers, setIsSearchingUsers] = React.useState<boolean>(false);
  const [userSearchError, setUserSearchError] = React.useState<string | null>(
    null
  );

  const [usageType, setUsageType] = React.useState<BookingUsageType>(() => {
    if (initialDraft?.usageType === "group" && canBookGroup) {
      return "group";
    }
    return "individual";
  });
  const [playerCount, setPlayerCount] = React.useState<string>(() => {
    if (initialDraft?.usageType === "group" && canBookGroup) {
      return initialDraft.playerCount;
    }
    return "1";
  });
  const [checkinTime, setCheckinTime] = React.useState<string>(
    () => initialDraft?.checkinTime || formatCurrentThaiTimeInput()
  );
  const [restoredFromDraft, setRestoredFromDraft] = React.useState<boolean>(
    () => Boolean(initialDraft)
  );
  const [errors, setErrors] = React.useState<FormErrors>({});

  const timeSlotTriggerRef = React.useRef<HTMLButtonElement | null>(null);
  const userSearchInputRef = React.useRef<HTMLInputElement | null>(null);
  const playersInputRef = React.useRef<HTMLInputElement | null>(null);
  const timeInputRef = React.useRef<HTMLInputElement | null>(null);

  const hasDraftChanges =
    selectedUser !== null ||
    timeSlotId !== defaultSlotId ||
    usageType !== "individual" ||
    playerCount !== "1";

  // ค้นหาผู้ใช้ที่ active (role: user, coach) ผ่าน API แบบ debounce 250ms
  React.useEffect(() => {
    if (selectedUser) return;
    let cancelled = false;
    const trimmed = userSearchQuery.trim();

    const timerId = window.setTimeout(() => {
      setIsSearchingUsers(true);
      setUserSearchError(null);
      const url = trimmed
        ? `/api/staff/checkin/users?q=${encodeURIComponent(trimmed)}`
        : "/api/staff/checkin/users";

      void requestJson<readonly BookableUserOptionDTO[]>(url, "GET").then(
        (res) => {
          if (cancelled) return;
          setIsSearchingUsers(false);
          if (!res.ok) {
            setUserResults([]);
            setUserSearchError(res.message);
            return;
          }
          setUserResults(res.data);
        }
      );
    }, trimmed ? 250 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [userSearchQuery, selectedUser]);

  // บันทึกร่างฟอร์มลง localStorage ผ่าน lib/checkin/onsite-draft.ts
  React.useEffect(() => {
    if (!hasDraftChanges) {
      onsiteRegistrationDraftStore.clear();
      return;
    }
    onsiteRegistrationDraftStore.write({
      facilityId: facility.facilityId,
      timeSlotId,
      selectedUser,
      usageType,
      playerCount,
      checkinTime,
    });
  }, [
    facility.facilityId,
    timeSlotId,
    selectedUser,
    usageType,
    playerCount,
    checkinTime,
    hasDraftChanges,
  ]);

  const userSuggestions = React.useMemo<readonly GuidedSearchSuggestion[]>(
    () =>
      userResults.map((user) => ({
        id: user.userId,
        title: user.fullName,
        subtitle: `${user.phoneNumber} · @${user.username}`,
        badge: (
          <Badge variant="outline">{ROLE_BADGE_LABELS[user.role]}</Badge>
        ),
      })),
    [userResults]
  );

  const userHints = React.useMemo<readonly string[]>(
    () => userResults.slice(0, 3).map((user) => user.fullName),
    [userResults]
  );

  const slotOccupancies = React.useMemo(
    () =>
      facility.timeSlots.map((slot) => ({
        slot,
        occupancy: computeSlotOccupancy(
          facilityBookings,
          slot.timeSlotId,
          facility.maxPlayers
        ),
      })),
    [facility.timeSlots, facility.maxPlayers, facilityBookings]
  );

  const slotSelectItems = React.useMemo(
    () =>
      slotOccupancies.map(({ slot, occupancy }) => ({
        value: String(slot.timeSlotId),
        label:
          occupancy.remainingPlayers > 0
            ? `${slot.label} · ว่าง ${occupancy.remainingPlayers}/${occupancy.maxPlayers} คน`
            : `${slot.label} · เต็ม (${occupancy.usedPlayers}/${occupancy.maxPlayers} คน)`,
      })),
    [slotOccupancies]
  );

  const selectedOccupancyEntry = React.useMemo(
    () =>
      slotOccupancies.find((entry) => entry.slot.timeSlotId === timeSlotId) ??
      null,
    [slotOccupancies, timeSlotId]
  );

  const selectedOccupancy = selectedOccupancyEntry?.occupancy ?? null;
  const parsedPlayers = usageType === "individual" ? 1 : Number(playerCount);
  const isOverCapacity = Boolean(
    selectedOccupancy &&
      Number.isFinite(parsedPlayers) &&
      parsedPlayers > selectedOccupancy.remainingPlayers
  );

  const nextAvailableSlot = React.useMemo(() => {
    if (!isOverCapacity || !Number.isFinite(parsedPlayers)) return null;
    return findNextAvailableSlot(
      facility.timeSlots,
      facilityBookings,
      parsedPlayers,
      facility.maxPlayers,
      timeSlotId
    );
  }, [
    isOverCapacity,
    facility.timeSlots,
    facilityBookings,
    parsedPlayers,
    facility.maxPlayers,
    timeSlotId,
  ]);

  const handleSelectUserSuggestion = (suggestion: GuidedSearchSuggestion) => {
    const chosen = userResults.find((item) => item.userId === suggestion.id);
    if (!chosen) return;
    setSelectedUser(chosen);
    setUserSearchQuery("");
    setErrors((prev) => ({ ...prev, userId: undefined }));
  };

  const handleUsageTypeChange = (nextType: BookingUsageType) => {
    if (nextType === "group" && !canBookGroup) return;
    setUsageType(nextType);
    setErrors((prev) => ({ ...prev, playerCount: undefined }));
    if (nextType === "individual") {
      setPlayerCount("1");
    } else if (
      Number(playerCount) < 2 ||
      Number(playerCount) > maxGroupPlayers
    ) {
      setPlayerCount(String(Math.min(4, maxGroupPlayers)));
    }
  };

  const handleClearDraft = () => {
    onsiteRegistrationDraftStore.clear();
    setTimeSlotId(defaultSlotId);
    setSelectedUser(null);
    setUserSearchQuery("");
    setUsageType("individual");
    setPlayerCount("1");
    setCheckinTime(formatCurrentThaiTimeInput());
    setRestoredFromDraft(false);
    setErrors({});
    window.requestAnimationFrame(() => {
      userSearchInputRef.current?.focus();
    });
  };

  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors: {
      userId?: string;
      playerCount?: string;
      timeSlotId?: string;
      checkinTime?: string;
    } = {};

    if (!timeSlotId) {
      nextErrors.timeSlotId = "กรุณาเลือกรอบเวลาที่เข้าใช้งาน";
    }
    if (!selectedUser) {
      nextErrors.userId = "กรุณาค้นหาและเลือกผู้ใช้งานจากรายชื่อในระบบ";
    }
    if (usageType === "group") {
      if (!canBookGroup) {
        nextErrors.playerCount =
          "สนามนี้ไม่รองรับการจองแบบกลุ่ม (ความจุต้องมีอย่างน้อย 4 คน)";
      } else if (
        !Number.isInteger(parsedPlayers) ||
        parsedPlayers < 2 ||
        parsedPlayers > maxGroupPlayers
      ) {
        nextErrors.playerCount = `แบบกลุ่มระบุได้ 2 ถึง ${maxGroupPlayers} คน (ไม่เกินครึ่งหนึ่งของความจุสนาม)`;
      }
    }
    if (
      selectedOccupancy &&
      Number.isFinite(parsedPlayers) &&
      parsedPlayers > selectedOccupancy.remainingPlayers
    ) {
      nextErrors.timeSlotId =
        selectedOccupancy.remainingPlayers > 0
          ? `รอบนี้เหลือที่ว่าง ${selectedOccupancy.remainingPlayers} คน ไม่พอสำหรับ ${parsedPlayers} คน`
          : "รอบเวลานี้เต็มแล้ว กรุณาเลือกรอบเวลาอื่น";
    }
    if (!isValidTimeHHMM(checkinTime)) {
      nextErrors.checkinTime = "กรุณาระบุเวลาเช็กอินในรูปแบบ HH:mm ให้ถูกต้อง";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.timeSlotId) {
        timeSlotTriggerRef.current?.focus();
      } else if (nextErrors.userId) {
        userSearchInputRef.current?.focus();
      } else if (nextErrors.playerCount) {
        playersInputRef.current?.focus();
      } else if (nextErrors.checkinTime) {
        timeInputRef.current?.focus();
      }
      return;
    }

    if (!selectedUser) return;

    const succeeded = await onSubmit({
      timeSlotId,
      userId: selectedUser.userId,
      usageType,
      playerCount: parsedPlayers,
      checkinTime: checkinTime.trim(),
    });

    if (succeeded) {
      onsiteRegistrationDraftStore.clear();
      setRestoredFromDraft(false);
    }
  };

  return (
    <form
      id="onsite-registration-form"
      onSubmit={(event) => void handleFormSubmit(event)}
      noValidate
      className="space-y-5"
    >
      {restoredFromDraft ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-blue-950"
        >
          <span className="font-secondary text-xs font-medium">
            กู้คืนข้อมูลที่กรอกค้างไว้แล้ว
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClearDraft}
            className="h-7 px-2 text-xs text-brand-blue hover:bg-blue-100/70"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>ล้างฟอร์ม</span>
          </Button>
        </div>
      ) : null}

      {/* สนามและตัวช่วยล้างร่างฟอร์ม */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3.5 py-2.5">
        <div>
          <p className="font-secondary text-xs text-slate-600">
            สนามที่รับผิดชอบ
          </p>
          <p className="font-primary text-sm font-semibold text-slate-950">
            {facility.facilityName}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="tabular-nums">
            สูงสุด {facility.maxPlayers} คน
          </Badge>
          {hasDraftChanges && !restoredFromDraft ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearDraft}
              className="h-8 px-2 text-xs text-slate-600"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>ล้างฟอร์ม</span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* รอบเวลา + แสดงความจุคงเหลือ */}
      <div className="space-y-1.5">
        <Label htmlFor="onsite-timeslot">รอบเวลาที่เข้าใช้งาน</Label>
        <Select
          value={String(timeSlotId)}
          items={slotSelectItems}
          onValueChange={(nextValue) => {
            if (typeof nextValue === "string") {
              const parsed = Number(nextValue);
              if (!Number.isNaN(parsed)) {
                setTimeSlotId(parsed);
                setErrors((prev) => ({ ...prev, timeSlotId: undefined }));
              }
            }
          }}
        >
          <SelectTrigger
            ref={timeSlotTriggerRef}
            id="onsite-timeslot"
            aria-label="เลือกรอบเวลาที่เข้าใช้งาน"
            aria-invalid={Boolean(errors.timeSlotId)}
            aria-describedby={
              errors.timeSlotId ? "onsite-timeslot-error" : undefined
            }
            className={cn(
              "h-11 w-full px-3.5 text-sm text-slate-900 focus-visible:border-brand-blue focus-visible:bg-white focus-visible:ring-3 focus-visible:ring-brand-blue/20",
              FIELD_SURFACE_CLASS
            )}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="start" className="min-w-[300px]">
            {slotSelectItems.map((slot) => (
              <SelectItem key={slot.value} value={slot.value}>
                {slot.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.timeSlotId ? (
          <p
            id="onsite-timeslot-error"
            className="font-secondary text-xs text-destructive"
          >
            {errors.timeSlotId}
          </p>
        ) : isOverCapacity && selectedOccupancy ? (
          <div
            role="alert"
            className="flex flex-col gap-2 rounded-lg border border-gold-300 bg-gold-50 px-3 py-2.5 text-gold-900"
          >
            <p className="inline-flex items-start gap-1.5 font-secondary text-xs leading-relaxed">
              <AlertCircle
                className="mt-0.5 size-3.5 shrink-0 text-gold-700"
                aria-hidden="true"
              />
              <span>
                รอบนี้เหลือที่ว่าง {selectedOccupancy.remainingPlayers}/
                {selectedOccupancy.maxPlayers} คน ไม่พอสำหรับ {parsedPlayers} คน
              </span>
            </p>
            {nextAvailableSlot ? (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setTimeSlotId(nextAvailableSlot.timeSlotId);
                    setErrors((prev) => ({ ...prev, timeSlotId: undefined }));
                  }}
                  className="h-8 border-gold-300 bg-white text-xs font-medium text-gold-900 hover:bg-gold-100/70"
                >
                  เปลี่ยนไปรอบ {nextAvailableSlot.label}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* ค้นหาและเลือกผู้ใช้งานจริงจากฐานข้อมูลด้วย GuidedSearchInput */}
      <div className="space-y-1.5">
        <Label htmlFor="onsite-user-search">ผู้เข้าใช้งาน (บัญชีในระบบ)</Label>

        {selectedUser ? (
          <div className="flex items-start justify-between gap-3 rounded-lg border border-brand-blue/35 bg-blue-50/45 px-3.5 py-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-primary text-sm font-semibold text-slate-950">
                  {selectedUser.fullName}
                </p>
                <Badge variant="outline">
                  {ROLE_BADGE_LABELS[selectedUser.role]}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-secondary text-xs text-slate-600 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Phone className="size-3 text-slate-500" aria-hidden="true" />
                  <span>{selectedUser.phoneNumber}</span>
                </span>
                <span className="font-primary text-brand-blue">
                  @{selectedUser.username}
                </span>
              </div>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedUser(null);
                setUserSearchQuery("");
                window.requestAnimationFrame(() => {
                  userSearchInputRef.current?.focus();
                });
              }}
              aria-label="เปลี่ยนผู้เข้าใช้งาน"
              className="h-8 shrink-0 px-2 text-xs text-slate-600 hover:bg-white hover:text-slate-950"
            >
              <X className="size-3.5" aria-hidden="true" />
              <span>เปลี่ยน</span>
            </Button>
          </div>
        ) : (
          <div className="space-y-1.5">
            <GuidedSearchInput
              inputRef={userSearchInputRef}
              value={userSearchQuery}
              onChange={(nextValue) => {
                setUserSearchQuery(nextValue);
                if (errors.userId) {
                  setErrors((prev) => ({ ...prev, userId: undefined }));
                }
              }}
              placeholder="พิมพ์ชื่อ เบอร์โทร หรือ username ผู้เข้าใช้งาน"
              ariaLabel="ค้นหาและเลือกผู้เข้าใช้งานจากบัญชีในระบบ"
              hints={userHints}
              hintsTitle={
                isSearchingUsers
                  ? "กำลังค้นหารายชื่อผู้ใช้..."
                  : "รายชื่อผู้ใช้ในระบบ (เฉพาะบัญชีที่ใช้งานอยู่)"
              }
              suggestions={userSuggestions}
              onSelectSuggestion={handleSelectUserSuggestion}
              onSubmitQuery={() => {
                if (userResults.length === 1) {
                  setSelectedUser(userResults[0]!);
                  setUserSearchQuery("");
                  setErrors((prev) => ({ ...prev, userId: undefined }));
                }
              }}
            />

            {userSearchError ? (
              <p className="font-secondary text-xs text-destructive">
                {userSearchError}
              </p>
            ) : (
              <p className="font-secondary text-xs text-slate-500">
                รองรับเฉพาะบัญชีผู้ใช้ทั่วไปและโค้ชที่เปิดใช้งานอยู่ในระบบ
              </p>
            )}
          </div>
        )}

        {errors.userId ? (
          <p className="font-secondary text-xs text-destructive">
            {errors.userId}
          </p>
        ) : null}
      </div>

      {/* ประเภทการใช้งาน + จำนวนผู้เล่น */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <span
            id="onsite-usage-label"
            className="flex items-center gap-2 font-secondary text-sm leading-none font-medium text-slate-800 select-none"
          >
            ประเภทการใช้งาน
          </span>
          <div
            role="group"
            aria-labelledby="onsite-usage-label"
            className="grid grid-cols-2 gap-2"
          >
            <button
              type="button"
              aria-pressed={usageType === "individual"}
              onClick={() => handleUsageTypeChange("individual")}
              className={cn(
                "flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border font-secondary text-sm font-medium transition-colors outline-none focus-visible:border-brand-blue focus-visible:ring-3 focus-visible:ring-brand-blue/25",
                usageType === "individual"
                  ? "border-brand-blue bg-blue-50/75 text-brand-blue"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              )}
            >
              <UserCheck className="size-4" aria-hidden="true" />
              <span>เดี่ยว</span>
            </button>
            <button
              type="button"
              disabled={!canBookGroup}
              aria-pressed={usageType === "group"}
              onClick={() => handleUsageTypeChange("group")}
              className={cn(
                "flex h-11 items-center justify-center gap-1.5 rounded-lg border font-secondary text-sm font-medium transition-colors outline-none focus-visible:border-brand-blue focus-visible:ring-3 focus-visible:ring-brand-blue/25",
                !canBookGroup
                  ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                  : usageType === "group"
                    ? "cursor-pointer border-brand-blue bg-blue-50/75 text-brand-blue"
                    : "cursor-pointer border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              )}
            >
              <Users className="size-4" aria-hidden="true" />
              <span>กลุ่ม</span>
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="onsite-players">จำนวนผู้เข้าใช้ (คน)</Label>
          <Input
            ref={playersInputRef}
            id="onsite-players"
            type="number"
            min={usageType === "individual" ? 1 : 2}
            max={usageType === "individual" ? 1 : maxGroupPlayers}
            value={usageType === "individual" ? "1" : playerCount}
            disabled={usageType === "individual"}
            aria-invalid={Boolean(errors.playerCount)}
            aria-describedby={
              errors.playerCount ? "onsite-players-error" : "onsite-players-hint"
            }
            onChange={(event) => {
              setPlayerCount(event.target.value);
              if (errors.playerCount) {
                setErrors((prev) => ({ ...prev, playerCount: undefined }));
              }
            }}
            className={cn("tabular-nums", FIELD_SURFACE_CLASS)}
          />
          {errors.playerCount ? (
            <p
              id="onsite-players-error"
              className="font-secondary text-xs text-destructive"
            >
              {errors.playerCount}
            </p>
          ) : (
            <p
              id="onsite-players-hint"
              className="font-secondary text-xs text-slate-600 tabular-nums"
            >
              {usageType === "individual"
                ? canBookGroup
                  ? "ใช้งานแบบเดี่ยวกำหนด 1 คน"
                  : "สนามนี้รองรับเฉพาะแบบเดี่ยว 1 คน"
                : `แบบกลุ่มระบุได้ 2–${maxGroupPlayers} คน (ไม่เกินครึ่งหนึ่งของสนาม)`}
            </p>
          )}
        </div>
      </div>

      {/* เวลาเช็กอิน */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="onsite-checkin-time">เวลาเช็กอิน</Label>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => {
              setCheckinTime(formatCurrentThaiTimeInput());
              setErrors((prev) => ({ ...prev, checkinTime: undefined }));
            }}
            className="h-6 px-2 font-secondary text-xs text-brand-blue hover:bg-blue-50"
          >
            เวลาตอนนี้
          </Button>
        </div>
        <div className="relative">
          <Clock
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <Input
            ref={timeInputRef}
            id="onsite-checkin-time"
            type="time"
            value={checkinTime}
            aria-invalid={Boolean(errors.checkinTime)}
            aria-describedby={
              errors.checkinTime ? "onsite-checkin-time-error" : undefined
            }
            onChange={(event) => {
              setCheckinTime(event.target.value);
              if (errors.checkinTime) {
                setErrors((prev) => ({ ...prev, checkinTime: undefined }));
              }
            }}
            className={cn("pl-10 tabular-nums", FIELD_SURFACE_CLASS)}
          />
        </div>
        {errors.checkinTime ? (
          <p
            id="onsite-checkin-time-error"
            className="font-secondary text-xs text-destructive"
          >
            {errors.checkinTime}
          </p>
        ) : null}
      </div>
    </form>
  );
}

export function WalkinRegistrationSheet({
  open,
  facility,
  facilityBookings,
  activeSlotId,
  onClose,
  onSubmit,
}: WalkinRegistrationSheetProps) {
  // แผงเลื่อนด้านข้างสำหรับลงทะเบียนผู้เข้าใช้งานหน้าสนามพร้อมสถานะกำลังบันทึก
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);

  const handleWrappedSubmit = async (
    input: OnsiteRegistrationInput
  ): Promise<boolean> => {
    setIsSubmitting(true);
    try {
      return await onSubmit(input);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SlideOverSheet
      open={open}
      onClose={onClose}
      title="ลงทะเบียนหน้าสนาม"
      description={`เลือกผู้ใช้งานจากระบบเพื่อบันทึกเข้าใช้${facility.facilityName} ระบบจะออกรหัส 6 หลักและเช็กอินให้ทันที`}
      defaultWidth={460}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={isSubmitting}
            onClick={onClose}
            className="h-11"
          >
            ปิดหน้าต่าง
          </Button>
          <Button
            type="submit"
            form="onsite-registration-form"
            variant="primary"
            size="lg"
            disabled={isSubmitting}
            className="h-11 font-semibold"
          >
            <UserPlus className="size-4" aria-hidden="true" />
            <span>
              {isSubmitting ? "กำลังลงทะเบียน..." : "ลงทะเบียนหน้าสนาม"}
            </span>
          </Button>
        </div>
      }
    >
      {open ? (
        <WalkinRegistrationForm
          key={facility.facilityId}
          facility={facility}
          facilityBookings={facilityBookings}
          activeSlotId={activeSlotId}
          isSubmitting={isSubmitting}
          onSubmit={handleWrappedSubmit}
        />
      ) : null}
    </SlideOverSheet>
  );
}
