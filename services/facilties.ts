import "server-only";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db/drizzle";
import {
  tb_bookings,
  tb_facilities_time,
  tb_facilties,
} from "@/db/schema/facilities";
import { tb_users } from "@/db/schema/users";
import {
  FACILITY_TIME_PATTERN,
  hasAnyTimeSlotOverlap,
  MAX_FACILITY_TIME_SLOTS,
  sortTimeSlots,
} from "@/lib/facilities/time-slots";
import { deleteUploadedFile, isSafeUploadPath } from "@/lib/uploads";
import type { FacilityOptionDTO } from "@/types/account";
import type { ServiceResult } from "@/types/auth";
import type {
  FacilityItemDTO,
  FacilityStatus,
  FacilityTimeSlotDTO,
  FacilityTimeSlotInput,
  UpsertFacilityInput,
  PublicFacilityOptionDTO,
} from "@/types/facility";

const FACILITY_OPTION_COLUMNS = {
  facility_id: tb_facilties.facility_id,
  facility_name: tb_facilties.facility_name,
  sport_type: tb_facilties.sport_type,
  status: tb_facilties.status,
  staff_id: tb_facilties.staff_id,
} as const;

const FACILITY_DETAIL_COLUMNS = {
  facility_id: tb_facilties.facility_id,
  staff_id: tb_facilties.staff_id,
  facility_name: tb_facilties.facility_name,
  sport_type: tb_facilties.sport_type,
  max_player: tb_facilties.max_player,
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
  const match = FACILITY_TIME_PATTERN.exec(raw.trim());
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

function parseTimeSlotsInput(
  rawSlots: unknown,
):
  | { ok: true; data: readonly FacilityTimeSlotInput[] }
  | { ok: false; message: string } {
  // ตรวจสอบรายการช่วงเวลาเปิดให้บริการของสนามและป้องกันช่วงเวลาซ้อนทับกัน
  if (
    !Array.isArray(rawSlots) ||
    rawSlots.length === 0 ||
    rawSlots.length > MAX_FACILITY_TIME_SLOTS
  ) {
    return { ok: false, message: GENERIC_FACILITY_ERROR };
  }

  const parsedSlots: FacilityTimeSlotInput[] = [];
  const seenIds = new Set<number>();

  for (const item of rawSlots) {
    if (!isPlainObject(item)) {
      return { ok: false, message: GENERIC_FACILITY_ERROR };
    }

    let id: number | null = null;
    if (item.id !== undefined && item.id !== null) {
      const parsedId = parsePositiveIntId(item.id);
      if (!parsedId || seenIds.has(parsedId)) {
        return { ok: false, message: GENERIC_FACILITY_ERROR };
      }
      seenIds.add(parsedId);
      id = parsedId;
    }

    const openTime =
      typeof item.openTime === "string" ? item.openTime.trim() : "";
    const closeTime =
      typeof item.closeTime === "string" ? item.closeTime.trim() : "";
    const isActive =
      item.isActive === undefined
        ? true
        : typeof item.isActive === "boolean"
          ? item.isActive
          : null;

    if (
      !FACILITY_TIME_PATTERN.test(openTime) ||
      !FACILITY_TIME_PATTERN.test(closeTime) ||
      closeTime <= openTime ||
      isActive === null
    ) {
      return { ok: false, message: GENERIC_FACILITY_ERROR };
    }

    parsedSlots.push({
      id,
      openTime,
      closeTime,
      isActive,
    });
  }

  if (hasAnyTimeSlotOverlap(parsedSlots)) {
    return {
      ok: false,
      message: "มีช่วงเวลาที่ซ้อนทับกัน กรุณาตรวจสอบช่วงเวลาเปิด–ปิดอีกครั้ง",
    };
  }

  return { ok: true, data: sortTimeSlots(parsedSlots) };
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
    !status ||
    imageUrl === undefined ||
    staffId === undefined ||
    (staffId !== null && staffId.length > 36)
  ) {
    return { ok: false, message: GENERIC_FACILITY_ERROR };
  }

  const slotsResult = parseTimeSlotsInput(rawInput.timeSlots);
  if (!slotsResult.ok) {
    return slotsResult;
  }

  return {
    ok: true,
    data: {
      name,
      sportType,
      maxPlayers,
      timeSlots: slotsResult.data,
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
  readonly staff_id: string | null;
}): FacilityOptionDTO {
  // แปลงข้อมูลสนามเป็น FacilityOptionDTO สำหรับใช้ในตัวเลือก
  return {
    id: row.facility_id,
    name: row.facility_name,
    sportType: row.sport_type,
    status: row.status ? "open" : "maintenance",
    assignedStaffId: row.staff_id ?? null,
  };
}

function toFacilityItemDTO(
  row: {
    readonly facility_id: number;
    readonly staff_id: string | null;
    readonly facility_name: string;
    readonly sport_type: string;
    readonly max_player: number | null;
    readonly status: boolean;
    readonly facility_imgpath: string | null;
    readonly update_at: Date | null;
    readonly staff_full_name: string | null;
    readonly staff_status: boolean | null;
  },
  timeSlots: readonly FacilityTimeSlotDTO[],
): FacilityItemDTO {
  // แปลงข้อมูลสนามแบบละเอียดและช่วงเวลาเปิดให้บริการเป็น FacilityItemDTO
  return {
    id: row.facility_id,
    name: row.facility_name,
    sportType: row.sport_type,
    maxPlayers: row.max_player ?? 1,
    timeSlots,
    status: row.status ? "open" : "maintenance",
    imageUrl: row.facility_imgpath ?? null,
    staffId: row.staff_id ?? null,
    staffName: row.staff_full_name ?? null,
    staffStatus:
      row.staff_id === null
        ? null
        : row.staff_status === false
          ? "suspended"
          : "active",
    updatedAt: row.update_at ? row.update_at.toISOString() : null,
  };
}

async function loadFacilityTimeSlotsMap(
  facilityIds: readonly number[],
): Promise<ReadonlyMap<number, readonly FacilityTimeSlotDTO[]>> {
  // ดึงรายการช่วงเวลาเปิดให้บริการของสนามทั้งหมดที่ระบุพร้อมสถานะการมีประวัติจอง
  const map = new Map<number, FacilityTimeSlotDTO[]>();
  if (facilityIds.length === 0) return map;

  const slotRows = await db
    .select({
      time_id: tb_facilities_time.time_id,
      facility_id: tb_facilities_time.facility_id,
      open_time: tb_facilities_time.open_time,
      close_time: tb_facilities_time.close_time,
      status: tb_facilities_time.status,
    })
    .from(tb_facilities_time)
    .where(
      and(
        inArray(tb_facilities_time.facility_id, [...facilityIds]),
        eq(tb_facilities_time.is_archived, false),
      ),
    )
    .orderBy(
      asc(tb_facilities_time.open_time),
      asc(tb_facilities_time.time_id),
    );

  if (slotRows.length === 0) return map;

  const timeIds = slotRows.map((slot) => slot.time_id);
  const bookedRows = await db
    .selectDistinct({ time_id: tb_bookings.time_id })
    .from(tb_bookings)
    .where(inArray(tb_bookings.time_id, timeIds));

  const bookedTimeIdSet = new Set(bookedRows.map((row) => row.time_id));

  for (const row of slotRows) {
    const dto: FacilityTimeSlotDTO = {
      id: row.time_id,
      openTime: formatTimeHHMM(row.open_time),
      closeTime: formatTimeHHMM(row.close_time),
      isActive: row.status,
      hasBookings: bookedTimeIdSet.has(row.time_id),
    };
    const existingList = map.get(row.facility_id);
    if (existingList) {
      existingList.push(dto);
    } else {
      map.set(row.facility_id, [dto]);
    }
  }

  for (const [key, list] of map) {
    map.set(key, sortTimeSlots(list));
  }

  return map;
}

async function getFacilityById(
  facilityId: number,
): Promise<FacilityItemDTO | null> {
  // ดึงข้อมูลสนามกีฬารายสนามพร้อมช่วงเวลาเปิดให้บริการทั้งหมด
  const [row] = await db
    .select(FACILITY_DETAIL_COLUMNS)
    .from(tb_facilties)
    .leftJoin(tb_users, eq(tb_facilties.staff_id, tb_users.user_id))
    .where(eq(tb_facilties.facility_id, facilityId))
    .limit(1);

  if (!row) return null;

  const slotsMap = await loadFacilityTimeSlotsMap([facilityId]);
  return toFacilityItemDTO(row, slotsMap.get(facilityId) ?? []);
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
  excludeFacilityId?: number,
): Promise<{
  readonly facility_id: number;
  readonly facility_name: string;
} | null> {
  // ค้นหาว่าเจ้าหน้าที่ดูแลสนามอื่นอยู่แล้วหรือไม่
  const condition =
    excludeFacilityId !== undefined
      ? and(
          eq(tb_facilties.staff_id, staffId),
          ne(tb_facilties.facility_id, excludeFacilityId),
        )
      : eq(tb_facilties.staff_id, staffId);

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
  // ดึงรายการสนามกีฬาทั้งหมดพร้อมข้อมูลผู้ดูแลและช่วงเวลาเปิดให้บริการ
  const rows = await db
    .select(FACILITY_DETAIL_COLUMNS)
    .from(tb_facilties)
    .leftJoin(tb_users, eq(tb_facilties.staff_id, tb_users.user_id))
    .orderBy(asc(tb_facilties.facility_id));

  const slotsMap = await loadFacilityTimeSlotsMap(
    rows.map((row) => row.facility_id),
  );

  return {
    ok: true,
    data: rows.map((row) =>
      toFacilityItemDTO(row, slotsMap.get(row.facility_id) ?? []),
    ),
  };
}

// สร้างสนามกีฬาใหม่พร้อมช่วงเวลาเปิดให้บริการหลายช่วง
export async function createFacility(
  rawInput: unknown,
): Promise<ServiceResult<FacilityItemDTO>> {
  // สร้างสนามกีฬาใหม่และบันทึกช่วงเวลาเปิดให้บริการลง tb_facilities_time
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

  const resolvedSlots: {
    readonly openDate: Date;
    readonly closeDate: Date;
    readonly isActive: boolean;
  }[] = [];

  for (const slot of input.timeSlots) {
    const openDate = parseTimeToDate(slot.openTime);
    const closeDate = parseTimeToDate(slot.closeTime);
    if (!openDate || !closeDate) {
      return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
    }
    resolvedSlots.push({
      openDate,
      closeDate,
      isActive: slot.isActive,
    });
  }

  const now = new Date();
  const facilityId = await db.transaction(async (tx) => {
    // บันทึกข้อมูลสนามหลักและช่วงเวลาทั้งหมดใน transaction เดียว
    const [inserted] = await tx
      .insert(tb_facilties)
      .values({
        staff_id: input.staffId,
        facility_name: input.name,
        sport_type: input.sportType,
        max_player: input.maxPlayers,
        status: input.status === "open",
        facility_imgpath: input.imageUrl,
        update_at: now,
      })
      .$returningId();

    const createdId = inserted?.facility_id;
    if (!createdId) return null;

    await tx.insert(tb_facilities_time).values(
      resolvedSlots.map((slot) => ({
        facility_id: createdId,
        open_time: slot.openDate,
        close_time: slot.closeDate,
        status: slot.isActive,
      })),
    );

    return createdId;
  });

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
  // แก้ไขข้อมูลสนามกีฬา ช่วงเวลาเปิดให้บริการ หรือสลับสถานะเปิด-ปิดปรับปรุง
  const facilityId = parsePositiveIntId(rawId);
  if (!facilityId || !isPlainObject(rawInput)) {
    return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
  }

  const existing = await getFacilityById(facilityId);
  if (!existing) {
    return { ok: false, status: 404, message: GENERIC_FACILITY_ERROR };
  }

  // กรณีสลับสถานะสนามหลักอย่างเดียว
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
      facilityId,
    );
    if (assignedConflict) {
      return {
        ok: false,
        status: 409,
        message: STAFF_ALREADY_ASSIGNED_ERROR,
      };
    }
  }

  const resolvedSlots: {
    readonly id: number | null;
    readonly openDate: Date;
    readonly closeDate: Date;
    readonly isActive: boolean;
  }[] = [];

  for (const slot of input.timeSlots) {
    const openDate = parseTimeToDate(slot.openTime);
    const closeDate = parseTimeToDate(slot.closeTime);
    if (!openDate || !closeDate) {
      return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
    }
    resolvedSlots.push({
      id: slot.id ?? null,
      openDate,
      closeDate,
      isActive: slot.isActive,
    });
  }

  const existingSlotMap = new Map(
    existing.timeSlots.map((slot) => [slot.id, slot]),
  );

  for (const slot of resolvedSlots) {
    if (slot.id !== null && !existingSlotMap.has(slot.id)) {
      return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
    }
  }

  const incomingIds = new Set(
    resolvedSlots
      .map((slot) => slot.id)
      .filter((id): id is number => id !== null),
  );
  const removedSlots = existing.timeSlots.filter(
    (slot) => !incomingIds.has(slot.id),
  );
  const removedIds = removedSlots.map((slot) => slot.id);
  const now = new Date();

  await db.transaction(async (tx) => {
    // Soft-Archive รอบที่ถูกลบแต่มีประวัติการจอง และลบจริงเฉพาะรอบที่ยังไม่เคยมีประวัติการจอง
    if (removedIds.length > 0) {
      const bookedRemovedRows = await tx
        .selectDistinct({ time_id: tb_bookings.time_id })
        .from(tb_bookings)
        .where(inArray(tb_bookings.time_id, removedIds));

      const bookedRemovedSet = new Set(
        bookedRemovedRows.map((row) => row.time_id),
      );
      const idsToArchive = removedIds.filter((id) => bookedRemovedSet.has(id));
      const idsToDelete = removedIds.filter((id) => !bookedRemovedSet.has(id));

      if (idsToArchive.length > 0) {
        await tx
          .update(tb_facilities_time)
          .set({ is_archived: true, status: false })
          .where(
            and(
              eq(tb_facilities_time.facility_id, facilityId),
              inArray(tb_facilities_time.time_id, idsToArchive),
            ),
          );
      }

      if (idsToDelete.length > 0) {
        await tx
          .delete(tb_facilities_time)
          .where(
            and(
              eq(tb_facilities_time.facility_id, facilityId),
              inArray(tb_facilities_time.time_id, idsToDelete),
            ),
          );
      }
    }

    await tx
      .update(tb_facilties)
      .set({
        staff_id: input.staffId,
        facility_name: input.name,
        sport_type: input.sportType,
        max_player: input.maxPlayers,
        status: input.status === "open",
        facility_imgpath: input.imageUrl,
        update_at: now,
      })
      .where(eq(tb_facilties.facility_id, facilityId));

    const slotsToUpdate = resolvedSlots.filter(
      (slot): slot is typeof slot & { readonly id: number } => slot.id !== null,
    );
    const slotsToInsert: {
      readonly openDate: Date;
      readonly closeDate: Date;
      readonly isActive: boolean;
    }[] = resolvedSlots
      .filter((slot) => slot.id === null)
      .map((slot) => ({
        openDate: slot.openDate,
        closeDate: slot.closeDate,
        isActive: slot.isActive,
      }));

    // ตรวจสอบรอบที่เปลี่ยนเวลาว่ามีประวัติการจองหรือไม่ (Copy-on-Edit)
    const timeChangedUpdateIds: number[] = [];
    for (const slot of slotsToUpdate) {
      const prev = existingSlotMap.get(slot.id);
      if (
        prev &&
        (prev.openTime !== formatTimeHHMM(slot.openDate) ||
          prev.closeTime !== formatTimeHHMM(slot.closeDate))
      ) {
        timeChangedUpdateIds.push(slot.id);
      }
    }

    const bookedChangedSet = new Set<number>();
    if (timeChangedUpdateIds.length > 0) {
      const bookedChangedRows = await tx
        .selectDistinct({ time_id: tb_bookings.time_id })
        .from(tb_bookings)
        .where(inArray(tb_bookings.time_id, timeChangedUpdateIds));
      for (const row of bookedChangedRows) {
        bookedChangedSet.add(row.time_id);
      }
    }

    for (const slot of slotsToUpdate) {
      if (bookedChangedSet.has(slot.id)) {
        // เก็บรอบเดิมไว้ในประวัติ (Archive) แล้วสร้างแถวใหม่สำหรับตารางเวลาใหม่
        await tx
          .update(tb_facilities_time)
          .set({ is_archived: true, status: false })
          .where(
            and(
              eq(tb_facilities_time.time_id, slot.id),
              eq(tb_facilities_time.facility_id, facilityId),
            ),
          );

        slotsToInsert.push({
          openDate: slot.openDate,
          closeDate: slot.closeDate,
          isActive: slot.isActive,
        });
      } else {
        await tx
          .update(tb_facilities_time)
          .set({
            open_time: slot.openDate,
            close_time: slot.closeDate,
            status: slot.isActive,
          })
          .where(
            and(
              eq(tb_facilities_time.time_id, slot.id),
              eq(tb_facilities_time.facility_id, facilityId),
            ),
          );
      }
    }

    if (slotsToInsert.length > 0) {
      await tx.insert(tb_facilities_time).values(
        slotsToInsert.map((slot) => ({
          facility_id: facilityId,
          open_time: slot.openDate,
          close_time: slot.closeDate,
          status: slot.isActive,
          is_archived: false,
        })),
      );
    }
  });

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

// เปิดหรือปิดรับจองช่วงเวลาใดช่วงเวลาหนึ่งแบบรวดเร็ว
export async function toggleFacilityTimeSlotStatus(
  rawFacilityId: unknown,
  rawTimeId: unknown,
  rawInput: unknown,
): Promise<ServiceResult<FacilityItemDTO>> {
  // สลับสถานะเปิด-ปิดรับจองเฉพาะช่วงเวลาที่ระบุของสนาม
  const facilityId = parsePositiveIntId(rawFacilityId);
  const timeId = parsePositiveIntId(rawTimeId);
  if (
    !facilityId ||
    !timeId ||
    !isPlainObject(rawInput) ||
    typeof rawInput.isActive !== "boolean"
  ) {
    return { ok: false, status: 400, message: GENERIC_FACILITY_ERROR };
  }

  const [existingSlot] = await db
    .select({ time_id: tb_facilities_time.time_id })
    .from(tb_facilities_time)
    .where(
      and(
        eq(tb_facilities_time.time_id, timeId),
        eq(tb_facilities_time.facility_id, facilityId),
        eq(tb_facilities_time.is_archived, false),
      ),
    )
    .limit(1);

  if (!existingSlot) {
    return { ok: false, status: 404, message: GENERIC_FACILITY_ERROR };
  }

  const nextActive = rawInput.isActive;
  const now = new Date();
  await db.transaction(async (tx) => {
    // อัปเดตสถานะของช่วงเวลาและเวลาแก้ไขล่าสุดของสนาม
    await tx
      .update(tb_facilities_time)
      .set({ status: nextActive })
      .where(
        and(
          eq(tb_facilities_time.time_id, timeId),
          eq(tb_facilities_time.facility_id, facilityId),
        ),
      );

    await tx
      .update(tb_facilties)
      .set({ update_at: now })
      .where(eq(tb_facilties.facility_id, facilityId));
  });

  const updated = await getFacilityById(facilityId);
  if (!updated) {
    return { ok: false, status: 500, message: GENERIC_FACILITY_ERROR };
  }

  return { ok: true, data: updated };
}

// ลบสนามกีฬา (ตรวจประวัติการจองผ่าน tb_facilities_time ก่อนเพื่อไม่ให้ติด FK)
export async function deleteFacility(
  rawId: unknown,
): Promise<ServiceResult<{ readonly id: number }>> {
  // ลบสนามกีฬา ช่วงเวลาของสนาม และไฟล์รูปภาพหากไม่มีประวัติการจองเชื่อมอยู่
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
    .innerJoin(
      tb_facilities_time,
      eq(tb_bookings.time_id, tb_facilities_time.time_id),
    )
    .where(eq(tb_facilities_time.facility_id, facilityId))
    .limit(1);

  if (linkedBooking) {
    return {
      ok: false,
      status: 409,
      message:
        "ไม่สามารถลบสนามนี้ได้ เนื่องจากมีประวัติการจองเชื่อมอยู่ แนะนำให้เปลี่ยนสถานะเป็นปิดปรับปรุงแทน",
    };
  }

  await db.transaction(async (tx) => {
    // ลบรายการช่วงเวลาของสนามก่อนลบข้อมูลสนามหลักตามข้อจำกัด restrict FK
    await tx
      .delete(tb_facilities_time)
      .where(eq(tb_facilities_time.facility_id, facilityId));

    await tx
      .delete(tb_facilties)
      .where(eq(tb_facilties.facility_id, facilityId));
  });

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
      .set({ staff_id: null, update_at: new Date() })
      .where(eq(tb_facilties.staff_id, staffId));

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
      .set({ staff_id: null, update_at: now })
      .where(
        and(
          eq(tb_facilties.staff_id, staffId),
          ne(tb_facilties.facility_id, facilityId),
        ),
      );

    await tx
      .update(tb_facilties)
      .set({ staff_id: staffId, update_at: now })
      .where(eq(tb_facilties.facility_id, facilityId));
  });

  return {
    ok: true,
    data: toFacilityOptionDTO({
      ...facility,
      staff_id: staffId,
    }),
  };
}

// ดึงตัวเลือกสนาม

export async function listPublicFacilityOptions(options?: {
  onlyOpen?: boolean;
}): Promise<ServiceResult<readonly PublicFacilityOptionDTO[]>> {
  const result = await listFacilityOptions();

  if (!result.ok) return result;

  const filtered = options?.onlyOpen
    ? result.data.filter((item) => item.status === "open")
    : result.data;

  return {
    ok: true,
    data: filtered.map(({ id, name, sportType, status }) => ({
      id,
      name,
      sportType,
      status,
    })),
  };
}
