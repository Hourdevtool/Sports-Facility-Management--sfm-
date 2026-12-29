"use client";

import * as React from "react";
import {
  Archive,
  Clock,
  Plus,
  Sparkles,
  Trash2,
  TriangleAlert,
  Wand2,
} from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { Checkbox } from "@/app/components/ui/checkbox";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import {
  canAddNonOverlappingSlot,
  FACILITY_TIME_PRESETS,
  findInvalidRangeSlotKeys,
  findOverlappingSlotKeys,
  formatSlotDurationThai,
  generateTimeSlots,
  MAX_FACILITY_TIME_SLOTS,
  sortTimeSlots,
  suggestNextTimeSlot,
} from "@/lib/facilities/time-slots";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { FacilityTimeSlotInput } from "@/types/facility";

export interface EditableFacilityTimeSlot {
  readonly clientKey: string;
  readonly id: number | null;
  readonly openTime: string;
  readonly closeTime: string;
  readonly isActive: boolean;
  readonly hasBookings: boolean;
}

export interface FacilityTimeSlotsEditorProps {
  readonly slots: readonly EditableFacilityTimeSlot[];
  readonly onChange: (nextSlots: readonly EditableFacilityTimeSlot[]) => void;
  readonly canEditSchedule?: boolean;
  readonly canToggleStatus?: boolean;
  readonly errorMessage?: string;
}

const DURATION_PRESETS = [30, 60, 90, 120] as const;

const TIME_INPUT_CLASS =
  "h-9 rounded-md border-slate-200/90 bg-white px-2.5 font-primary text-xs font-medium text-slate-900 tabular-nums hover:border-slate-300 focus-visible:border-brand-blue focus-visible:ring-2 focus-visible:ring-brand-blue/15";

let nextKeyCounter = 1;

export function createEditableTimeSlotKey(): string {
  // สร้างคีย์เฉพาะฝั่งไคลเอนต์สำหรับรายการช่วงเวลาที่ยังไม่บันทึก
  const key = `slot-${Date.now()}-${nextKeyCounter}`;
  nextKeyCounter += 1;
  return key;
}

export function toFacilityTimeSlotInputs(
  slots: readonly EditableFacilityTimeSlot[]
): readonly FacilityTimeSlotInput[] {
  // แปลงรายการช่วงเวลาจากฟอร์มให้เป็น payload มาตรฐานสำหรับส่ง API
  return sortTimeSlots(slots).map((slot) => ({
    id: slot.id,
    openTime: slot.openTime,
    closeTime: slot.closeTime,
    isActive: slot.isActive,
  }));
}

export function FacilityTimeSlotsEditor({
  slots,
  onChange,
  canEditSchedule = true,
  canToggleStatus = true,
  errorMessage,
}: FacilityTimeSlotsEditorProps) {
  // ตัวจัดการหลายช่วงเวลาเปิดให้บริการของสนาม รองรับทั้งเพิ่มเอง ปุ่มลัด และตัวช่วยสร้างรอบอัตโนมัติ
  const [generatorOpen, setGeneratorOpen] = React.useState<boolean>(false);
  const [genStartTime, setGenStartTime] = React.useState<string>("06:00");
  const [genEndTime, setGenEndTime] = React.useState<string>("21:00");
  const [genDuration, setGenDuration] = React.useState<number>(60);
  const [genHasBreak, setGenHasBreak] = React.useState<boolean>(true);
  const [genBreakStart, setGenBreakStart] = React.useState<string>("12:00");
  const [genBreakEnd, setGenBreakEnd] = React.useState<string>("13:00");

  const invalidKeys = React.useMemo(
    () => findInvalidRangeSlotKeys(slots),
    [slots]
  );
  const overlapKeys = React.useMemo(
    () => findOverlappingSlotKeys(slots),
    [slots]
  );

  const activeCount = React.useMemo(
    () => slots.filter((slot) => slot.isActive).length,
    [slots]
  );

  const generatedPreview = React.useMemo(
    () =>
      generateTimeSlots({
        startTime: genStartTime,
        endTime: genEndTime,
        durationMinutes: genDuration,
        breakStart: genHasBreak ? genBreakStart : undefined,
        breakEnd: genHasBreak ? genBreakEnd : undefined,
      }),
    [
      genStartTime,
      genEndTime,
      genDuration,
      genHasBreak,
      genBreakStart,
      genBreakEnd,
    ]
  );

  const handleAddManualSlot = () => {
    // เพิ่มช่วงเวลาใหม่ 1 ช่วงโดยคำนวณช่วงที่ยังไม่ซ้อนทับให้อัตโนมัติ
    if (!canEditSchedule || slots.length >= MAX_FACILITY_TIME_SLOTS) return;
    const suggested = suggestNextTimeSlot(slots);
    onChange([
      ...slots,
      {
        clientKey: createEditableTimeSlotKey(),
        id: null,
        openTime: suggested.openTime,
        closeTime: suggested.closeTime,
        isActive: true,
        hasBookings: false,
      },
    ]);
  };

  const handleAddPreset = (openTime: string, closeTime: string) => {
    // เพิ่มช่วงเวลาจากปุ่มลัดช่วงยอดนิยมถ้ายังไม่ซ้อนทับกับรายการที่มีอยู่
    if (!canEditSchedule || slots.length >= MAX_FACILITY_TIME_SLOTS) return;
    if (!canAddNonOverlappingSlot(slots, openTime, closeTime)) {
      notify.info("ช่วงเวลานี้ซ้อนทับกับช่วงที่ตั้งไว้แล้ว");
      return;
    }
    const next = sortTimeSlots([
      ...slots,
      {
        clientKey: createEditableTimeSlotKey(),
        id: null,
        openTime,
        closeTime,
        isActive: true,
        hasBookings: false,
      },
    ]);
    onChange(next);
  };

  const handleApplyGenerator = (mode: "append" | "replace") => {
    // สร้างช่วงเวลาจากตัวช่วยอัตโนมัติแบบเพิ่มต่อหรือแทนที่ทั้งหมด (รอบเก่าที่มีประวัติจองจะถูก Soft-Archive อัตโนมัติเมื่อบันทึก)
    if (!canEditSchedule || generatedPreview.length === 0) return;

    const baseSlots = mode === "replace" ? [] : [...slots];

    const merged: EditableFacilityTimeSlot[] = [...baseSlots];
    let addedCount = 0;

    for (const candidate of generatedPreview) {
      if (merged.length >= MAX_FACILITY_TIME_SLOTS) break;
      if (
        !canAddNonOverlappingSlot(
          merged,
          candidate.openTime,
          candidate.closeTime
        )
      ) {
        continue;
      }
      merged.push({
        clientKey: createEditableTimeSlotKey(),
        id: null,
        openTime: candidate.openTime,
        closeTime: candidate.closeTime,
        isActive: true,
        hasBookings: false,
      });
      addedCount += 1;
    }

    if (addedCount === 0) {
      notify.warning("ไม่มีช่วงเวลาใหม่ที่เพิ่มได้โดยไม่ซ้อนทับกับช่วงที่มีอยู่");
      return;
    }

    onChange(sortTimeSlots(merged));
    setGeneratorOpen(false);
    notify.success(`สร้างช่วงเวลาเพิ่ม ${addedCount} ช่วงเรียบร้อยแล้ว`);
  };

  const handleUpdateSlotField = (
    clientKey: string,
    patch: Partial<
      Pick<EditableFacilityTimeSlot, "openTime" | "closeTime" | "isActive">
    >
  ) => {
    // อัปเดตค่าเวลาหรือสถานะเปิด/ปิดของช่วงเวลาที่ระบุ
    onChange(
      slots.map((slot) =>
        slot.clientKey === clientKey ? { ...slot, ...patch } : slot
      )
    );
  };

  const handleDeleteSlot = (slot: EditableFacilityTimeSlot) => {
    // นำช่วงเวลาออกจากตารางปัจจุบันโดยคงเหลืออย่างน้อย 1 ช่วง (หากมีประวัติการจอง ระบบจะเก็บเข้าคลังประวัติอัตโนมัติเมื่อบันทึก)
    if (!canEditSchedule || slots.length <= 1) return;
    onChange(slots.filter((item) => item.clientKey !== slot.clientKey));
  };

  const handleSortAll = () => {
    // จัดเรียงช่วงเวลาทั้งหมดตามลำดับเวลาเปิด
    onChange(sortTimeSlots(slots));
  };

  const bookedCount = slots.filter((slot) => slot.hasBookings).length;

  return (
    <div className="space-y-3">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Label className="font-secondary text-xs font-medium text-slate-700">
            ช่วงเวลาเปิดให้บริการ <span className="text-destructive">*</span>
          </Label>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-secondary text-xs font-medium text-slate-600 tabular-nums">
            เปิด {activeCount} / {slots.length} ช่วง
          </span>
        </div>

        {canEditSchedule ? (
          <div className="flex items-center gap-1.5">
            {slots.length > 1 ? (
              <button
                type="button"
                onClick={handleSortAll}
                className="inline-flex h-7 cursor-pointer items-center rounded-md border border-slate-200 bg-white px-2 font-secondary text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              >
                เรียงเวลา
              </button>
            ) : null}
            <button
              type="button"
              aria-expanded={generatorOpen}
              onClick={() => setGeneratorOpen((prev) => !prev)}
              className={cn(
                "inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2.5 font-secondary text-xs font-medium transition-colors",
                generatorOpen
                  ? "border-brand-blue bg-blue-50 text-brand-blue"
                  : "border-blue-200/80 bg-blue-50/50 text-brand-blue hover:bg-blue-50"
              )}
            >
              <Wand2 className="size-3" aria-hidden="true" />
              <span>ตัวช่วยสร้างรอบ</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* Quick Presets */}
      {canEditSchedule ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-secondary text-xs text-slate-400">
            เพิ่มด่วน:
          </span>
          {FACILITY_TIME_PRESETS.map((preset) => {
            const canAdd =
              slots.length < MAX_FACILITY_TIME_SLOTS &&
              canAddNonOverlappingSlot(slots, preset.openTime, preset.closeTime);
            return (
              <button
                key={preset.id}
                type="button"
                disabled={!canAdd}
                title={
                  canAdd
                    ? `เพิ่ม${preset.label} (${preset.openTime}–${preset.closeTime})`
                    : "ช่วงเวลานี้ซ้อนทับกับช่วงที่ตั้งไว้แล้ว"
                }
                onClick={() =>
                  handleAddPreset(preset.openTime, preset.closeTime)
                }
                className={cn(
                  "inline-flex items-center gap-1 rounded-md border px-2 py-1 font-secondary text-xs transition-colors tabular-nums",
                  canAdd
                    ? "cursor-pointer border-slate-200 bg-white text-slate-700 hover:border-brand-blue/50 hover:bg-blue-50/50 hover:text-brand-blue"
                    : "cursor-not-allowed border-slate-200/70 bg-slate-50 text-slate-400"
                )}
              >
                <Plus className="size-3" aria-hidden="true" />
                <span>
                  {preset.label} {preset.openTime}–{preset.closeTime}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Auto-Slot Generator Inline Panel */}
      {canEditSchedule && generatorOpen ? (
        <div className="space-y-3 rounded-lg border border-blue-200/80 bg-slate-50/80 p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-primary text-xs font-semibold text-slate-900">
                สร้างรอบเวลาอัตโนมัติ
              </p>
              <p className="mt-0.5 font-secondary text-xs text-slate-500">
                แบ่งช่วงเวลาหลักเป็นรอบเท่าๆ กัน พร้อมเว้นช่วงพักได้
              </p>
            </div>
            <Sparkles
              className="size-4 shrink-0 text-brand-blue"
              aria-hidden="true"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <Label
                htmlFor="slot-gen-start"
                className="font-secondary text-xs text-slate-600"
              >
                ตั้งแต่เวลา
              </Label>
              <Input
                id="slot-gen-start"
                type="time"
                value={genStartTime}
                onChange={(e) => setGenStartTime(e.target.value)}
                className={TIME_INPUT_CLASS}
              />
            </div>
            <div className="space-y-1">
              <Label
                htmlFor="slot-gen-end"
                className="font-secondary text-xs text-slate-600"
              >
                ถึงเวลา
              </Label>
              <Input
                id="slot-gen-end"
                type="time"
                value={genEndTime}
                onChange={(e) => setGenEndTime(e.target.value)}
                className={TIME_INPUT_CLASS}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block font-secondary text-xs text-slate-600">
              ความยาวต่อรอบ
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {DURATION_PRESETS.map((mins) => {
                const active = genDuration === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setGenDuration(mins)}
                    className={cn(
                      "h-8 cursor-pointer rounded-md border font-secondary text-xs transition-colors tabular-nums",
                      active
                        ? "border-brand-blue bg-blue-50 font-semibold text-brand-blue"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                    )}
                  >
                    {mins} นาที
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-200/80 pt-2.5">
            <label className="inline-flex cursor-pointer items-center gap-2 font-secondary text-xs text-slate-700">
              <Checkbox
                checked={genHasBreak}
                onCheckedChange={(checked) => setGenHasBreak(Boolean(checked))}
              />
              <span>เว้นช่วงพักระหว่างวัน (ไม่เปิดให้จอง)</span>
            </label>

            {genHasBreak ? (
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <Input
                  type="time"
                  aria-label="เริ่มพัก"
                  value={genBreakStart}
                  onChange={(e) => setGenBreakStart(e.target.value)}
                  className={TIME_INPUT_CLASS}
                />
                <span className="font-secondary text-xs text-slate-400">
                  ถึง
                </span>
                <Input
                  type="time"
                  aria-label="สิ้นสุดพัก"
                  value={genBreakEnd}
                  onChange={(e) => setGenBreakEnd(e.target.value)}
                  className={TIME_INPUT_CLASS}
                />
              </div>
            ) : null}
          </div>

          <div className="flex flex-col gap-2 border-t border-slate-200/80 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-secondary text-xs text-slate-600 tabular-nums">
              {generatedPreview.length > 0 ? (
                <>
                  ตัวอย่าง: ได้{" "}
                  <span className="font-primary font-semibold text-slate-900">
                    {generatedPreview.length} รอบ
                  </span>{" "}
                  ({generatedPreview[0]?.openTime}–
                  {generatedPreview[generatedPreview.length - 1]?.closeTime})
                </>
              ) : (
                <span className="text-destructive">
                  กรุณากำหนดเวลาสิ้นสุดให้หลังเวลาเริ่มต้น
                </span>
              )}
            </p>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={generatedPreview.length === 0}
                onClick={() => handleApplyGenerator("append")}
                className="h-8 rounded-md border-slate-200 bg-white px-2.5 text-xs text-slate-700"
              >
                เพิ่มต่อจากเดิม
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={generatedPreview.length === 0}
                onClick={() => handleApplyGenerator("replace")}
                className="h-8 rounded-md px-3 text-xs"
              >
                {bookedCount > 0 ? "ใช้ชุดรอบใหม่ (เก็บรอบเก่าไว้)" : "ใช้ชุดรอบนี้แทน"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Slots List */}
      <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200/90 bg-white">
        {slots.map((slot, index) => {
          const isInvalidRange = invalidKeys.has(slot.clientKey);
          const isOverlap = overlapKeys.has(slot.clientKey);
          const hasRowError = isInvalidRange || isOverlap;
          const durationLabel = formatSlotDurationThai(
            slot.openTime,
            slot.closeTime
          );
          const canDelete = canEditSchedule && slots.length > 1;

          return (
            <div
              key={slot.clientKey}
              className={cn(
                "space-y-2 px-3 py-2.5 transition-colors",
                hasRowError
                  ? "bg-red-50/45"
                  : !slot.isActive
                    ? "bg-slate-50/70"
                    : "bg-white"
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                {/* Slot index */}
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded bg-slate-100 px-1.5 font-primary text-xs font-semibold text-slate-600 tabular-nums">
                  {index + 1}
                </span>

                {/* Time Range Inputs */}
                <div className="grid min-w-0 flex-1 grid-cols-[1fr_auto_1fr] items-center gap-1.5">
                  <div className="relative">
                    <Clock
                      className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <Input
                      type="time"
                      aria-label={`เวลาเปิดช่วงที่ ${index + 1}`}
                      value={slot.openTime}
                      disabled={!canEditSchedule}
                      aria-invalid={hasRowError}
                      onChange={(e) =>
                        handleUpdateSlotField(slot.clientKey, {
                          openTime: e.target.value,
                        })
                      }
                      className={cn(TIME_INPUT_CLASS, "pl-7")}
                    />
                  </div>
                  <span className="font-secondary text-xs text-slate-400">
                    –
                  </span>
                  <Input
                    type="time"
                    aria-label={`เวลาปิดช่วงที่ ${index + 1}`}
                    value={slot.closeTime}
                    disabled={!canEditSchedule}
                    aria-invalid={hasRowError}
                    onChange={(e) =>
                      handleUpdateSlotField(slot.clientKey, {
                        closeTime: e.target.value,
                      })
                    }
                    className={TIME_INPUT_CLASS}
                  />
                </div>

                {/* Duration pill */}
                {durationLabel ? (
                  <span className="hidden rounded bg-slate-100/90 px-1.5 py-0.5 font-secondary text-xs text-slate-500 tabular-nums sm:inline-block">
                    {durationLabel}
                  </span>
                ) : null}

                {/* Status switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={slot.isActive}
                  disabled={!canToggleStatus}
                  aria-label={`${slot.isActive ? "ปิดชั่วคราว" : "เปิดใช้"}ช่วงเวลาที่ ${index + 1}`}
                  onClick={() =>
                    handleUpdateSlotField(slot.clientKey, {
                      isActive: !slot.isActive,
                    })
                  }
                  className={cn(
                    "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2 font-secondary text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                    slot.isActive
                      ? "border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100/70"
                      : "border-slate-200 bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 rounded-full",
                      slot.isActive ? "bg-emerald-500" : "bg-slate-400"
                    )}
                  />
                  <span>{slot.isActive ? "เปิดรับจอง" : "ปิดชั่วคราว"}</span>
                </button>

                {/* Remove / Archive action */}
                {canEditSchedule ? (
                  <button
                    type="button"
                    disabled={!canDelete}
                    onClick={() => handleDeleteSlot(slot)}
                    title={
                      slots.length <= 1
                        ? "ต้องมีอย่างน้อย 1 ช่วงเวลา"
                        : slot.hasBookings
                          ? "นำออกจากตารางปัจจุบัน (ระบบจะเก็บรอบเดิมไว้ในประวัติการจอง)"
                          : `ลบช่วงเวลาที่ ${index + 1}`
                    }
                    aria-label={
                      slot.hasBookings
                        ? `เก็บช่วงเวลาที่ ${index + 1} เข้าคลังประวัติ`
                        : `ลบช่วงเวลาที่ ${index + 1}`
                    }
                    className={cn(
                      "inline-flex size-8 cursor-pointer items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent",
                      slot.hasBookings
                        ? "border border-gold-300 bg-gold-50 text-gold-800 hover:bg-gold-100"
                        : "text-slate-400 hover:bg-red-50 hover:text-destructive disabled:hover:text-slate-400"
                    )}
                  >
                    {slot.hasBookings ? (
                      <Archive className="size-3.5" aria-hidden="true" />
                    ) : (
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    )}
                  </button>
                ) : null}
              </div>

              {isInvalidRange ? (
                <p className="flex items-center gap-1.5 pl-8 font-secondary text-xs text-destructive">
                  <TriangleAlert className="size-3 shrink-0" aria-hidden="true" />
                  <span>เวลาปิดต้องอยู่หลังเวลาเปิด</span>
                </p>
              ) : isOverlap ? (
                <p className="flex items-center gap-1.5 pl-8 font-secondary text-xs text-destructive">
                  <TriangleAlert className="size-3 shrink-0" aria-hidden="true" />
                  <span>ช่วงเวลานี้ซ้อนทับกับช่วงอื่น กรุณาปรับไม่ให้ชนกัน</span>
                </p>
              ) : slot.hasBookings ? (
                <p className="pl-8 font-secondary text-xs text-gold-800">
                  ช่วงนี้มีประวัติการจองเชื่อมอยู่ — หากปรับเวลาหรือนำออก ระบบจะเก็บรอบเดิมไว้ในประวัติโดยไม่กระทบคิวจองเก่า
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Add Manual Slot Button */}
      {canEditSchedule ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={slots.length >= MAX_FACILITY_TIME_SLOTS}
          onClick={handleAddManualSlot}
          className="h-9 w-full rounded-lg border-dashed border-slate-300 bg-white font-secondary text-xs font-medium text-slate-700 hover:border-brand-blue hover:bg-blue-50/40 hover:text-brand-blue"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          <span>
            เพิ่มช่วงเวลา ({slots.length}/{MAX_FACILITY_TIME_SLOTS})
          </span>
        </Button>
      ) : null}

      {errorMessage ? (
        <p className="font-secondary text-xs text-destructive">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
