"use client";

import * as React from "react";
import {
  AlertCircle,
  Clock,
  RotateCcw,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";

import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/Button";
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
import {
  computeSlotOccupancy,
  formatCurrentThaiTimeInput,
} from "@/lib/checkin/helpers";
import { onsiteRegistrationDraftStore } from "@/lib/checkin/onsite-draft";
import { cn } from "@/lib/utils";
import type {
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
  readonly onSubmit: (input: OnsiteRegistrationInput) => void;
}

interface FormErrors {
  readonly fullName?: string;
  readonly phoneNumber?: string;
  readonly playerCount?: string;
  readonly timeSlotId?: string;
}

interface WalkinRegistrationFormProps {
  readonly facility: StaffAssignedFacility;
  readonly facilityBookings: readonly StaffBookingItem[];
  readonly activeSlotId: number | null;
  readonly onClose: () => void;
  readonly onSubmit: (input: OnsiteRegistrationInput) => void;
}

function WalkinRegistrationForm({
  facility,
  facilityBookings,
  activeSlotId,
  onClose,
  onSubmit,
}: WalkinRegistrationFormProps) {
  // ฟอร์มลงทะเบียนหน้าสนามพร้อมบันทึก Draft อัตโนมัติ แสดงความจุต่อรอบ และเชื่อม ARIA error ครบถ้วน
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
  const [fullName, setFullName] = React.useState<string>(
    initialDraft?.fullName ?? ""
  );
  const [phoneNumber, setPhoneNumber] = React.useState<string>(
    initialDraft?.phoneNumber ?? ""
  );
  const [usageType, setUsageType] = React.useState<BookingUsageType>(
    initialDraft?.usageType ?? "individual"
  );
  const [playerCount, setPlayerCount] = React.useState<string>(
    initialDraft?.usageType === "group"
      ? initialDraft.playerCount
      : initialDraft?.usageType === "individual"
        ? "1"
        : "1"
  );
  const [checkinTime, setCheckinTime] = React.useState<string>(
    () => initialDraft?.checkinTime || formatCurrentThaiTimeInput()
  );
  const [note, setNote] = React.useState<string>(initialDraft?.note ?? "");
  const [errors, setErrors] = React.useState<FormErrors>({});

  const fullNameInputRef = React.useRef<HTMLInputElement | null>(null);
  const phoneInputRef = React.useRef<HTMLInputElement | null>(null);
  const playersInputRef = React.useRef<HTMLInputElement | null>(null);

  const hasTypedContent =
    fullName.trim().length > 0 ||
    phoneNumber.trim().length > 0 ||
    note.trim().length > 0;

  // บันทึกร่างข้อมูลลง localStorage ผ่าน lib/checkin/onsite-draft.ts กันเผลอแตะปิดหน้าต่างแล้วข้อมูลหาย
  React.useEffect(() => {
    if (!hasTypedContent) {
      onsiteRegistrationDraftStore.clear();
      return;
    }
    onsiteRegistrationDraftStore.write({
      facilityId: facility.facilityId,
      timeSlotId,
      fullName,
      phoneNumber,
      usageType,
      playerCount,
      checkinTime,
      note,
    });
  }, [
    facility.facilityId,
    timeSlotId,
    fullName,
    phoneNumber,
    usageType,
    playerCount,
    checkinTime,
    note,
    hasTypedContent,
  ]);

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

  const selectedOccupancy = React.useMemo(
    () =>
      slotOccupancies.find((entry) => entry.slot.timeSlotId === timeSlotId)
        ?.occupancy ?? null,
    [slotOccupancies, timeSlotId]
  );

  const handleUsageTypeChange = (nextType: BookingUsageType) => {
    // สลับประเภทระหว่างเดี่ยว (1 คนคงที่) และกลุ่ม (ตั้งแต่ 2 คนขึ้นไป)
    setUsageType(nextType);
    setErrors((prev) => ({ ...prev, playerCount: undefined }));
    if (nextType === "individual") {
      setPlayerCount("1");
    } else if (Number(playerCount) < 2) {
      setPlayerCount(String(Math.min(4, Math.max(2, facility.maxPlayers))));
    }
  };

  const handleClearDraft = () => {
    // ล้างค่าในฟอร์มและลบ Draft ที่บันทึกไว้
    onsiteRegistrationDraftStore.clear();
    setTimeSlotId(defaultSlotId);
    setFullName("");
    setPhoneNumber("");
    setUsageType("individual");
    setPlayerCount("1");
    setCheckinTime(formatCurrentThaiTimeInput());
    setNote("");
    setErrors({});
    fullNameInputRef.current?.focus();
  };

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    // ตรวจสอบความถูกต้องของข้อมูลและเลื่อนโฟกัสไปยังช่องแรกที่ไม่ผ่าน
    event.preventDefault();
    const nextErrors: {
      fullName?: string;
      phoneNumber?: string;
      playerCount?: string;
      timeSlotId?: string;
    } = {};

    const trimmedName = fullName.trim();
    const digitsPhone = phoneNumber.replaceAll(/\D/g, "");
    const parsedPlayers = usageType === "individual" ? 1 : Number(playerCount);

    if (trimmedName.length < 2) {
      nextErrors.fullName = "กรุณาระบุชื่อ - นามสกุลผู้เข้าใช้งาน";
    }
    if (digitsPhone.length < 9 || digitsPhone.length > 10) {
      nextErrors.phoneNumber = "กรุณาระบุเบอร์โทรศัพท์ 9–10 หลักให้ถูกต้อง";
    }
    if (!timeSlotId) {
      nextErrors.timeSlotId = "กรุณาเลือกรอบเวลาที่เข้าใช้งาน";
    }
    if (usageType === "group") {
      if (
        !Number.isInteger(parsedPlayers) ||
        parsedPlayers < 2 ||
        parsedPlayers > facility.maxPlayers
      ) {
        nextErrors.playerCount = `แบบกลุ่มต้องมีผู้เข้าใช้ 2 ถึง ${facility.maxPlayers} คน`;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.fullName) {
        fullNameInputRef.current?.focus();
      } else if (nextErrors.phoneNumber) {
        phoneInputRef.current?.focus();
      } else if (nextErrors.playerCount) {
        playersInputRef.current?.focus();
      }
      return;
    }

    onsiteRegistrationDraftStore.clear();
    onSubmit({
      timeSlotId,
      fullName: trimmedName,
      phoneNumber: phoneNumber.trim(),
      usageType,
      playerCount: parsedPlayers,
      checkinTime: checkinTime.trim() || formatCurrentThaiTimeInput(),
      note: note.trim(),
    });
  };

  return (
    <form onSubmit={handleFormSubmit} noValidate className="space-y-5">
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
          {hasTypedContent ? (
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
            id="onsite-timeslot"
            aria-label="เลือกรอบเวลาที่เข้าใช้งาน"
            aria-describedby={
              errors.timeSlotId ? "onsite-timeslot-error" : undefined
            }
            className="h-11 w-full rounded-[12px] border-slate-200/80 bg-slate-100/85 px-3.5 text-sm text-slate-900 hover:bg-white focus-visible:border-brand-blue focus-visible:bg-white focus-visible:ring-3 focus-visible:ring-brand-blue/20"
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
        ) : selectedOccupancy && selectedOccupancy.remainingPlayers === 0 ? (
          <p className="inline-flex items-center gap-1.5 font-secondary text-xs text-gold-900">
            <AlertCircle
              className="size-3.5 shrink-0 text-gold-700"
              aria-hidden="true"
            />
            <span>
              รอบเวลานี้มีผู้ใช้งานเต็มความจุแล้ว (
              {selectedOccupancy.usedPlayers}/{selectedOccupancy.maxPlayers} คน)
            </span>
          </p>
        ) : null}
      </div>

      {/* ชื่อ - นามสกุล */}
      <div className="space-y-1.5">
        <Label htmlFor="onsite-fullname">ชื่อ - นามสกุล</Label>
        <Input
          ref={fullNameInputRef}
          id="onsite-fullname"
          type="text"
          placeholder="เช่น สมชาย ใจดี"
          value={fullName}
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby={
            errors.fullName ? "onsite-fullname-error" : undefined
          }
          onChange={(event) => {
            setFullName(event.target.value);
            if (errors.fullName) {
              setErrors((prev) => ({ ...prev, fullName: undefined }));
            }
          }}
        />
        {errors.fullName ? (
          <p
            id="onsite-fullname-error"
            className="font-secondary text-xs text-destructive"
          >
            {errors.fullName}
          </p>
        ) : null}
      </div>

      {/* เบอร์โทรศัพท์ */}
      <div className="space-y-1.5">
        <Label htmlFor="onsite-phone">เบอร์โทรศัพท์</Label>
        <Input
          ref={phoneInputRef}
          id="onsite-phone"
          type="tel"
          inputMode="tel"
          placeholder="เช่น 081-234-5678"
          value={phoneNumber}
          aria-invalid={Boolean(errors.phoneNumber)}
          aria-describedby={
            errors.phoneNumber ? "onsite-phone-error" : undefined
          }
          onChange={(event) => {
            setPhoneNumber(event.target.value);
            if (errors.phoneNumber) {
              setErrors((prev) => ({ ...prev, phoneNumber: undefined }));
            }
          }}
        />
        {errors.phoneNumber ? (
          <p
            id="onsite-phone-error"
            className="font-secondary text-xs text-destructive"
          >
            {errors.phoneNumber}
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
                "flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border font-secondary text-sm font-medium transition-colors outline-none focus-visible:border-brand-blue focus-visible:ring-3 focus-visible:ring-brand-blue/25",
                usageType === "individual"
                  ? "border-brand-blue bg-blue-50/75 text-brand-blue"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              )}
            >
              <UserCheck className="size-4" aria-hidden="true" />
              <span>เดี่ยว</span>
            </button>
            <button
              type="button"
              aria-pressed={usageType === "group"}
              onClick={() => handleUsageTypeChange("group")}
              className={cn(
                "flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border font-secondary text-sm font-medium transition-colors outline-none focus-visible:border-brand-blue focus-visible:ring-3 focus-visible:ring-brand-blue/25",
                usageType === "group"
                  ? "border-brand-blue bg-blue-50/75 text-brand-blue"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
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
            max={usageType === "individual" ? 1 : facility.maxPlayers}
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
            className="tabular-nums"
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
                ? "ใช้งานแบบเดี่ยวกำหนด 1 คน"
                : `แบบกลุ่มระบุได้ 2–${facility.maxPlayers} คน`}
            </p>
          )}
        </div>
      </div>

      {/* เวลาเช็กอิน */}
      <div className="space-y-1.5">
        <Label htmlFor="onsite-checkin-time">เวลาเช็กอิน</Label>
        <div className="relative">
          <Clock
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <Input
            id="onsite-checkin-time"
            type="time"
            value={checkinTime}
            onChange={(event) => setCheckinTime(event.target.value)}
            className="pl-10 tabular-nums"
          />
        </div>
      </div>

      {/* หมายเหตุ */}
      <div className="space-y-1.5">
        <Label htmlFor="onsite-note">หมายเหตุเพิ่มเติม (ถ้ามี)</Label>
        <Input
          id="onsite-note"
          type="text"
          placeholder="เช่น ยืมอุปกรณ์กีฬา หรือหมายเหตุหน้าสนาม"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>

      <div className="flex flex-col-reverse gap-2.5 border-t border-slate-200/80 pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={onClose}
          className="h-11"
        >
          ปิดหน้าต่าง
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="h-11 font-semibold"
        >
          <UserPlus className="size-4" aria-hidden="true" />
          <span>ลงทะเบียนหน้าสนาม</span>
        </Button>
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
  // แผงเลื่อนด้านข้างสำหรับลงทะเบียนผู้เข้าใช้งานหน้าสนาม
  return (
    <SlideOverSheet
      open={open}
      onClose={onClose}
      title="ลงทะเบียนหน้าสนาม"
      description={`บันทึกข้อมูลผู้ที่มาใช้${facility.facilityName}หน้างานโดยไม่ได้จองล่วงหน้า ระบบจะเช็กอินให้ทันที`}
      defaultWidth={460}
    >
      {open ? (
        <WalkinRegistrationForm
          key={facility.facilityId}
          facility={facility}
          facilityBookings={facilityBookings}
          activeSlotId={activeSlotId}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      ) : null}
    </SlideOverSheet>
  );
}
