import { createLocalDraftStore } from "@/lib/draft-storage";
import type { BookingUsageType, OnsiteFormDraft } from "@/types/checkin";

function isUsageType(value: unknown): value is BookingUsageType {
  return value === "individual" || value === "group";
}

function parseOnsiteDraft(raw: unknown): OnsiteFormDraft | null {
  // ตรวจสอบความถูกต้องของร่างฟอร์มลงทะเบียนหน้าสนามที่อ่านจาก localStorage
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;

  if (
    typeof record.facilityId !== "number" ||
    typeof record.timeSlotId !== "number" ||
    typeof record.fullName !== "string" ||
    typeof record.phoneNumber !== "string" ||
    !isUsageType(record.usageType) ||
    typeof record.playerCount !== "string" ||
    typeof record.checkinTime !== "string" ||
    typeof record.note !== "string"
  ) {
    return null;
  }

  return {
    facilityId: record.facilityId,
    timeSlotId: record.timeSlotId,
    fullName: record.fullName,
    phoneNumber: record.phoneNumber,
    usageType: record.usageType,
    playerCount: record.playerCount,
    checkinTime: record.checkinTime,
    note: record.note,
  };
}

export const onsiteRegistrationDraftStore =
  createLocalDraftStore<OnsiteFormDraft>({
    storageKey: "sfm:staff-checkin:onsite-draft:v1",
    eventName: "sfm-staff-checkin-onsite-draft-updated",
    parse: parseOnsiteDraft,
  });
