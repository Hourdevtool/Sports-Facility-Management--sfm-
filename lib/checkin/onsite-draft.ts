import { createLocalDraftStore } from "@/lib/draft-storage";
import type {
  BookableUserOptionDTO,
  BookingUsageType,
  OnsiteFormDraft,
} from "@/types/checkin";

function isUsageType(value: unknown): value is BookingUsageType {
  return value === "individual" || value === "group";
}

function parseSelectedUser(raw: unknown): BookableUserOptionDTO | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  if (
    typeof record.userId !== "string" ||
    typeof record.fullName !== "string" ||
    typeof record.username !== "string" ||
    typeof record.phoneNumber !== "string" ||
    (record.role !== "user" && record.role !== "coach")
  ) {
    return null;
  }
  return {
    userId: record.userId,
    fullName: record.fullName,
    username: record.username,
    phoneNumber: record.phoneNumber,
    role: record.role,
  };
}

function parseOnsiteDraft(raw: unknown): OnsiteFormDraft | null {
  // ตรวจสอบความถูกต้องของร่างฟอร์มลงทะเบียนหน้าสนามที่อ่านจาก localStorage
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;

  if (
    typeof record.facilityId !== "number" ||
    typeof record.timeSlotId !== "number" ||
    !isUsageType(record.usageType) ||
    typeof record.playerCount !== "string" ||
    typeof record.checkinTime !== "string"
  ) {
    return null;
  }

  return {
    facilityId: record.facilityId,
    timeSlotId: record.timeSlotId,
    selectedUser: parseSelectedUser(record.selectedUser),
    usageType: record.usageType,
    playerCount: record.playerCount,
    checkinTime: record.checkinTime,
  };
}

export const onsiteRegistrationDraftStore =
  createLocalDraftStore<OnsiteFormDraft>({
    storageKey: "sfm:staff-checkin:onsite-draft:v2",
    eventName: "sfm-staff-checkin-onsite-draft-updated",
    parse: parseOnsiteDraft,
  });
