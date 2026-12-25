import type { FacilityTimeSlotDTO } from "@/types/facility";

export const FACILITY_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const MAX_FACILITY_TIME_SLOTS = 48;

export interface FacilityTimePreset {
  readonly id: string;
  readonly label: string;
  readonly openTime: string;
  readonly closeTime: string;
}

export const FACILITY_TIME_PRESETS: readonly FacilityTimePreset[] = [
  { id: "morning", label: "รอบเช้า", openTime: "06:00", closeTime: "12:00" },
  { id: "afternoon", label: "รอบบ่าย", openTime: "13:00", closeTime: "17:00" },
  { id: "evening", label: "รอบเย็น", openTime: "17:00", closeTime: "21:00" },
] as const;

export interface GeneratedTimeRange {
  readonly openTime: string;
  readonly closeTime: string;
}

export interface GenerateTimeSlotsOptions {
  readonly startTime: string;
  readonly endTime: string;
  readonly durationMinutes: number;
  readonly breakStart?: string;
  readonly breakEnd?: string;
}

export interface FacilityTimeSummary {
  readonly activeCount: number;
  readonly totalCount: number;
  readonly spanLabel: string | null;
}

export function parseTimeToMinutes(hhmm: string): number | null {
  // แปลงข้อความเวลา HH:MM เป็นจำนวนนาทีนับจากเที่ยงคืน
  const match = FACILITY_TIME_PATTERN.exec(hhmm.trim());
  if (!match) return null;
  const hours = Number.parseInt(match[1] ?? "0", 10);
  const minutes = Number.parseInt(match[2] ?? "0", 10);
  return hours * 60 + minutes;
}

export function formatMinutesToHHMM(totalMinutes: number): string {
  // แปลงจำนวนนาที (0–1439) กลับเป็นข้อความ HH:MM
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function formatSlotDurationThai(
  openTime: string,
  closeTime: string
): string | null {
  // คำนวณความยาวของช่วงเวลาเป็นภาษาไทยอ่านง่าย เช่น 1 ชม. 30 นาที
  const start = parseTimeToMinutes(openTime);
  const end = parseTimeToMinutes(closeTime);
  if (start === null || end === null || end <= start) return null;

  const diff = end - start;
  const hours = Math.floor(diff / 60);
  const minutes = diff % 60;

  if (hours > 0 && minutes > 0) {
    return `${hours} ชม. ${minutes} นาที`;
  }
  if (hours > 0) {
    return `${hours} ชม.`;
  }
  return `${minutes} นาที`;
}

export function sortTimeSlots<
  T extends { readonly openTime: string; readonly closeTime: string },
>(slots: readonly T[]): T[] {
  // เรียงลำดับช่วงเวลาตามเวลาเปิดแล้วตามเวลาปิด
  return [...slots].sort((a, b) => {
    const openCmp = a.openTime.localeCompare(b.openTime);
    if (openCmp !== 0) return openCmp;
    return a.closeTime.localeCompare(b.closeTime);
  });
}

export function findInvalidRangeSlotKeys<
  T extends {
    readonly clientKey: string;
    readonly openTime: string;
    readonly closeTime: string;
  },
>(slots: readonly T[]): ReadonlySet<string> {
  // ค้นหารหัสช่วงเวลาที่มีรูปแบบเวลาไม่ถูกต้องหรือเวลาปิดไม่มากกว่าเวลาเปิด
  const invalid = new Set<string>();
  for (const slot of slots) {
    const start = parseTimeToMinutes(slot.openTime);
    const end = parseTimeToMinutes(slot.closeTime);
    if (start === null || end === null || end <= start) {
      invalid.add(slot.clientKey);
    }
  }
  return invalid;
}

export function findOverlappingSlotKeys<
  T extends {
    readonly clientKey: string;
    readonly openTime: string;
    readonly closeTime: string;
  },
>(slots: readonly T[]): ReadonlySet<string> {
  // ค้นหารหัสช่วงเวลาที่ซ้อนทับกัน (อนุญาตให้ต่อเวลาชนขอบ เช่น 08:00-09:00 และ 09:00-10:00)
  const validItems: {
    readonly key: string;
    readonly start: number;
    readonly end: number;
  }[] = [];

  for (const slot of slots) {
    const start = parseTimeToMinutes(slot.openTime);
    const end = parseTimeToMinutes(slot.closeTime);
    if (start === null || end === null || end <= start) continue;
    validItems.push({ key: slot.clientKey, start, end });
  }

  validItems.sort((a, b) =>
    a.start !== b.start ? a.start - b.start : a.end - b.end
  );

  const overlapping = new Set<string>();
  for (let i = 0; i < validItems.length; i += 1) {
    const current = validItems[i]!;
    for (let j = i + 1; j < validItems.length; j += 1) {
      const next = validItems[j]!;
      if (next.start < current.end) {
        overlapping.add(current.key);
        overlapping.add(next.key);
      } else {
        break;
      }
    }
  }

  return overlapping;
}

export function hasAnyTimeSlotOverlap(
  slots: readonly { readonly openTime: string; readonly closeTime: string }[]
): boolean {
  // ตรวจอย่างรวดเร็วว่ามีช่วงเวลาซ้อนทับกันหรือไม่สำหรับฝั่งเซิร์ฟเวอร์
  const sorted = sortTimeSlots(slots);
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1]!;
    const curr = sorted[i]!;
    if (curr.openTime < prev.closeTime) {
      return true;
    }
  }
  return false;
}

export function rangesOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  // ตรวจว่าช่วงนาที [aStart, aEnd) และ [bStart, bEnd) ทับซ้อนกันหรือไม่
  return aStart < bEnd && bStart < aEnd;
}

export function generateTimeSlots(
  options: GenerateTimeSlotsOptions
): readonly GeneratedTimeRange[] {
  // สร้างรายการช่วงเวลาย่อยอัตโนมัติตามช่วงเวลาหลัก ระยะเวลาต่อรอบ และช่วงพัก (ถ้ามี)
  const start = parseTimeToMinutes(options.startTime);
  const end = parseTimeToMinutes(options.endTime);
  const duration = Math.round(options.durationMinutes);

  if (
    start === null ||
    end === null ||
    end <= start ||
    !Number.isFinite(duration) ||
    duration < 15
  ) {
    return [];
  }

  const breakStart = options.breakStart
    ? parseTimeToMinutes(options.breakStart)
    : null;
  const breakEnd = options.breakEnd
    ? parseTimeToMinutes(options.breakEnd)
    : null;
  const hasValidBreak =
    breakStart !== null && breakEnd !== null && breakEnd > breakStart;

  const generated: GeneratedTimeRange[] = [];
  let cursor = start;

  while (
    cursor + duration <= end &&
    generated.length < MAX_FACILITY_TIME_SLOTS
  ) {
    const nextEnd = cursor + duration;

    if (
      hasValidBreak &&
      breakStart !== null &&
      breakEnd !== null &&
      rangesOverlap(cursor, nextEnd, breakStart, breakEnd)
    ) {
      // กระโดดข้ามไปเริ่มทันทีหลังหมดเวลาพัก เพื่อไม่ให้เสียจังหวะรอบถัดไป
      cursor = Math.max(cursor + 1, breakEnd);
      continue;
    }

    generated.push({
      openTime: formatMinutesToHHMM(cursor),
      closeTime: formatMinutesToHHMM(nextEnd),
    });
    cursor = nextEnd;
  }

  return generated;
}

export function canAddNonOverlappingSlot(
  existingSlots: readonly {
    readonly openTime: string;
    readonly closeTime: string;
  }[],
  candidateOpenTime: string,
  candidateCloseTime: string
): boolean {
  // ตรวจว่าช่วงเวลาที่ต้องการเพิ่มซ้อนทับกับรายการเดิมหรือไม่
  const cStart = parseTimeToMinutes(candidateOpenTime);
  const cEnd = parseTimeToMinutes(candidateCloseTime);
  if (cStart === null || cEnd === null || cEnd <= cStart) return false;

  for (const slot of existingSlots) {
    const sStart = parseTimeToMinutes(slot.openTime);
    const sEnd = parseTimeToMinutes(slot.closeTime);
    if (sStart === null || sEnd === null || sEnd <= sStart) continue;
    if (rangesOverlap(cStart, cEnd, sStart, sEnd)) {
      return false;
    }
  }
  return true;
}

export function suggestNextTimeSlot(
  existingSlots: readonly {
    readonly openTime: string;
    readonly closeTime: string;
  }[]
): GeneratedTimeRange {
  // แนะนำช่วงเวลาถัดไปที่ไม่ซ้อนทับเมื่อผู้ใช้กดเพิ่มช่วงเวลาใหม่
  if (existingSlots.length === 0) {
    return { openTime: "06:00", closeTime: "12:00" };
  }

  const parsed = existingSlots
    .map((slot) => ({
      start: parseTimeToMinutes(slot.openTime),
      end: parseTimeToMinutes(slot.closeTime),
    }))
    .filter(
      (item): item is { start: number; end: number } =>
        item.start !== null && item.end !== null && item.end > item.start
    )
    .sort((a, b) => a.start - b.start);

  if (parsed.length === 0) {
    return { openTime: "06:00", closeTime: "12:00" };
  }

  const latestEnd = parsed[parsed.length - 1]!.end;
  if (latestEnd <= 22 * 60) {
    const nextEnd = Math.min(23 * 60 + 30, latestEnd + 120);
    if (nextEnd > latestEnd) {
      return {
        openTime: formatMinutesToHHMM(latestEnd),
        closeTime: formatMinutesToHHMM(nextEnd),
      };
    }
  }

  // ถ้าช่วงท้ายเต็มแล้ว ลองหาช่องว่างระหว่างช่วงที่มีอยู่
  for (let i = 1; i < parsed.length; i += 1) {
    const prevEnd = parsed[i - 1]!.end;
    const currStart = parsed[i]!.start;
    if (currStart - prevEnd >= 30) {
      return {
        openTime: formatMinutesToHHMM(prevEnd),
        closeTime: formatMinutesToHHMM(Math.min(currStart, prevEnd + 120)),
      };
    }
  }

  const firstStart = parsed[0]!.start;
  if (firstStart >= 60) {
    return {
      openTime: formatMinutesToHHMM(Math.max(0, firstStart - 120)),
      closeTime: formatMinutesToHHMM(firstStart),
    };
  }

  return { openTime: "17:00", closeTime: "21:00" };
}

export function summarizeFacilityTimeSlots(
  slots: readonly FacilityTimeSlotDTO[]
): FacilityTimeSummary {
  // สรุปจำนวนช่วงที่เปิดรับจองและกรอบเวลาครอบคลุมทั้งหมดของสนาม
  if (slots.length === 0) {
    return { activeCount: 0, totalCount: 0, spanLabel: null };
  }

  const sorted = sortTimeSlots(slots);
  const activeCount = sorted.filter((slot) => slot.isActive).length;
  const firstOpen = sorted[0]?.openTime;
  const lastClose = sorted.reduce(
    (maxClose, slot) => (slot.closeTime > maxClose ? slot.closeTime : maxClose),
    sorted[0]?.closeTime ?? ""
  );

  return {
    activeCount,
    totalCount: sorted.length,
    spanLabel:
      firstOpen && lastClose ? `${firstOpen}–${lastClose}` : null,
  };
}
