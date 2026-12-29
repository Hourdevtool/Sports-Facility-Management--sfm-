import "server-only";
import { and, asc, eq, gte, lt } from "drizzle-orm";
import { db } from "@/db/drizzle";
import {
  tb_bookings,
  tb_facilities_time,
  tb_facilties,
} from "@/db/schema/facilities";

import { tb_users } from "@/db/schema/users";

import type { ServiceResult } from "@/types/auth";

import type {
  StaffBookingItem,
  StaffBookingStatus,
  StaffCheckinDashboardDTO,
} from "@/types/checkin";

const GENERIC_CHECKIN_ERROR =
  "ไม่สามารถดำเนินการได้ กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง";

const VALID_BOOKING_STATUSES: ReadonlySet<string> = new Set<StaffBookingStatus>(
  ["pending", "checked_in", "cancelled"],
);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePositiveIntId(raw: unknown): number | null {
  if (typeof raw === "string" && /^[1-9]\d*$/.test(raw.trim())) {
    const parsed = Number.parseInt(raw.trim(), 10);
    return Number.isSafeInteger(parsed) ? parsed : null;
  }
  return null;
}

function formatTimeHHMM(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export async function hasAssignedFacilityForStaff(
  staffUserId: string,
): Promise<boolean> {
  // ตรวจแบบเร็วว่าเจ้าหน้าที่คนนี้ได้รับมอบหมายให้ดูแลสนามกีฬาในระบบแล้วหรือยัง
  const [facility] = await db
    .select({ facility_id: tb_facilties.facility_id })
    .from(tb_facilties)
    .where(eq(tb_facilties.staff_id, staffUserId))
    .limit(1);

  return Boolean(facility);
}

// ดึงข้อมูลสนาม ที่ staff ดูแล

export async function getStaffCheckinDashboard(
  staffUserId: string,
): Promise<ServiceResult<StaffCheckinDashboardDTO>> {
  // ค้นหาข้อมูลเจ้าหน้าที่ที่เข้าสู่ระบบ
  const [staff] = await db
    .select({
      user_id: tb_users.user_id,
      full_name: tb_users.full_name,
      username: tb_users.username,
      status: tb_users.status,
      role: tb_users.role,
    })
    .from(tb_users)
    .where(eq(tb_users.user_id, staffUserId))
    .limit(1);

  if (!staff || !staff.status || staff.role !== "staff") {
    return { ok: false, status: 403, message: "ไม่มีสิทธิ์เข้าถึงข้อมูลนี้" };
  }

  // ค้นหา  สนาม
  const [facility] = await db
    .select({
      facility_id: tb_facilties.facility_id,
      facility_name: tb_facilties.facility_name,
      sport_type: tb_facilties.sport_type,
      max_player: tb_facilties.max_player,
      status: tb_facilties.status,
    })
    .from(tb_facilties)
    .where(eq(tb_facilties.staff_id, staffUserId))
    .limit(1);

  if (!facility) {
    return {
      ok: false,
      status: 404,
      message: "ยังไม่ได้รับมอบหมายให้ดูแลสนามกีฬา",
    };
  }

  const slots = await db
    .select({
      time_id: tb_facilities_time.time_id,
      open_time: tb_facilities_time.open_time,
      close_time: tb_facilities_time.close_time,
      status: tb_facilities_time.status,
    })
    .from(tb_facilities_time)
    .where(
      and(
        eq(tb_facilities_time.facility_id, facility.facility_id),
        eq(tb_facilities_time.is_archived, false),
      ),
    )
    .orderBy(asc(tb_facilities_time.open_time));

  // ช่วงเวลาวันนี้ (ปรับเพิ่มการแปลงเขตเวลา Asia/Bangkok ตามโครงสร้างข้อมูลใน DB)
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(startOfDay);
  endOfDay.setDate(endOfDay.getDate() + 1);

  const rows = await db
    .select({
      booking_id: tb_bookings.booking_id,
      time_id: tb_bookings.time_id,
      booking_code: tb_bookings.booking_code,
      headcount: tb_bookings.Headcount,
      booking_date: tb_bookings.booking_date,
      booking_type: tb_bookings.booking_type,
      status: tb_bookings.status,
      checkin_time: tb_bookings.checkin_time,
      booker_name: tb_users.full_name,
      booker_phone: tb_users.phone_number,
      open_time: tb_facilities_time.open_time,
      close_time: tb_facilities_time.close_time,
    })
    .from(tb_bookings)
    .innerJoin(
      tb_facilities_time,
      eq(tb_bookings.time_id, tb_facilities_time.time_id),
    )
    .innerJoin(tb_users, eq(tb_bookings.user_id, tb_users.user_id))
    .where(
      and(
        eq(tb_facilities_time.facility_id, facility.facility_id),
        gte(tb_bookings.booking_date, startOfDay),
        lt(tb_bookings.booking_date, endOfDay),
      ),
    )
    .orderBy(asc(tb_facilities_time.open_time), asc(tb_bookings.booking_id));

  const bookings: StaffBookingItem[] = rows.map((row) => {
    const openTime = formatTimeHHMM(row.open_time);
    const closeTime = formatTimeHHMM(row.close_time);

    return {
      bookingId: row.booking_id,
      facilityId: facility.facility_id,
      timeSlotId: row.time_id,
      bookingCode: row.booking_code,
      bookerName: row.booker_name,
      bookerPhone: row.booker_phone,
      usageType: row.booking_type === "group" ? "group" : "individual",
      playerCount: row.headcount,
      slotLabel: `${openTime} - ${closeTime}`,
      openTime,
      closeTime,
      status: row.status,
      sourceType: "advance",
      bookedAt: row.booking_date ? formatTimeHHMM(row.booking_date) : "",
      checkedInAt: row.checkin_time ? formatTimeHHMM(row.checkin_time) : null,
      note: null,
    };
  });

  return {
    ok: true,
    data: {
      staff: {
        staffId: staff.user_id,
        fullName: staff.full_name,
        username: staff.username,
      },
      facility: {
        facilityId: facility.facility_id,
        facilityCode: `FAC-${facility.facility_id}`,
        facilityName: facility.facility_name,
        sportType: facility.sport_type,
        maxPlayers: facility.max_player ?? 1,
        facilityStatus: facility.status ? "open" : "maintenance",
        checkinGraceMinutes: 15,
        timeSlots: slots.map((slot) => {
          const openTime = formatTimeHHMM(slot.open_time);
          const closeTime = formatTimeHHMM(slot.close_time);
          return {
            timeSlotId: slot.time_id,
            openTime,
            closeTime,
            label: `${openTime} - ${closeTime}`,
            isActive: slot.status,
          };
        }),
      },
      bookings,
    },
  };
}

// อัปเดตสถานะการจอง

export async function updateBookingStatusByStaff(
  staffUserId: string,
  rawBookingId: string,
  rawBody: unknown,
): Promise<
  ServiceResult<{
    readonly bookingId: number;
    readonly status: StaffBookingStatus;
  }>
> {
  const bookingId = parsePositiveIntId(rawBookingId);
  if (!bookingId || !isPlainObject(rawBody)) {
    return { ok: false, status: 400, message: GENERIC_CHECKIN_ERROR };
  }

  const nextStatus = rawBody.status;
  if (
    typeof nextStatus !== "string" ||
    !VALID_BOOKING_STATUSES.has(nextStatus)
  ) {
    return { ok: false, status: 400, message: GENERIC_CHECKIN_ERROR };
  }

  // เช็กว่า booking นี้เป็นของสนามที่ staffUserId ดูแลอยู่จริง (กันยิงข้ามสนาม)
  const [target] = await db
    .select({
      booking_id: tb_bookings.booking_id,
      staff_id: tb_facilties.staff_id,
    })
    .from(tb_bookings)
    .innerJoin(
      tb_facilities_time,
      eq(tb_bookings.time_id, tb_facilities_time.time_id),
    )
    .innerJoin(
      tb_facilties,
      eq(tb_facilities_time.facility_id, tb_facilties.facility_id),
    )
    .where(eq(tb_bookings.booking_id, bookingId))
    .limit(1);

  if (!target || target.staff_id !== staffUserId) {
    return { ok: false, status: 404, message: GENERIC_CHECKIN_ERROR };
  }

  const typedStatus = nextStatus as StaffBookingStatus;

  await db
    .update(tb_bookings)
    .set(
      typedStatus === "checked_in"
        ? { status: typedStatus, checkin_time: new Date() }
        : typedStatus === "pending"
          ? { status: typedStatus, checkin_time: null }
          : { status: typedStatus }
    )
    .where(eq(tb_bookings.booking_id, bookingId));

  return {
    ok: true,
    data: {
      bookingId,
      status: typedStatus,
    },
  };
}
