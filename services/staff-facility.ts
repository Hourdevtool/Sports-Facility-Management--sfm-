import "server-only";

import { and, asc, eq, gte, inArray, lt, ne } from "drizzle-orm";

import { db } from "@/db/drizzle";
import {
  tb_bookings,
  tb_facilities_time,
  tb_facilties,
} from "@/db/schema/facilities";
import { tb_users } from "@/db/schema/users";
import {
  getBangkokCurrentMonthKey,
  getBangkokTodayKey,
  parseMonthKey,
  toBangkokDateKey,
} from "@/lib/facilities/calendar-helpers";
import {
  FACILITY_TIME_PATTERN,
  hasAnyTimeSlotOverlap,
  MAX_FACILITY_TIME_SLOTS,
  sortTimeSlots,
} from "@/lib/facilities/time-slots";
import { deleteUploadedFile, isSafeUploadPath } from "@/lib/uploads";
import type { ServiceResult, UserRole } from "@/types/auth";
import type {
  FacilityItemDTO,
  FacilityStatus,
  FacilityTimeSlotDTO,
  FacilityTimeSlotInput,
} from "@/types/facility";
import type {
  StaffCalendarDaySummaryDTO,
  StaffCalendarSlotStatDTO,
  StaffFacilityBookingSummaryDTO,
  StaffFacilityBootstrapDTO,
  StaffFacilityMonthScheduleDTO,
} from "@/types/staff-facility";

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

const GENERIC_STAFF_FACILITY_ERROR =
  "ไม่สามารถดำเนินการได้ กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePositiveIntId(raw: unknown): number | null {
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
  const hours = String(value.getHours()).padStart(2, "0");
  const minutes = String(value.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function parseTimeToDate(raw: string): Date | null {
  const match = FACILITY_TIME_PATTERN.exec(raw.trim());
  if (!match) return null;
  const hours = Number.parseInt(match[1] ?? "0", 10);
  const minutes = Number.parseInt(match[2] ?? "0", 10);
  return new Date(2000, 0, 1, hours, minutes, 0, 0);
}

function parseStatus(raw: unknown): FacilityStatus | null {
  if (raw === "open" || raw === "maintenance") return raw;
  return null;
}

function parseSafeImagePath(raw: unknown): string | null | undefined {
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
  rawSlots: unknown
):
  | { ok: true; data: readonly FacilityTimeSlotInput[] }
  | { ok: false; message: string } {
  if (
    !Array.isArray(rawSlots) ||
    rawSlots.length === 0 ||
    rawSlots.length > MAX_FACILITY_TIME_SLOTS
  ) {
    return { ok: false, message: GENERIC_STAFF_FACILITY_ERROR };
  }

  const parsedSlots: FacilityTimeSlotInput[] = [];
  const seenIds = new Set<number>();

  for (const item of rawSlots) {
    if (!isPlainObject(item)) {
      return { ok: false, message: GENERIC_STAFF_FACILITY_ERROR };
    }

    let id: number | null = null;
    if (item.id !== undefined && item.id !== null) {
      const parsedId = parsePositiveIntId(item.id);
      if (!parsedId || seenIds.has(parsedId)) {
        return { ok: false, message: GENERIC_STAFF_FACILITY_ERROR };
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
      return { ok: false, message: GENERIC_STAFF_FACILITY_ERROR };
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
  timeSlots: readonly FacilityTimeSlotDTO[]
): FacilityItemDTO {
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

async function verifyActiveOperator(
  userId: string,
  expectedRole: UserRole
): Promise<boolean> {
  if (expectedRole !== "staff" && expectedRole !== "admin") return false;

  const [user] = await db
    .select({
      user_id: tb_users.user_id,
      role: tb_users.role,
      status: tb_users.status,
    })
    .from(tb_users)
    .where(eq(tb_users.user_id, userId))
    .limit(1);

  return Boolean(user && user.status && user.role === expectedRole);
}

async function loadFacilityTimeSlotsMap(
  facilityIds: readonly number[]
): Promise<ReadonlyMap<number, readonly FacilityTimeSlotDTO[]>> {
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
        eq(tb_facilities_time.is_archived, false)
      )
    )
    .orderBy(
      asc(tb_facilities_time.open_time),
      asc(tb_facilities_time.time_id)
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

async function loadAuthorizedFacilityById(
  userId: string,
  role: UserRole,
  facilityId: number
): Promise<FacilityItemDTO | null> {
  const condition =
    role === "admin"
      ? eq(tb_facilties.facility_id, facilityId)
      : and(
          eq(tb_facilties.facility_id, facilityId),
          eq(tb_facilties.staff_id, userId)
        );

  const [row] = await db
    .select(FACILITY_DETAIL_COLUMNS)
    .from(tb_facilties)
    .leftJoin(tb_users, eq(tb_facilties.staff_id, tb_users.user_id))
    .where(condition)
    .limit(1);

  if (!row) return null;

  const slotsMap = await loadFacilityTimeSlotsMap([facilityId]);
  return toFacilityItemDTO(row, slotsMap.get(facilityId) ?? []);
}

export async function canStaffUploadFacilityImage(
  userId: string,
  role: UserRole
): Promise<boolean> {
  // ตรวจสิทธิ์การอัปโหลดรูปสนามสำหรับเจ้าหน้าที่ที่มีสนามดูแลหรือคณะกรรมการ
  const validOperator = await verifyActiveOperator(userId, role);
  if (!validOperator) return false;
  if (role === "admin") return true;

  const [owned] = await db
    .select({ facility_id: tb_facilties.facility_id })
    .from(tb_facilties)
    .where(eq(tb_facilties.staff_id, userId))
    .limit(1);

  return Boolean(owned);
}

export async function getStaffManagedFacilities(
  userId: string,
  role: UserRole
): Promise<ServiceResult<readonly FacilityItemDTO[]>> {
  // ดึงรายการสนามที่เจ้าหน้าที่รับผิดชอบ (หรือทุกสนามสำหรับคณะกรรมการ)
  const validOperator = await verifyActiveOperator(userId, role);
  if (!validOperator) {
    return { ok: false, status: 403, message: "ไม่มีสิทธิ์เข้าถึงข้อมูลนี้" };
  }

  const rows =
    role === "admin"
      ? await db
          .select(FACILITY_DETAIL_COLUMNS)
          .from(tb_facilties)
          .leftJoin(tb_users, eq(tb_facilties.staff_id, tb_users.user_id))
          .orderBy(
            asc(tb_facilties.facility_name),
            asc(tb_facilties.facility_id)
          )
      : await db
          .select(FACILITY_DETAIL_COLUMNS)
          .from(tb_facilties)
          .leftJoin(tb_users, eq(tb_facilties.staff_id, tb_users.user_id))
          .where(eq(tb_facilties.staff_id, userId))
          .orderBy(asc(tb_facilties.facility_id));

  const slotsMap = await loadFacilityTimeSlotsMap(
    rows.map((row) => row.facility_id)
  );

  return {
    ok: true,
    data: rows.map((row) =>
      toFacilityItemDTO(row, slotsMap.get(row.facility_id) ?? [])
    ),
  };
}

function getBangkokMonthRange(
  year: number,
  monthIndex: number
): { readonly startUtc: Date; readonly endUtc: Date } {
  const startMonth = String(monthIndex + 1).padStart(2, "0");
  const nextYear = monthIndex === 11 ? year + 1 : year;
  const nextMonth = String(monthIndex === 11 ? 1 : monthIndex + 2).padStart(
    2,
    "0"
  );

  return {
    startUtc: new Date(`${year}-${startMonth}-01T00:00:00+07:00`),
    endUtc: new Date(`${nextYear}-${nextMonth}-01T00:00:00+07:00`),
  };
}

export async function getStaffFacilityMonthSchedule(
  userId: string,
  role: UserRole,
  rawFacilityId: unknown,
  rawMonthKey?: unknown
): Promise<ServiceResult<StaffFacilityMonthScheduleDTO>> {
  // ดึงตารางการจองจริงรายเดือนของสนามที่เจ้าหน้าที่รับผิดชอบสำหรับปฏิทิน
  const validOperator = await verifyActiveOperator(userId, role);
  if (!validOperator) {
    return { ok: false, status: 403, message: "ไม่มีสิทธิ์เข้าถึงข้อมูลนี้" };
  }

  const facilityId = parsePositiveIntId(rawFacilityId);
  if (!facilityId) {
    return { ok: false, status: 400, message: GENERIC_STAFF_FACILITY_ERROR };
  }

  const monthKey =
    typeof rawMonthKey === "string" && rawMonthKey.trim() !== ""
      ? rawMonthKey.trim()
      : getBangkokCurrentMonthKey();

  const parsedMonth = parseMonthKey(monthKey);
  if (!parsedMonth) {
    return { ok: false, status: 400, message: GENERIC_STAFF_FACILITY_ERROR };
  }

  const facility = await loadAuthorizedFacilityById(userId, role, facilityId);
  if (!facility) {
    return { ok: false, status: 404, message: GENERIC_STAFF_FACILITY_ERROR };
  }

  const { startUtc, endUtc } = getBangkokMonthRange(
    parsedMonth.year,
    parsedMonth.monthIndex
  );
  const todayKey = getBangkokTodayKey();
  const startOfBangkokTodayUtc = new Date(`${todayKey}T00:00:00+07:00`);

  const [bookingRows, activeImpactRows] = await Promise.all([
    db
      .select({
        booking_id: tb_bookings.booking_id,
        booking_code: tb_bookings.booking_code,
        time_id: tb_bookings.time_id,
        headcount: tb_bookings.Headcount,
        booking_date: tb_bookings.booking_date,
        booking_type: tb_bookings.booking_type,
        status: tb_bookings.status,
        checkin_time: tb_bookings.checkin_time,
        user_name: tb_users.full_name,
        user_phone: tb_users.phone_number,
        open_time: tb_facilities_time.open_time,
        close_time: tb_facilities_time.close_time,
      })
      .from(tb_bookings)
      .innerJoin(
        tb_facilities_time,
        eq(tb_bookings.time_id, tb_facilities_time.time_id)
      )
      .innerJoin(tb_users, eq(tb_bookings.user_id, tb_users.user_id))
      .where(
        and(
          eq(tb_facilities_time.facility_id, facilityId),
          gte(tb_bookings.booking_date, startUtc),
          lt(tb_bookings.booking_date, endUtc)
        )
      )
      .orderBy(
        asc(tb_bookings.booking_date),
        asc(tb_facilities_time.open_time),
        asc(tb_bookings.booking_id)
      ),
    db
      .select({
        booking_date: tb_bookings.booking_date,
        headcount: tb_bookings.Headcount,
      })
      .from(tb_bookings)
      .innerJoin(
        tb_facilities_time,
        eq(tb_bookings.time_id, tb_facilities_time.time_id)
      )
      .where(
        and(
          eq(tb_facilities_time.facility_id, facilityId),
          gte(tb_bookings.booking_date, startOfBangkokTodayUtc),
          ne(tb_bookings.status, "cancelled")
        )
      ),
  ]);

  let todayBookings = 0;
  let todayHeadcount = 0;
  let upcomingBookings = 0;

  for (const row of activeImpactRows) {
    if (!row.booking_date) continue;
    const dateKey = toBangkokDateKey(row.booking_date);
    if (dateKey === todayKey) {
      todayBookings += 1;
      todayHeadcount += row.headcount;
    } else if (dateKey > todayKey) {
      upcomingBookings += 1;
    }
  }

  const groupedByDate = new Map<string, StaffFacilityBookingSummaryDTO[]>();

  for (const row of bookingRows) {
    if (!row.booking_date) continue;
    const dateKey = toBangkokDateKey(row.booking_date);
    const item: StaffFacilityBookingSummaryDTO = {
      bookingId: row.booking_id,
      bookingCode: row.booking_code,
      timeId: row.time_id,
      openTime: formatTimeHHMM(row.open_time),
      closeTime: formatTimeHHMM(row.close_time),
      userName: row.user_name,
      userPhone: row.user_phone,
      headcount: row.headcount,
      bookingType: row.booking_type === "group" ? "group" : "individual",
      status: row.status,
      bookingDateIso: row.booking_date.toISOString(),
      checkinTimeIso: row.checkin_time ? row.checkin_time.toISOString() : null,
    };

    const list = groupedByDate.get(dateKey);
    if (list) {
      list.push(item);
    } else {
      groupedByDate.set(dateKey, [item]);
    }
  }

  const days: Record<string, StaffCalendarDaySummaryDTO> = {};

  for (const [dateKey, bookings] of groupedByDate) {
    const slotStatMap = new Map<
      number,
      {
        activeBookingCount: number;
        activeHeadcount: number;
        checkedInCount: number;
        pendingCount: number;
      }
    >();

    let activeBookings = 0;
    let totalHeadcount = 0;

    for (const booking of bookings) {
      if (booking.status === "cancelled") continue;
      activeBookings += 1;
      totalHeadcount += booking.headcount;

      const current = slotStatMap.get(booking.timeId) ?? {
        activeBookingCount: 0,
        activeHeadcount: 0,
        checkedInCount: 0,
        pendingCount: 0,
      };
      current.activeBookingCount += 1;
      current.activeHeadcount += booking.headcount;
      if (booking.status === "checked_in") {
        current.checkedInCount += 1;
      } else if (booking.status === "pending") {
        current.pendingCount += 1;
      }
      slotStatMap.set(booking.timeId, current);
    }

    const slotStats: StaffCalendarSlotStatDTO[] = facility.timeSlots.map(
      (slot) => {
        const stat = slotStatMap.get(slot.id);
        return {
          timeId: slot.id,
          openTime: slot.openTime,
          closeTime: slot.closeTime,
          isActive: slot.isActive,
          activeBookingCount: stat?.activeBookingCount ?? 0,
          activeHeadcount: stat?.activeHeadcount ?? 0,
          checkedInCount: stat?.checkedInCount ?? 0,
          pendingCount: stat?.pendingCount ?? 0,
        };
      }
    );

    days[dateKey] = {
      dateKey,
      totalBookings: bookings.length,
      activeBookings,
      totalHeadcount,
      slotStats,
      bookings,
    };
  }

  return {
    ok: true,
    data: {
      month: monthKey,
      facility,
      days,
      activeImpact: {
        todayBookings,
        todayHeadcount,
        upcomingBookings,
      },
    },
  };
}

export async function getStaffFacilityBootstrap(
  userId: string,
  role: UserRole,
  preferredFacilityId?: unknown,
  preferredMonthKey?: unknown
): Promise<ServiceResult<StaffFacilityBootstrapDTO>> {
  // โหลดข้อมูลเริ่มต้นทั้งหมดสำหรับหน้าจัดการสนามฝั่งเจ้าหน้าที่
  const facilitiesRes = await getStaffManagedFacilities(userId, role);
  if (!facilitiesRes.ok) {
    return facilitiesRes;
  }

  const facilities = facilitiesRes.data;
  if (facilities.length === 0) {
    return {
      ok: false,
      status: 404,
      message: "ยังไม่ได้รับมอบหมายให้ดูแลสนามกีฬา",
    };
  }

  const requestedId = parsePositiveIntId(preferredFacilityId);
  const selectedFacility =
    (requestedId
      ? facilities.find((item) => item.id === requestedId)
      : undefined) ?? facilities[0]!;

  const resolvedMonthKey =
    typeof preferredMonthKey === "string" &&
    parseMonthKey(preferredMonthKey.trim()) !== null
      ? preferredMonthKey.trim()
      : getBangkokCurrentMonthKey();

  const scheduleRes = await getStaffFacilityMonthSchedule(
    userId,
    role,
    selectedFacility.id,
    resolvedMonthKey
  );
  if (!scheduleRes.ok) {
    return scheduleRes;
  }

  const existingSportTypes = Array.from(
    new Set(facilities.map((item) => item.sportType))
  ).sort((a, b) => a.localeCompare(b, "th"));

  return {
    ok: true,
    data: {
      facilities,
      selectedFacilityId: selectedFacility.id,
      monthSchedule: scheduleRes.data,
      existingSportTypes,
      canSwitchFacility: role === "admin" || facilities.length > 1,
    },
  };
}

function parseMaxPlayers(raw: unknown): number | null {
  // ตรวจสอบจำนวนผู้ใช้สูงสุดต่อรอบให้อยู่ระหว่าง 1-500 คน
  if (typeof raw === "number") {
    return Number.isInteger(raw) && raw >= 1 && raw <= 500 ? raw : null;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!/^[1-9]\d{0,2}$/.test(trimmed)) return null;
    const parsed = Number.parseInt(trimmed, 10);
    return Number.isInteger(parsed) && parsed >= 1 && parsed <= 500
      ? parsed
      : null;
  }
  return null;
}

export async function updateStaffFacility(
  userId: string,
  role: UserRole,
  rawFacilityId: unknown,
  rawInput: unknown
): Promise<ServiceResult<FacilityItemDTO>> {
  // แก้ไขข้อมูลสนามในขอบเขตสิทธิ์ของเจ้าหน้าที่ (จำนวนผู้ใช้สูงสุด, สถานะสนาม, ช่วงเวลาเปิดให้บริการ, รูปภาพสนามเท่านั้น)
  const validOperator = await verifyActiveOperator(userId, role);
  if (!validOperator) {
    return { ok: false, status: 403, message: "ไม่มีสิทธิ์เข้าถึงข้อมูลนี้" };
  }

  const facilityId = parsePositiveIntId(rawFacilityId);
  if (!facilityId || !isPlainObject(rawInput)) {
    return { ok: false, status: 400, message: GENERIC_STAFF_FACILITY_ERROR };
  }

  const existing = await loadAuthorizedFacilityById(userId, role, facilityId);
  if (!existing) {
    return { ok: false, status: 404, message: GENERIC_STAFF_FACILITY_ERROR };
  }

  // กรณีสลับสถานะเปิด-ปิดทั้งสนามอย่างเดียว
  const keys = Object.keys(rawInput);
  if (keys.length === 1 && keys[0] === "status") {
    const nextStatus = parseStatus(rawInput.status);
    if (!nextStatus) {
      return { ok: false, status: 400, message: GENERIC_STAFF_FACILITY_ERROR };
    }

    await db
      .update(tb_facilties)
      .set({
        status: nextStatus === "open",
        update_at: new Date(),
      })
      .where(eq(tb_facilties.facility_id, facilityId));

    const updated = await loadAuthorizedFacilityById(userId, role, facilityId);
    if (!updated) {
      return { ok: false, status: 500, message: GENERIC_STAFF_FACILITY_ERROR };
    }
    return { ok: true, data: updated };
  }

  // บังคับใช้ขอบเขตสิทธิ์ฝั่งเจ้าหน้าที่: ยอมรับเฉพาะ maxPlayers, status, timeSlots, imageUrl (คง name/sportType/staffId เดิมเสมอ)
  const nextMaxPlayers =
    rawInput.maxPlayers === undefined
      ? existing.maxPlayers
      : parseMaxPlayers(rawInput.maxPlayers);
  const nextStatus =
    rawInput.status === undefined
      ? existing.status
      : parseStatus(rawInput.status);
  const nextImageUrl =
    rawInput.imageUrl === undefined
      ? existing.imageUrl
      : parseSafeImagePath(rawInput.imageUrl);

  if (nextMaxPlayers === null || !nextStatus || nextImageUrl === undefined) {
    return { ok: false, status: 400, message: GENERIC_STAFF_FACILITY_ERROR };
  }

  const slotsResult = parseTimeSlotsInput(rawInput.timeSlots);
  if (!slotsResult.ok) {
    return { ok: false, status: 400, message: slotsResult.message };
  }

  const resolvedSlots: {
    readonly id: number | null;
    readonly openDate: Date;
    readonly closeDate: Date;
    readonly isActive: boolean;
  }[] = [];

  for (const slot of slotsResult.data) {
    const openDate = parseTimeToDate(slot.openTime);
    const closeDate = parseTimeToDate(slot.closeTime);
    if (!openDate || !closeDate) {
      return { ok: false, status: 400, message: GENERIC_STAFF_FACILITY_ERROR };
    }
    resolvedSlots.push({
      id: slot.id ?? null,
      openDate,
      closeDate,
      isActive: slot.isActive,
    });
  }

  const existingSlotMap = new Map(
    existing.timeSlots.map((slot) => [slot.id, slot])
  );

  for (const slot of resolvedSlots) {
    if (slot.id !== null && !existingSlotMap.has(slot.id)) {
      return { ok: false, status: 400, message: GENERIC_STAFF_FACILITY_ERROR };
    }
  }

  const incomingIds = new Set(
    resolvedSlots
      .map((slot) => slot.id)
      .filter((id): id is number => id !== null)
  );
  const removedSlots = existing.timeSlots.filter(
    (slot) => !incomingIds.has(slot.id)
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
        bookedRemovedRows.map((row) => row.time_id)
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
              inArray(tb_facilities_time.time_id, idsToArchive)
            )
          );
      }

      if (idsToDelete.length > 0) {
        await tx
          .delete(tb_facilities_time)
          .where(
            and(
              eq(tb_facilities_time.facility_id, facilityId),
              inArray(tb_facilities_time.time_id, idsToDelete)
            )
          );
      }
    }

    await tx
      .update(tb_facilties)
      .set({
        max_player: nextMaxPlayers,
        status: nextStatus === "open",
        facility_imgpath: nextImageUrl,
        update_at: now,
      })
      .where(eq(tb_facilties.facility_id, facilityId));

    const slotsToUpdate = resolvedSlots.filter(
      (slot): slot is typeof slot & { readonly id: number } => slot.id !== null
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
              eq(tb_facilities_time.facility_id, facilityId)
            )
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
              eq(tb_facilities_time.facility_id, facilityId)
            )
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
        }))
      );
    }
  });

  if (existing.imageUrl && existing.imageUrl !== nextImageUrl) {
    await deleteUploadedFile("facilities", existing.imageUrl);
  }

  const updated = await loadAuthorizedFacilityById(userId, role, facilityId);
  if (!updated) {
    return { ok: false, status: 500, message: GENERIC_STAFF_FACILITY_ERROR };
  }

  return { ok: true, data: updated };
}

export async function toggleStaffFacilityTimeSlot(
  userId: string,
  role: UserRole,
  rawFacilityId: unknown,
  rawTimeId: unknown,
  rawInput: unknown
): Promise<ServiceResult<FacilityItemDTO>> {
  // สลับสถานะเปิด-ปิดรับจองรอบเวลาประจำวันของสนามที่เจ้าหน้าที่ดูแล
  const validOperator = await verifyActiveOperator(userId, role);
  if (!validOperator) {
    return { ok: false, status: 403, message: "ไม่มีสิทธิ์เข้าถึงข้อมูลนี้" };
  }

  const facilityId = parsePositiveIntId(rawFacilityId);
  const timeId = parsePositiveIntId(rawTimeId);
  if (
    !facilityId ||
    !timeId ||
    !isPlainObject(rawInput) ||
    typeof rawInput.isActive !== "boolean"
  ) {
    return { ok: false, status: 400, message: GENERIC_STAFF_FACILITY_ERROR };
  }

  const existing = await loadAuthorizedFacilityById(userId, role, facilityId);
  if (!existing) {
    return { ok: false, status: 404, message: GENERIC_STAFF_FACILITY_ERROR };
  }

  const slotExists = existing.timeSlots.some((slot) => slot.id === timeId);
  if (!slotExists) {
    return { ok: false, status: 404, message: GENERIC_STAFF_FACILITY_ERROR };
  }

  const nextActive = rawInput.isActive;
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(tb_facilities_time)
      .set({ status: nextActive })
      .where(
        and(
          eq(tb_facilities_time.time_id, timeId),
          eq(tb_facilities_time.facility_id, facilityId),
          eq(tb_facilities_time.is_archived, false)
        )
      );

    await tx
      .update(tb_facilties)
      .set({ update_at: now })
      .where(eq(tb_facilties.facility_id, facilityId));
  });

  const updated = await loadAuthorizedFacilityById(userId, role, facilityId);
  if (!updated) {
    return { ok: false, status: 500, message: GENERIC_STAFF_FACILITY_ERROR };
  }

  return { ok: true, data: updated };
}
