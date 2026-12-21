import "server-only";
import { and, asc, eq, ne } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { tb_bookings, tb_facilties } from "@/db/schema/facilities";
import { tb_users } from "@/db/schema/users";
import { deleteUploadedFile, isSafeUploadPath } from "@/lib/uploads";
import type { FacilityOptionDTO } from "@/types/account";
import type { ServiceResult } from "@/types/auth";
import type {
  FacilityItemDTO,
  FacilityStatus,
  UpsertFacilityInput,
} from "@/types/facility";

const FACILITY_OPTION_COLUMNS = {
  facility_id: tb_facilties.facility_id,
  facility_name: tb_facilties.facility_name,
  sport_type: tb_facilties.sport_type,
  status: tb_facilties.status,
  sfaff_id: tb_facilties.sfaff_id,
} as const;

const FACILITY_DETAIL_COLUMNS = {
  facility_id: tb_facilties.facility_id,
  sfaff_id: tb_facilties.sfaff_id,
  facility_name: tb_facilties.facility_name,
  sport_type: tb_facilties.sport_type,
  max_player: tb_facilties.max_player,
  open_time: tb_facilties.open_time,
  close_time: tb_facilties.close_time,
  status: tb_facilties.status,
  facility_imgpath: tb_facilties.facility_imgpath,
  update_at: tb_facilties.update_at,
  staff_full_name: tb_users.full_name,
  staff_status: tb_users.status,
} as const;

const GENERIC_FACILITY_ERROR =
  "ไม่สามารถดำเนินการได้ กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง";
const STAFF_ALREADY_ASSIGNED_ERROR =
  "เจ้าหน้าที่คนนี้ดูแลสนามอื่นอยู่แล้ว กรุณาเปลี่ยนเจ้าหน้าที่สนามเดิมให้ว่างก่อน";

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  // ตรวจสอบว่าค่าที่รับมาเป็น plain object หรือไม่
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parsePositiveIntId(raw: unknown): number | null {
  // ตรวจสอบและแปลงรหัสให้เป็นจำนวนเต็มบวก
  if (typeof raw === "number") {
    return Number.isSafeInteger(raw) && raw > 0 ? raw : null;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!/^[1-9]\d*$/.test(trimmed)) return null;
    const parsed = Number.parseInt(trimmed, 10);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

function formatTimeHHMM(value: Date): string {
  // แปลงเวลาจาก Date ให้อยู่ในรูปแบบ HH:MM
  const hours = String(value.getHours()).padStart(2, "0");
  const minutes = String(value.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function parseTimeToDate(raw: string): Date | null {
  // แปลงข้อความเวลา HH:MM เป็น Date เพื่อบันทึกลงฐานข้อมูล
  const match = TIME_PATTERN.exec(raw.trim());
  if (!match) return null;
  const hours = Number.parseInt(match[1] ?? "0", 10);
  const minutes = Number.parseInt(match[2] ?? "0", 10);
  return new Date(2000, 0, 1, hours, minutes, 0, 0);
}

function parseStatus(raw: unknown): FacilityStatus | null {
  // ตรวจสอบและแปลงสถานะสนามให้เป็น open หรือ maintenance
  if (raw === "open" || raw === "maintenance") return raw;
  return null;
}

function parseSafeImagePath(raw: unknown): string | null | undefined {
  // ตรวจสอบความปลอดภัยของเส้นทางไฟล์รูปภาพสนาม
  if (raw === null || raw === undefined || raw === "") return null;
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!isSafeUploadPath("facilities", trimmed)) {
    return undefined;
  }
  return trimmed;
}

function parseUpsertFacilityInput(
  rawInput: unknown,
): { ok: true; data: UpsertFacilityInput } | { ok: false; message: string } {
  // ตรวจสอบความถูกต้องของข้อมูลสำหรับสร้างหรือแก้ไขสนามกีฬา
  if (!isPlainObject(rawInput)) {
    return { ok: false, message: GENERIC_FACILITY_ERROR };
  }

  const name = typeof rawInput.name === "string" ? rawInput.name.trim() : "";
  const sportType =
    typeof rawInput.sportType === "string" ? rawInput.sportType.trim() : "";
  const rawStaffId = rawInput.staffId;
  const staffId =
    rawStaffId === null || rawStaffId === undefined || rawStaffId === ""
      ? null
      : typeof rawStaffId === "string"
        ? rawStaffId.trim() || null
        : undefined;
  const openTime =
    typeof rawInput.openTime === "string" ? rawInput.openTime.trim() : "";
  const closeTime =
    typeof rawInput.closeTime === "string" ? rawInput.closeTime.trim() : "";
  const status = parseStatus(rawInput.status ?? "open");
  const imageUrl = parseSafeImagePath(rawInput.imageUrl);

  const rawMaxPlayers = rawInput.maxPlayers;
  const maxPlayers =
    typeof rawMaxPlayers === "number"
      ? rawMaxPlayers
      : typeof rawMaxPlayers === "string" && /^\d+$/.test(rawMaxPlayers.trim())
        ? Number.parseInt(rawMaxPlayers.trim(), 10)
        : Number.NaN;

  if (name.length < 2 || name.length > 255) {
    return { ok: false, message: GENERIC_FACILITY_ERROR };
  }
  if (sportType.length < 1 || sportType.length > 150) {
    return { ok: false, message: GENERIC_FACILITY_ERROR };
  }
  if (!Number.isSafeInteger(maxPlayers) || maxPlayers < 1 || maxPlayers > 500) {
    return { ok: false, message: GENERIC_FACILITY_ERROR };
  }
  if (
    !TIME_PATTERN.test(openTime) ||
    !TIME_PATTERN.test(closeTime) ||
    closeTime <= openTime
  ) {
    return { ok: false, message: GENERIC_FACILITY_ERROR };
  }
  if (
    !status ||
    imageUrl === undefined ||
    staffId === undefined ||
    (staffId !== null && staffId.length > 36)
  ) {
    return { ok: false, message: GENERIC_FACILITY_ERROR };
  }

  return {
    ok: true,
    data: {
      name,
      sportType,
      maxPlayers,
      openTime,
      closeTime,
      status,
      imageUrl,
      staffId,
    },
  };
}

function toFacilityOptionDTO(row: {
  readonly facility_id: number;
  readonly facility_name: string;
  readonly sport_type: string;
  readonly status: boolean;
  readonly sfaff_id: string | null;
}): FacilityOptionDTO {
  // แปลงข้อมูลสนามเป็น FacilityOptionDTO สำหรับใช้ในตัวเลือก
  return {
    id: row.facility_id,
    name: row.facility_name,
    sportType: row.sport_type,
    status: row.status ? "open" : "maintenance",
    assignedStaffId: row.sfaff_id ?? null,
  };
}

function toFacilityItemDTO(row: {
  readonly facility_id: number;
  readonly sfaff_id: string | null;
  readonly facility_name: string;
  readonly sport_type: string;
  readonly max_player: number | null;
  readonly open_time: Date;
  readonly close_time: Date;
  readonly status: boolean;
  readonly facility_imgpath: string | null;
  readonly update_at: Date | null;
  readonly staff_full_name: string | null;
  readonly staff_status: boolean | null;
}): FacilityItemDTO {
  // แปลงข้อมูลสนามแบบละเอียดเป็น FacilityItemDTO
  return {
    id: row.facility_id,
    name: row.facility_name,
    sportType: row.sport_type,
    maxPlayers: row.max_player ?? 1,
    openTime: formatTimeHHMM(row.open_time),
    closeTime: formatTimeHHMM(row.close_time),
    status: row.status ? "open" : "maintenance",
    imageUrl: row.facility_imgpath ?? null,
    staffId: row.sfaff_id ?? null,
    staffName: row.staff_full_name ?? null,
    staffStatus:
      row.sfaff_id === null
        ? null
        : row.staff_status === false
          ? "suspended"
          : "active",
    updatedAt: row.update_at ? row.update_at.toISOString() : null,
  };
}

async function getFacilityById(
  facilityId: number,
): Promise<FacilityItemDTO | null> {
  // ดึงข้อมูลสนามกีฬารายสนามตามรหัสสนาม
  const [row] = await db
    .select(FACILITY_DETAIL_COLUMNS)
    .from(tb_facilties)
    .leftJoin(tb_users, eq(tb_facilties.sfaff_id, tb_users.user_id))
    .where(eq(tb_facilties.facility_id, facilityId))
    .limit(1);

  return row ? toFacilityItemDTO(row) : null;
}

async function verifyActiveStaff(staffId: string): Promise<boolean> {
  // ตรวจสอบว่าเจ้าหน้าที่ยังมีสถานะใช้งานอยู่หรือไม่
  const [staff] = await db
    .select({
      user_id: tb_users.user_id,
      status: tb_users.status,
    })
    .from(tb_users)
    .where(and(eq(tb_users.user_id, staffId), eq(tb_users.role, "staff")))
    .limit(1);

  return Boolean(staff && staff.status);
}

async function findOtherFacilityByStaff(
  staffId: string,
  excludeFacilityId?: number
): Promise<{
  readonly facility_id: number;
  readonly facility_name: string;
} | null> {
  // ค้นหาว่าเจ้าหน้าที่ดูแลสนามอื่นอยู่แล้วหรือไม่
  const condition =
    excludeFacilityId !== undefined
      ? and(
          eq(tb_facilties.sfaff_id, staffId),
          ne(tb_facilties.facility_id, excludeFacilityId)
        )
      : eq(tb_facilties.sfaff_id, staffId);

  const [conflict] = await db
    .select({
      facility_id: tb_facilties.facility_id,
      facility_name: tb_facilties.facility_name,
    })
    .from(tb_facilties)
    .where(condition)
    .limit(1);

  return conflict ?? null;
}

// ดึงรายการสนามทั้งหมดแบบเต็มสำหรับหน้าจัดการสนาม
export async function listFacilities(): Promise<
  ServiceResult<readonly FacilityItemDTO[]>
> {
  // ดึงรายการสนามกีฬาทั้งหมดพร้อมข้อมูลผู้ดูแล
  const rows = await db
    .select(FACILITY_DETAIL_COLUMNS)
    .from(tb_facilties)
    .leftJoin(tb_users, eq(tb_facilties.sfaff_id, tb_users.user_id))
    .orderBy(asc(tb_facilties.facility_id));

  return { ok: true, data: rows.map(toFacilityItemDTO) };
}

// สร้างสนามกีฬาใหม่
export async function createFacility(
  rawInput: unknown,
): Promise<ServiceResult<FacilityItemDTO>> {
  // สร้างสนามกีฬาใหม่พร้อมตรวจสอบสิทธิ์ผู้ดูแลสนาม
  const parsed = parseUpsertFacilityInput(rawInput);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  const input = parsed.data;
  if (input.staffId !== null) {
    const staffValid = await verifyActiveStaff(input.staffId);
    if (!staffValid) {
      console.warn("[service/facilities][create] invalid_staff", {
        staffId: input.staffId,
      });
      return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
    }

    const assignedConflict = await findOtherFacilityByStaff(input.staffId);
    if (assignedConflict) {
      return {
        ok: false,
        status: 409,
        message: STAFF_ALREADY_ASSIGNED_ERROR,
      };
    }
  }

  const openDate = parseTimeToDate(input.openTime);
  const closeDate = parseTimeToDate(input.closeTime);
  if (!openDate || !closeDate) {
    return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
  }

  const [inserted] = await db
    .insert(tb_facilties)
    .values({
      sfaff_id: input.staffId,
      facility_name: input.name,
      sport_type: input.sportType,
      max_player: input.maxPlayers,
      open_time: openDate,
      close_time: closeDate,
      status: input.status === "open",
      facility_imgpath: input.imageUrl,
      update_at: new Date(),
    })
    .$returningId();

  const facilityId = inserted?.facility_id;
  if (!facilityId) {
    return { ok: false, status: 500, message: GENERIC_FACILITY_ERROR };
  }

  const created = await getFacilityById(facilityId);
  if (!created) {
    return { ok: false, status: 500, message: GENERIC_FACILITY_ERROR };
  }

  return { ok: true, data: created };
}

// แก้ไขข้อมูลสนามหรือสลับสถานะ (รองรับทั้ง full update และ status-only patch)
export async function updateFacility(
  rawId: unknown,
  rawInput: unknown,
): Promise<ServiceResult<FacilityItemDTO>> {
  // แก้ไขข้อมูลสนามกีฬาหรือสลับสถานะเปิด-ปิดปรับปรุง
  const facilityId = parsePositiveIntId(rawId);
  if (!facilityId || !isPlainObject(rawInput)) {
    return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
  }

  const existing = await getFacilityById(facilityId);
  if (!existing) {
    return { ok: false, status: 404, message: GENERIC_FACILITY_ERROR };
  }

  // กรณีสลับสถานะอย่างเดียว
  const keys = Object.keys(rawInput);
  if (keys.length === 1 && keys[0] === "status") {
    const nextStatus = parseStatus(rawInput.status);
    if (!nextStatus) {
      return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
    }

    await db
      .update(tb_facilties)
      .set({
        status: nextStatus === "open",
        update_at: new Date(),
      })
      .where(eq(tb_facilties.facility_id, facilityId));

    const updated = await getFacilityById(facilityId);
    if (!updated) {
      return { ok: false, status: 500, message: GENERIC_FACILITY_ERROR };
    }
    return { ok: true, data: updated };
  }

  const parsed = parseUpsertFacilityInput(rawInput);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  const input = parsed.data;
  if (input.staffId !== null && input.staffId !== existing.staffId) {
    const staffValid = await verifyActiveStaff(input.staffId);
    if (!staffValid) {
      console.warn("[service/facilities][update] invalid_staff", {
        facilityId,
        staffId: input.staffId,
      });
      return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
    }

    const assignedConflict = await findOtherFacilityByStaff(
      input.staffId,
      facilityId
    );
    if (assignedConflict) {
      return {
        ok: false,
        status: 409,
        message: STAFF_ALREADY_ASSIGNED_ERROR,
      };
    }
  }

  const openDate = parseTimeToDate(input.openTime);
  const closeDate = parseTimeToDate(input.closeTime);
  if (!openDate || !closeDate) {
    return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
  }

  await db
    .update(tb_facilties)
    .set({
      sfaff_id: input.staffId,
      facility_name: input.name,
      sport_type: input.sportType,
      max_player: input.maxPlayers,
      open_time: openDate,
      close_time: closeDate,
      status: input.status === "open",
      facility_imgpath: input.imageUrl,
      update_at: new Date(),
    })
    .where(eq(tb_facilties.facility_id, facilityId));

  // ลบไฟล์รูปเก่าออกจากโฟลเดอร์เมื่อมีการเปลี่ยนรูปหรือลบรูปออก
  if (existing.imageUrl && existing.imageUrl !== input.imageUrl) {
    await deleteUploadedFile("facilities", existing.imageUrl);
  }

  const updated = await getFacilityById(facilityId);
  if (!updated) {
    return { ok: false, status: 500, message: GENERIC_FACILITY_ERROR };
  }

  return { ok: true, data: updated };
}

// ลบสนามกีฬา (ตรวจประวัติการจองก่อนเพื่อไม่ให้ติด FK)
export async function deleteFacility(
  rawId: unknown,
): Promise<ServiceResult<{ readonly id: number }>> {
  // ลบสนามกีฬาและไฟล์รูปภาพหากไม่มีประวัติการจองเชื่อมอยู่
  const facilityId = parsePositiveIntId(rawId);
  if (!facilityId) {
    return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
  }

  const existing = await getFacilityById(facilityId);
  if (!existing) {
    return { ok: false, status: 404, message: GENERIC_FACILITY_ERROR };
  }

  const [linkedBooking] = await db
    .select({ booking_id: tb_bookings.booking_id })
    .from(tb_bookings)
    .where(eq(tb_bookings.facility_id, facilityId))
    .limit(1);

  if (linkedBooking) {
    return {
      ok: false,
      status: 409,
      message:
        "ไม่สามารถลบสนามนี้ได้ เนื่องจากมีประวัติการจองเชื่อมอยู่ แนะนำให้เปลี่ยนสถานะเป็นปิดปรับปรุงแทน",
    };
  }

  await db.delete(tb_facilties).where(eq(tb_facilties.facility_id, facilityId));

  // ลบไฟล์รูปของสนามออกจากโฟลเดอร์ด้วยเพื่อไม่ให้มีไฟล์ค้าง
  if (existing.imageUrl) {
    await deleteUploadedFile("facilities", existing.imageUrl);
  }

  return { ok: true, data: { id: facilityId } };
}

// ดึงรายการสนามทั้งหมดในรูปแบบ FacilityOptionDTO (ใช้ซ้ำได้ทั้งหน้าจัดการเจ้าหน้าที่และหน้าจัดการสนาม)
export async function listFacilityOptions(): Promise<
  ServiceResult<readonly FacilityOptionDTO[]>
> {
  // ดึงรายการสนามทั้งหมดในรูปแบบตัวเลือกอย่างย่อ
  const rows = await db
    .select(FACILITY_OPTION_COLUMNS)
    .from(tb_facilties)
    .orderBy(asc(tb_facilties.facility_id));

  return { ok: true, data: rows.map(toFacilityOptionDTO) };
}

// มอบหมาย/เปลี่ยน/ปลดเจ้าหน้าที่ผู้รับผิดชอบสนาม (1 สนาม : 1 เจ้าหน้าที่; facilityId = null เพื่อปลดให้ว่าง)
export async function assignStaffToFacility(
  rawInput: unknown,
  overrideStaffId?: string,
): Promise<ServiceResult<FacilityOptionDTO | null>> {
  // มอบหมาย เปลี่ยน หรือปลดเจ้าหน้าที่ผู้ดูแลสนาม
  if (!isPlainObject(rawInput)) {
    return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
  }

  const rawStaffId = overrideStaffId ?? rawInput.staffId;
  const staffId = typeof rawStaffId === "string" ? rawStaffId.trim() : "";

  if (!staffId) {
    return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
  }

  // กรณีปลดผู้ดูแลสนามของเจ้าหน้าที่คนนี้ออกให้ว่าง (facilityId === null)
  if (rawInput.facilityId === null) {
    await db
      .update(tb_facilties)
      .set({ sfaff_id: null, update_at: new Date() })
      .where(eq(tb_facilties.sfaff_id, staffId));

    return { ok: true, data: null };
  }

  const facilityId = parsePositiveIntId(rawInput.facilityId);
  if (!facilityId) {
    return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
  }

  const staffValid = await verifyActiveStaff(staffId);
  if (!staffValid) {
    console.warn("[service/facilities][assign] invalid_or_suspended_staff", {
      staffId,
    });
    return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
  }

  const [facility] = await db
    .select(FACILITY_OPTION_COLUMNS)
    .from(tb_facilties)
    .where(eq(tb_facilties.facility_id, facilityId))
    .limit(1);

  if (!facility) {
    console.warn("[service/facilities][assign] facility_not_found", {
      facilityId,
    });
    return { ok: false, status: 404, message: GENERIC_FACILITY_ERROR };
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    // ปลดเจ้าหน้าที่ออกจากสนามเดิมก่อนแล้วจึงผูกกับสนามใหม่
    // เคลียร์สนามเดิมของเจ้าหน้าที่คนนี้ให้ว่างก่อน เพื่อรักษาเงื่อนไข 1 เจ้าหน้าที่ต่อ 1 สนาม
    await tx
      .update(tb_facilties)
      .set({ sfaff_id: null, update_at: now })
      .where(
        and(
          eq(tb_facilties.sfaff_id, staffId),
          ne(tb_facilties.facility_id, facilityId)
        )
      );

    await tx
      .update(tb_facilties)
      .set({ sfaff_id: staffId, update_at: now })
      .where(eq(tb_facilties.facility_id, facilityId));
  });

  return {
    ok: true,
    data: toFacilityOptionDTO({
      ...facility,
      sfaff_id: staffId,
    }),
  };
}
