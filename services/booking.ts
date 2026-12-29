import "server-only";
import { and, asc, eq, gte, inArray, like, lt, ne, or, sql } from "drizzle-orm";
import { db } from "@/db/drizzle";
import {
  tb_bookings,
  tb_facilities_time,
  tb_facilties,
} from "@/db/schema/facilities";
import { tb_users } from "@/db/schema/users";
import { generateBookingCode } from "@/lib/bookings/code";
import { isValidTimeHHMM } from "@/lib/checkin/helpers";
import type { ServiceResult } from "@/types/auth";
import type {
  BookableUserOptionDTO,
  BookableUserRole,
  BookingUsageType,
  StaffBookingItem,
} from "@/types/checkin";

const GENERIC_BOOKING_ERROR =
  "ไม่สามารถดำเนินการจองได้ กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง";
const MAX_CODE_GENERATION_ATTEMPTS = 5;
const BOOKABLE_ROLES: readonly BookableUserRole[] = ["user", "coach"];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePositiveInt(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isSafeInteger(raw) && raw > 0 ? raw : null;
  }
  if (typeof raw === "string" && /^[1-9]\d*$/.test(raw.trim())) {
    const parsed = Number.parseInt(raw.trim(), 10);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

function parseUsageType(raw: unknown): BookingUsageType | null {
  if (raw === "individual" || raw === "group") return raw;
  return null;
}

function escapeLikePattern(raw: string): string {
  return raw.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

function formatTimeHHMM(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${hour}:${minute}`;
}

function formatSlotTimeHHMM(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function getBangkokTodayInfo(now: Date = new Date()): {
  readonly dateStr: string;
  readonly startOfDay: Date;
  readonly endOfDay: Date;
} {
  // คำนวณช่วงเวลาเริ่มต้นและสิ้นสุดของวันปัจจุบันตามเขตเวลา Asia/Bangkok
  const dateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

  const startOfDay = new Date(`${dateStr}T00:00:00+07:00`);
  const endOfDay = new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000);
  return { dateStr, startOfDay, endOfDay };
}

function isDuplicateEntryError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as {
    code?: unknown;
    errno?: unknown;
    cause?: { code?: unknown; errno?: unknown };
  };
  return (
    err.code === "ER_DUP_ENTRY" ||
    err.errno === 1062 ||
    err.cause?.code === "ER_DUP_ENTRY" ||
    err.cause?.errno === 1062
  );
}

// ค้นหาบัญชีผู้ใช้ที่ active (เฉพาะ role: user และ coach) สำหรับช่อง GuidedSearch หน้าสนาม
export async function searchBookableUsers(
  rawQuery: string
): Promise<ServiceResult<readonly BookableUserOptionDTO[]>> {
  const trimmed = rawQuery.trim().slice(0, 60);

  const baseCondition = and(
    eq(tb_users.status, true),
    inArray(tb_users.role, [...BOOKABLE_ROLES])
  );

  const whereClause =
    trimmed.length > 0
      ? and(
          baseCondition,
          or(
            like(tb_users.full_name, `%${escapeLikePattern(trimmed)}%`),
            like(tb_users.phone_number, `%${escapeLikePattern(trimmed)}%`),
            like(tb_users.username, `%${escapeLikePattern(trimmed)}%`)
          )
        )
      : baseCondition;

  const rows = await db
    .select({
      user_id: tb_users.user_id,
      full_name: tb_users.full_name,
      username: tb_users.username,
      phone_number: tb_users.phone_number,
      role: tb_users.role,
    })
    .from(tb_users)
    .where(whereClause)
    .orderBy(asc(tb_users.full_name))
    .limit(10);

  const users: BookableUserOptionDTO[] = rows
    .filter(
      (row): row is typeof row & { role: BookableUserRole } =>
        row.role === "user" || row.role === "coach"
    )
    .map((row) => ({
      userId: row.user_id,
      fullName: row.full_name,
      username: row.username,
      phoneNumber: row.phone_number,
      role: row.role,
    }));

  return { ok: true, data: users };
}

export type CreateBookingParams =
  | {
      readonly mode: "user";
      readonly userId: string;
      readonly rawBody: unknown;
    }
  | {
      readonly mode: "onsite";
      readonly staffUserId: string;
      readonly rawBody: unknown;
    };

// สร้างรายการจองลง tb_bookings ใช้ร่วมกันระหว่าง user จองปกติและ staff ลงทะเบียนหน้าสนาม
export async function createBooking(
  params: CreateBookingParams
): Promise<ServiceResult<StaffBookingItem>> {
  if (!isPlainObject(params.rawBody)) {
    return { ok: false, status: 400, message: GENERIC_BOOKING_ERROR };
  }

  const timeSlotId = parsePositiveInt(params.rawBody.timeSlotId);
  const usageType = parseUsageType(params.rawBody.usageType);
  const rawPlayerCount =
    usageType === "individual"
      ? 1
      : parsePositiveInt(params.rawBody.playerCount);

  if (!timeSlotId || !usageType || !rawPlayerCount) {
    return { ok: false, status: 400, message: GENERIC_BOOKING_ERROR };
  }

  const targetUserId =
    params.mode === "user"
      ? params.userId
      : typeof params.rawBody.userId === "string"
        ? params.rawBody.userId.trim()
        : "";

  if (!targetUserId || targetUserId.length > 36) {
    return {
      ok: false,
      status: 400,
      message: "กรุณาเลือกผู้ใช้งานจากรายชื่อในระบบ",
    };
  }

  const now = new Date();
  const { dateStr, startOfDay, endOfDay } = getBangkokTodayInfo(now);

  let checkinDate: Date | null = null;
  if (params.mode === "onsite") {
    const rawCheckinTime = params.rawBody.checkinTime;
    if (typeof rawCheckinTime === "string" && rawCheckinTime.trim().length > 0) {
      const trimmedTime = rawCheckinTime.trim();
      if (!isValidTimeHHMM(trimmedTime)) {
        return {
          ok: false,
          status: 400,
          message: "กรุณาระบุเวลาเช็กอินในรูปแบบ HH:mm ให้ถูกต้อง",
        };
      }
      checkinDate = new Date(`${dateStr}T${trimmedTime}:00+07:00`);
    } else {
      checkinDate = now;
    }
  }

  return db.transaction(async (tx): Promise<ServiceResult<StaffBookingItem>> => {
    // 1. ตรวจสอบบัญชีผู้ใช้งาน (ต้อง active และเป็น user หรือ coach)
    const [targetUser] = await tx
      .select({
        user_id: tb_users.user_id,
        full_name: tb_users.full_name,
        phone_number: tb_users.phone_number,
        status: tb_users.status,
        role: tb_users.role,
      })
      .from(tb_users)
      .where(eq(tb_users.user_id, targetUserId))
      .limit(1);

    if (
      !targetUser ||
      !targetUser.status ||
      (targetUser.role !== "user" && targetUser.role !== "coach")
    ) {
      return {
        ok: false,
        status: 400,
        message: "ไม่พบบัญชีผู้ใช้งานที่พร้อมใช้งานในระบบ",
      };
    }

    // 2. ตรวจสอบรอบเวลาและสนามกีฬา
    const [slotRow] = await tx
      .select({
        time_id: tb_facilities_time.time_id,
        facility_id: tb_facilities_time.facility_id,
        open_time: tb_facilities_time.open_time,
        close_time: tb_facilities_time.close_time,
        slot_status: tb_facilities_time.status,
        slot_archived: tb_facilities_time.is_archived,
        staff_id: tb_facilties.staff_id,
        max_player: tb_facilties.max_player,
        facility_status: tb_facilties.status,
      })
      .from(tb_facilities_time)
      .innerJoin(
        tb_facilties,
        eq(tb_facilities_time.facility_id, tb_facilties.facility_id)
      )
      .where(eq(tb_facilities_time.time_id, timeSlotId))
      .limit(1);

    if (!slotRow || !slotRow.slot_status || slotRow.slot_archived) {
      return {
        ok: false,
        status: 404,
        message: "ไม่พบรอบเวลาที่เปิดให้บริการ",
      };
    }

    if (params.mode === "onsite" && slotRow.staff_id !== params.staffUserId) {
      return {
        ok: false,
        status: 403,
        message: "ไม่มีสิทธิ์ลงทะเบียนในสนามกีฬานี้",
      };
    }

    if (params.mode === "user" && !slotRow.facility_status) {
      return {
        ok: false,
        status: 400,
        message: "สนามกีฬานี้กำลังปิดปรับปรุง ไม่สามารถจองได้ในขณะนี้",
      };
    }

    // 3. ตรวจสอบกฎจำนวนผู้เล่น: ห้ามเกิน max_player และแบบกลุ่มไม่เกินครึ่งหนึ่งของ max_player
    const maxPlayers = Math.max(1, slotRow.max_player ?? 1);
    const maxGroupPlayers = Math.floor(maxPlayers / 2);

    if (usageType === "group") {
      if (maxGroupPlayers < 2) {
        return {
          ok: false,
          status: 400,
          message: "สนามนี้ไม่รองรับการจองแบบกลุ่ม (ความจุต้องมีอย่างน้อย 4 คน)",
        };
      }
      if (rawPlayerCount < 2 || rawPlayerCount > maxGroupPlayers) {
        return {
          ok: false,
          status: 400,
          message: `การจองแบบกลุ่มระบุได้ 2 ถึง ${maxGroupPlayers} คน (ไม่เกินครึ่งหนึ่งของความจุสนามเพื่อแบ่งเป็นสองทีม)`,
        };
      }
    } else if (rawPlayerCount !== 1) {
      return { ok: false, status: 400, message: GENERIC_BOOKING_ERROR };
    }

    // 4. ป้องกันผู้ใช้งานเดิมจองซ้ำในรอบเวลาเดียวกันของวันเดียวกัน
    const [duplicateBooking] = await tx
      .select({ booking_id: tb_bookings.booking_id })
      .from(tb_bookings)
      .where(
        and(
          eq(tb_bookings.user_id, targetUserId),
          eq(tb_bookings.time_id, timeSlotId),
          ne(tb_bookings.status, "cancelled"),
          gte(tb_bookings.booking_date, startOfDay),
          lt(tb_bookings.booking_date, endOfDay)
        )
      )
      .limit(1);

    if (duplicateBooking) {
      return {
        ok: false,
        status: 409,
        message: "ผู้ใช้งานนี้มีรายการจองในรอบเวลานี้ของวันนี้แล้ว",
      };
    }

    // 5. ตรวจสอบความจุคงเหลือของรอบเวลาในวันปัจจุบัน
    const [capacityRow] = await tx
      .select({
        usedPlayers: sql<number>`coalesce(sum(${tb_bookings.Headcount}), 0)`,
      })
      .from(tb_bookings)
      .where(
        and(
          eq(tb_bookings.time_id, timeSlotId),
          inArray(tb_bookings.status, ["pending", "checked_in"]),
          gte(tb_bookings.booking_date, startOfDay),
          lt(tb_bookings.booking_date, endOfDay)
        )
      );

    const usedPlayers = Number(capacityRow?.usedPlayers ?? 0);
    const remainingPlayers = Math.max(0, maxPlayers - usedPlayers);

    if (usedPlayers + rawPlayerCount > maxPlayers) {
      return {
        ok: false,
        status: 409,
        message:
          remainingPlayers > 0
            ? `รอบเวลานี้เหลือที่ว่าง ${remainingPlayers} คน ไม่เพียงพอสำหรับ ${rawPlayerCount} คน`
            : "รอบเวลานี้เต็มแล้ว กรุณาเลือกรอบเวลาอื่น",
      };
    }

    // 6. สร้างรหัส 6 หลัก [0-9A-Za-z] และบันทึกลง tb_bookings (ลองใหม่หากรหัสซ้ำ)
    const bookingStatus = params.mode === "onsite" ? "checked_in" : "pending";
    let insertedBookingId: number | null = null;
    let bookingCode = "";

    for (let attempt = 0; attempt < MAX_CODE_GENERATION_ATTEMPTS; attempt += 1) {
      bookingCode = generateBookingCode();
      try {
        const [insertResult] = await tx.insert(tb_bookings).values({
          user_id: targetUserId,
          time_id: timeSlotId,
          booking_code: bookingCode,
          Headcount: rawPlayerCount,
          booking_date: now,
          booking_type: usageType,
          status: bookingStatus,
          checkin_time: checkinDate,
        });
        insertedBookingId = Number(insertResult.insertId);
        break;
      } catch (error: unknown) {
        if (
          isDuplicateEntryError(error) &&
          attempt < MAX_CODE_GENERATION_ATTEMPTS - 1
        ) {
          continue;
        }
        throw error;
      }
    }

    if (!insertedBookingId) {
      return {
        ok: false,
        status: 500,
        message: "ไม่สามารถสร้างรหัสการจองได้ กรุณาลองใหม่อีกครั้ง",
      };
    }

    const openTime = formatSlotTimeHHMM(slotRow.open_time);
    const closeTime = formatSlotTimeHHMM(slotRow.close_time);

    return {
      ok: true,
      data: {
        bookingId: insertedBookingId,
        facilityId: slotRow.facility_id,
        timeSlotId: slotRow.time_id,
        bookingCode,
        bookerName: targetUser.full_name,
        bookerPhone: targetUser.phone_number,
        usageType,
        playerCount: rawPlayerCount,
        slotLabel: `${openTime} - ${closeTime}`,
        openTime,
        closeTime,
        status: bookingStatus,
        sourceType: params.mode === "onsite" ? "onsite" : "advance",
        bookedAt: formatTimeHHMM(now),
        checkedInAt: checkinDate ? formatTimeHHMM(checkinDate) : null,
        note: null,
      },
    };
  });
}
