import type {
  BookingSourceType,
  BookingUsageType,
  FacilityTimeSlotOption,
  OnsiteRegistrationInput,
  SlotCapacitySummary,
  StaffBookingFilterStatus,
  StaffBookingItem,
  StaffBookingStatus,
  StaffBookingStatusMeta,
  StaffCheckinKpiSummary,
  StaffCheckinVerificationResult,
  StaffDemoProfile,
} from "@/types/checkin";

export const BOOKING_STATUS_META: Readonly<
  Record<StaffBookingStatus, StaffBookingStatusMeta>
> = {
  pending: {
    label: "รอเช็กอิน",
    badgeVariant: "warning",
  },
  checked_in: {
    label: "เช็กอินแล้ว",
    badgeVariant: "active",
  },
  forfeited: {
    label: "สละสิทธิ์/เกินเวลา",
    badgeVariant: "suspended",
  },
  cancelled: {
    label: "ยกเลิก",
    badgeVariant: "neutral",
  },
};

export const BOOKING_SOURCE_LABELS: Readonly<Record<BookingSourceType, string>> =
  {
    advance: "จองล่วงหน้า",
    onsite: "ลงทะเบียนหน้าสนาม",
  };

export const BOOKING_USAGE_LABELS: Readonly<Record<BookingUsageType, string>> = {
  individual: "เดี่ยว",
  group: "กลุ่ม",
};

export const STATUS_FILTER_OPTIONS: readonly {
  readonly value: StaffBookingFilterStatus;
  readonly label: string;
}[] = [
  { value: "all", label: "ทุกสถานะ" },
  { value: "pending", label: "รอเช็กอิน" },
  { value: "checked_in", label: "เช็กอินแล้ว" },
  { value: "forfeited", label: "สละสิทธิ์/เกินเวลา" },
  { value: "cancelled", label: "ยกเลิก" },
];

export function parseTimeToMinutes(timeStr: string): number {
  // แปลงเวลา HH:mm เป็นจำนวนนาทีตั้งแต่เที่ยงคืนสำหรับเปรียบเทียบรอบเวลา
  const [hoursRaw, minutesRaw] = timeStr.split(":");
  const hours = Number(hoursRaw);
  const minutes = Number(minutesRaw);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return 0;
  return hours * 60 + minutes;
}

export function getBangkokMinutes(date: Date = new Date()): number {
  // คืนค่านับเวลาอ้างอิงเป็นนาทีของวันปัจจุบันตามเขตเวลา Asia/Bangkok
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const hourRaw = Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  const minuteRaw = Number(
    parts.find((part) => part.type === "minute")?.value ?? 0
  );
  const hour = Number.isNaN(hourRaw) ? 0 : hourRaw % 24;
  const minute = Number.isNaN(minuteRaw) ? 0 : minuteRaw;
  return hour * 60 + minute;
}

export function getReferenceMinutes(now: Date = new Date()): number {
  // คืนค่านับเวลาอ้างอิงเป็นนาทีของวันปัจจุบัน
  return getBangkokMinutes(now);
}

export function isValidTimeHHMM(value: string): boolean {
  // ตรวจสอบรูปแบบเวลา HH:mm ในช่วง 00:00 - 23:59
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function getCurrentActiveSlot(
  slots: readonly FacilityTimeSlotOption[],
  nowMinutes: number
): FacilityTimeSlotOption | null {
  // ค้นหารอบเวลาที่กำลังเปิดใช้งานอยู่ ณ เวลาปัจจุบัน หรือรอบถัดไปที่ใกล้ที่สุด
  const runningSlot = slots.find((slot) => {
    const start = parseTimeToMinutes(slot.openTime);
    const end = parseTimeToMinutes(slot.closeTime);
    return nowMinutes >= start && nowMinutes < end;
  });
  if (runningSlot) return runningSlot;

  const upcomingSlot = slots.find(
    (slot) => parseTimeToMinutes(slot.openTime) > nowMinutes
  );
  return upcomingSlot ?? slots[0] ?? null;
}

export function isBookingOverdue(
  booking: StaffBookingItem,
  graceMinutes: number,
  nowMinutes: number
): boolean {
  // ตรวจว่ารายการที่รอเช็กอินเลยกำหนดเวลาเช็กอิน (เช่น 15 นาทีหลังเริ่มรอบ) แล้วหรือไม่
  if (booking.status !== "pending") return false;
  const slotStart = parseTimeToMinutes(booking.openTime);
  return nowMinutes > slotStart + graceMinutes;
}

export function computeSlotOccupancy(
  bookings: readonly StaffBookingItem[],
  slotId: number,
  maxPlayers: number
): SlotCapacitySummary {
  // คำนวณจำนวนผู้เข้าใช้งานและความจุคงเหลือของรอบเวลาที่ระบุ
  const activeInSlot = bookings.filter(
    (item) =>
      item.timeSlotId === slotId &&
      (item.status === "pending" || item.status === "checked_in")
  );
  const usedPlayers = activeInSlot.reduce(
    (sum, item) => sum + item.playerCount,
    0
  );
  const remainingPlayers = Math.max(0, maxPlayers - usedPlayers);
  const occupancyPercent =
    maxPlayers > 0
      ? Math.min(100, Math.round((usedPlayers / maxPlayers) * 100))
      : 0;

  return {
    timeSlotId: slotId,
    activeBookingsCount: activeInSlot.length,
    usedPlayers,
    remainingPlayers,
    maxPlayers,
    occupancyPercent,
  };
}

export function sortBookingsForCounter(
  bookings: readonly StaffBookingItem[],
  activeSlotId: number | null
): readonly StaffBookingItem[] {
  // จัดลำดับคิวให้รอบปัจจุบันและรายการรอเช็กอินอยู่บนสุดเพื่อลดเวลาค้นหาหน้าสนาม
  const statusWeight: Readonly<Record<StaffBookingStatus, number>> = {
    pending: 0,
    checked_in: 1,
    forfeited: 2,
    cancelled: 3,
  };

  return [...bookings].sort((a, b) => {
    const aIsActiveSlot = activeSlotId !== null && a.timeSlotId === activeSlotId;
    const bIsActiveSlot = activeSlotId !== null && b.timeSlotId === activeSlotId;
    if (aIsActiveSlot !== bIsActiveSlot) {
      return aIsActiveSlot ? -1 : 1;
    }

    const weightDiff = statusWeight[a.status] - statusWeight[b.status];
    if (weightDiff !== 0) return weightDiff;

    return (
      parseTimeToMinutes(a.openTime) - parseTimeToMinutes(b.openTime) ||
      a.bookingId - b.bookingId
    );
  });
}

export function findNextAvailableSlot(
  slots: readonly FacilityTimeSlotOption[],
  bookings: readonly StaffBookingItem[],
  requiredPlayers: number,
  maxPlayers: number,
  excludeSlotId?: number
): FacilityTimeSlotOption | null {
  // ค้นหารอบเวลาที่เปิดใช้งานถัดไปซึ่งมีความจุคงเหลือเพียงพอสำหรับจำนวนผู้เข้าใช้งาน
  return (
    slots.find((slot) => {
      if (!slot.isActive || slot.timeSlotId === excludeSlotId) {
        return false;
      }
      const occupancy = computeSlotOccupancy(
        bookings,
        slot.timeSlotId,
        maxPlayers
      );
      return occupancy.remainingPlayers >= requiredPlayers;
    }) ?? null
  );
}

export function formatBangkokDateLabel(date: Date = new Date()): string {
  // แปลงวันที่ปัจจุบันเป็นข้อความภาษาไทยตามเขตเวลา Asia/Bangkok สำหรับส่วนหัวหน้าเช็กอิน
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatThaiDateLabel(date: Date = new Date()): string {
  // แปลงวันที่ปัจจุบันเป็นข้อความภาษาไทยสำหรับส่วนหัวหน้าเช็กอิน
  return formatBangkokDateLabel(date);
}

export function formatCurrentThaiTimeInput(date: Date = new Date()): string {
  // คืนค่าเวลาปัจจุบันในรูปแบบ HH:mm สำหรับค่าเริ่มต้นฟอร์มลงทะเบียนหน้าสนาม
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function formatUsageSummary(
  usageType: BookingUsageType,
  playerCount: number
): string {
  // แสดงประเภทการใช้งานพร้อมจำนวนคนเป็นภาษาไทย
  if (usageType === "individual") {
    return playerCount > 1 ? `เดี่ยว (${playerCount} คน)` : "เดี่ยว (1 คน)";
  }
  return `กลุ่ม (${playerCount} คน)`;
}

export function computeStaffCheckinKpis(
  bookings: readonly StaffBookingItem[]
): StaffCheckinKpiSummary {
  // คำนวณสรุป KPI ทั้ง 3 รายการสำหรับสนามที่เจ้าหน้าที่รับผิดชอบ
  const activeQueueBookings = bookings.filter(
    (item) => item.status !== "cancelled"
  );
  const totalBookings = activeQueueBookings.length;
  const checkedInBookings = activeQueueBookings.filter(
    (item) => item.status === "checked_in"
  );
  const checkedInCount = checkedInBookings.length;
  const onsiteCount = checkedInBookings.filter(
    (item) => item.sourceType === "onsite"
  ).length;
  const checkedInPercent =
    totalBookings > 0 ? Math.round((checkedInCount / totalBookings) * 100) : 0;

  const forfeitedCount = activeQueueBookings.filter(
    (item) => item.status === "forfeited"
  ).length;

  const pendingCount = activeQueueBookings.filter(
    (item) => item.status === "pending"
  ).length;

  return {
    totalBookings,
    checkedInCount,
    checkedInPercent,
    onsiteCount,
    forfeitedCount,
    pendingCount,
  };
}

export function filterStaffBookings(
  bookings: readonly StaffBookingItem[],
  options: {
    readonly query: string;
    readonly statusFilter: StaffBookingFilterStatus;
    readonly timeSlotFilter: number | "all";
  }
): readonly StaffBookingItem[] {
  // กรองรายการจองภายในสนามของเจ้าหน้าที่ตามคำค้นหา สถานะ และรอบเวลา
  const normalizedQuery = options.query.trim().toLowerCase();

  return bookings.filter((item) => {
    if (
      options.statusFilter !== "all" &&
      item.status !== options.statusFilter
    ) {
      return false;
    }

    if (
      options.timeSlotFilter !== "all" &&
      item.timeSlotId !== options.timeSlotFilter
    ) {
      return false;
    }

    if (!normalizedQuery) return true;

    const cleanPhone = item.bookerPhone.replaceAll("-", "").toLowerCase();
    const cleanQueryPhone = normalizedQuery.replaceAll("-", "");

    return (
      item.bookingCode.toLowerCase().includes(normalizedQuery) ||
      item.bookerName.toLowerCase().includes(normalizedQuery) ||
      item.bookerPhone.toLowerCase().includes(normalizedQuery) ||
      (cleanQueryPhone.length > 0 && cleanPhone.includes(cleanQueryPhone))
    );
  });
}

export function verifyBookingCodeForFacility(
  rawQuery: string,
  currentFacilityId: number,
  allBookings: readonly StaffBookingItem[],
  allProfiles: readonly StaffDemoProfile[]
): StaffCheckinVerificationResult | null {
  // ตรวจสอบรหัสการจองโดยจำกัดสิทธิ์เฉพาะสนามที่เจ้าหน้าที่ดูแลอยู่เท่านั้น
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;

  const normalized = trimmed.toUpperCase();

  const sameFacilityExact = allBookings.find(
    (item) =>
      item.facilityId === currentFacilityId &&
      item.bookingCode.toUpperCase() === normalized
  );
  if (sameFacilityExact) {
    return {
      kind: "matched",
      query: trimmed,
      booking: sameFacilityExact,
    };
  }

  const sameFacilityFallback = allBookings.find(
    (item) =>
      item.facilityId === currentFacilityId &&
      (item.bookingCode.toUpperCase().includes(normalized) ||
        item.bookerName.toLowerCase().includes(trimmed.toLowerCase()) ||
        item.bookerPhone.replaceAll("-", "").includes(trimmed.replaceAll("-", "")))
  );
  if (sameFacilityFallback) {
    return {
      kind: "matched",
      query: trimmed,
      booking: sameFacilityFallback,
    };
  }

  const otherFacilityMatch = allBookings.find(
    (item) =>
      item.facilityId !== currentFacilityId &&
      item.bookingCode.trim().toUpperCase() === normalized
  );
  if (otherFacilityMatch) {
    const ownerProfile = allProfiles.find(
      (profile) => profile.facility.facilityId === otherFacilityMatch.facilityId
    );
    return {
      kind: "other_facility",
      query: trimmed,
      otherFacilityName:
        ownerProfile?.facility.facilityName ?? "สนามอื่นในระบบ",
    };
  }

  const otherFacilityByPrefix = allProfiles.find(
    (profile) =>
      profile.facility.facilityId !== currentFacilityId &&
      normalized.startsWith(`${profile.facility.facilityCode.toUpperCase()}-`)
  );
  if (otherFacilityByPrefix) {
    return {
      kind: "other_facility",
      query: trimmed,
      otherFacilityName: otherFacilityByPrefix.facility.facilityName,
    };
  }

  return {
    kind: "not_found",
    query: trimmed,
  };
}

export function buildOnsiteBookingCode(
  facilityCode: string,
  existingBookings: readonly StaffBookingItem[]
): string {
  // สร้างรหัสการจองจำลองความยาวคงที่ 4 หลักสำหรับผู้ลงทะเบียนหน้าสนาม
  const nextSeq = 900 + existingBookings.length + 1;
  return `${facilityCode}-26-${String(nextSeq).padStart(4, "0")}`;
}

export function createOnsiteBookingItem(params: {
  readonly facilityId: number;
  readonly facilityCode: string;
  readonly slot: FacilityTimeSlotOption;
  readonly input: OnsiteRegistrationInput;
  readonly existingBookings: readonly StaffBookingItem[];
}): StaffBookingItem {
  // สร้างรายการเข้าใช้งานแบบลงทะเบียนหน้าสนามพร้อมตั้งสถานะเป็นเช็กอินแล้วทันที
  const maxId = params.existingBookings.reduce(
    (acc, item) => (item.bookingId > acc ? item.bookingId : acc),
    4000
  );
  const formattedTime = params.input.checkinTime.trim()
    ? `${params.input.checkinTime.trim()} น.`
    : `${formatCurrentThaiTimeInput()} น.`;

  return {
    bookingId: maxId + 1,
    facilityId: params.facilityId,
    timeSlotId: params.slot.timeSlotId,
    bookingCode: buildOnsiteBookingCode(
      params.facilityCode,
      params.existingBookings
    ),
    bookerName: params.input.fullName.trim(),
    bookerPhone: params.input.phoneNumber.trim(),
    usageType: params.input.usageType,
    playerCount: params.input.usageType === "individual" ? 1 : params.input.playerCount,
    slotLabel: params.slot.label,
    openTime: params.slot.openTime,
    closeTime: params.slot.closeTime,
    status: "checked_in",
    sourceType: "onsite",
    bookedAt: formattedTime,
    checkedInAt: formattedTime,
    note: params.input.note.trim() || "ลงทะเบียนเข้าใช้งานหน้าสนาม",
  };
}
