import type { FacilityItemDTO } from "@/types/facility";
import type {
  DayOccupancyTone,
  StaffCalendarDaySummaryDTO,
} from "@/types/staff-facility";

export const THAI_MONTH_NAMES: readonly string[] = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
] as const;

export const THAI_MONTH_SHORT_NAMES: readonly string[] = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
] as const;

export const THAI_WEEKDAY_SHORT_NAMES: readonly string[] = [
  "อา.",
  "จ.",
  "อ.",
  "พ.",
  "พฤ.",
  "ศ.",
  "ส.",
] as const;

export const MONTH_KEY_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;
export const DATE_KEY_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const BANGKOK_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function toBangkokDateKey(date: Date): string {
  // แปลง Date เป็นรหัสวันที่ YYYY-MM-DD ตามเขตเวลา Asia/Bangkok
  const parts = BANGKOK_DATE_FORMATTER.formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "2000";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function toCalendarCellDateKey(date: Date): string {
  // แปลงวันที่จากช่องปฏิทิน (Local midnight) เป็นรหัส YYYY-MM-DD
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getMonthKey(date: Date): string {
  // แปลง Date เป็นรหัสเดือน YYYY-MM
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function getBangkokTodayKey(): string {
  // คืนค่ารหัสวันที่ปัจจุบันตามเขตเวลา Asia/Bangkok
  return toBangkokDateKey(new Date());
}

export function getBangkokCurrentMonthKey(): string {
  // คืนค่ารหัสเดือนปัจจุบัน (YYYY-MM) ตามเขตเวลา Asia/Bangkok
  return getBangkokTodayKey().slice(0, 7);
}

export function parseMonthKey(
  monthKey: string
): { readonly year: number; readonly monthIndex: number } | null {
  // ตรวจสอบและแยกรหัสเดือน YYYY-MM เป็นปี ค.ศ. และดัชนีเดือน (0-11)
  const match = MONTH_KEY_PATTERN.exec(monthKey.trim());
  if (!match) return null;
  const year = Number.parseInt(match[1] ?? "0", 10);
  const month = Number.parseInt(match[2] ?? "0", 10);
  if (!Number.isSafeInteger(year) || year < 2000 || year > 2100) return null;
  return { year, monthIndex: month - 1 };
}

export function parseDateKeyToLocalDate(dateKey: string): Date | null {
  // แปลง YYYY-MM-DD เป็น Date ที่เที่ยงคืนเวลาท้องถิ่นสำหรับส่งให้ปฏิทิน
  const match = DATE_KEY_PATTERN.exec(dateKey.trim());
  if (!match) return null;
  const year = Number.parseInt(match[1] ?? "0", 10);
  const monthIndex = Number.parseInt(match[2] ?? "0", 10) - 1;
  const day = Number.parseInt(match[3] ?? "0", 10);
  const date = new Date(year, monthIndex, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== monthIndex ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function formatThaiMonthYearBE(
  year: number,
  monthIndex: number
): string {
  // แสดงชื่อเดือนและปี พ.ศ. เช่น "ธันวาคม 2569"
  const monthName = THAI_MONTH_NAMES[monthIndex] ?? "";
  return `${monthName} ${year + 543}`;
}

export function formatThaiFullDateBE(dateKey: string): string {
  // แสดงวันที่แบบย่อภาษาไทย พ.ศ. เช่น "พฤ. 12 พ.ย. 2569"
  const parsed = parseDateKeyToLocalDate(dateKey);
  if (!parsed) return dateKey;
  const weekday = THAI_WEEKDAY_SHORT_NAMES[parsed.getDay()] ?? "";
  const day = parsed.getDate();
  const month = THAI_MONTH_SHORT_NAMES[parsed.getMonth()] ?? "";
  const yearBE = parsed.getFullYear() + 543;
  return `${weekday} ${day} ${month} ${yearBE}`;
}

export function getDayOccupancyTone(
  daySummary: StaffCalendarDaySummaryDTO | undefined,
  facility: FacilityItemDTO
): DayOccupancyTone {
  // คำนวณโทนสีสถานะของวันจากสถานะสนามและยอดจองจริงของแต่ละรอบ
  if (facility.status === "maintenance") {
    return "closed";
  }

  if (!daySummary || daySummary.activeBookings === 0) {
    return "available";
  }

  const activeSlots = facility.timeSlots.filter((slot) => slot.isActive);
  if (activeSlots.length > 0) {
    const statByTimeId = new Map(
      daySummary.slotStats.map((stat) => [stat.timeId, stat])
    );
    const allActiveSlotsFull = activeSlots.every((slot) => {
      const stat = statByTimeId.get(slot.id);
      return (stat?.activeHeadcount ?? 0) >= facility.maxPlayers;
    });

    if (allActiveSlotsFull) {
      return "full";
    }
  }

  return "booked";
}

export function buildCheckinSearchHref(bookingCode: string): string {
  // สร้างลิงก์ไปยังหน้าเช็กอินสนามพร้อมแนบรหัสการจองใน query string
  const trimmed = bookingCode.trim();
  if (!trimmed) return "/staff/checkin";
  return `/staff/checkin?code=${encodeURIComponent(trimmed)}`;
}
