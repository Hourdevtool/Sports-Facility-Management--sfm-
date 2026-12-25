import type { FiscalYearExpiryAlert, FiscalYearRecord } from "@/types/budget";

// จำนวนวันล่วงหน้าก่อนสิ้นสุดปีงบประมาณที่จะแจ้งเตือน (1 สัปดาห์)
export const FISCAL_YEAR_EXPIRY_WARNING_DAYS = 7;

// คืนวันที่ปัจจุบันในรูปแบบ YYYY-MM-DD ตามเวลาประเทศไทย (Asia/Bangkok)
// ใช้ formatToParts เพื่อไม่พึ่งรูปแบบสตริงของแต่ละเบราว์เซอร์/OS
export function getTodayIsoBangkok(date: Date = new Date()): string {
  // แปลงวันที่เป็นรูปแบบ YYYY-MM-DD ตามเขตเวลาประเทศไทย
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? String(date.getFullYear());
  const month = parts.find((p) => p.type === "month")?.value ?? String(date.getMonth() + 1).padStart(2, "0");
  const day = parts.find((p) => p.type === "day")?.value ?? String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * คำนวณปีงบประมาณไทยปัจจุบัน (พ.ศ.) อิงเวลาประเทศไทย (UTC+7)
 * ปีงบประมาณไทยเริ่ม 1 ตุลาคม – 30 กันยายน
 */
export function getCurrentThaiFiscalYear(date: Date = new Date()): number {
  // คำนวณปีงบประมาณไทย (พ.ศ.) จากวันที่ปัจจุบันตามเวลาไทย
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "numeric",
  }).formatToParts(date);

  const ceYear = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);

  return month >= 10 ? ceYear + 544 : ceYear + 543;
}

/**
 * สร้างช่วงปี พ.ศ. แบบ dynamic สำหรับ Date Picker (ไม่มีการ hardcode ปีสิ้นสุด)
 * ขยายช่วงอัตโนมัติหากมีปีที่เลือกอยู่นอกช่วงเริ่มต้น
 */
export function getThaiYearRange(
  selectedBeYear?: number,
  pastYears = 5,
  futureYears = 10,
  referenceDate: Date = new Date()
): readonly number[] {
  // สร้างรายการช่วงปี พ.ศ. แบบไดนามิกสำหรับตัวเลือกปฏิทิน
  const currentCeYear = Number(getTodayIsoBangkok(referenceDate).slice(0, 4));
  const currentBeYear = currentCeYear + 543;

  let startYear = currentBeYear - pastYears;
  let endYear = currentBeYear + futureYears;

  if (selectedBeYear && Number.isFinite(selectedBeYear)) {
    if (selectedBeYear - 2 < startYear) startYear = selectedBeYear - 2;
    if (selectedBeYear + 5 > endYear) endYear = selectedBeYear + 5;
  }

  const years: number[] = [];
  for (let y = startYear; y <= endYear; y++) {
    years.push(y);
  }
  return years;
}

/**
 * สร้างตัวเลือกปีงบประมาณ (พ.ศ.) แบบ dynamic จากปีงบประมาณปัจจุบัน
 * และขยายปีอนาคตอัตโนมัติเกินปีสูงสุดที่มีอยู่ในระบบ เพื่อไม่ให้ปุ่มสร้างปีใหม่หาย
 */
export function getFiscalYearOptions(
  existingYears: readonly string[] = [],
  pastYears = 2,
  futureYears = 3,
  referenceDate: Date = new Date()
): readonly string[] {
  // สร้างตัวเลือกปีงบประมาณ พ.ศ. โดยอิงจากปีปัจจุบันและปีที่มีอยู่แล้ว
  const currentFiscalYear = getCurrentThaiFiscalYear(referenceDate);
  const maxExistingYear = existingYears.reduce((max, raw) => {
    // หาปีงบประมาณสูงสุดที่มีอยู่ในระบบ
    const num = Number(raw);
    return Number.isFinite(num) && num > max ? num : max;
  }, currentFiscalYear);

  const startYear = currentFiscalYear - pastYears;
  const endYear = Math.max(currentFiscalYear + futureYears, maxExistingYear + 3);
  const years: string[] = [];

  for (let y = startYear; y <= endYear; y++) {
    years.push(String(y));
  }

  return years;
}

export function formatThaiShortDate(isoDate: string): string {
  // แปลงวันที่รูปแบบ ISO เป็นวันที่แบบย่อภาษาไทย
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;

  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day)
  ) {
    return isoDate;
  }

  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return isoDate;

  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatBaht(amount: number): string {
  // จัดรูปแบบตัวเลขจำนวนเงินเป็นสกุลเงินบาทไทย
  return `฿${new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

export function parseAmountInput(raw: string): number {
  // แปลงข้อความจำนวนเงินที่ผู้ใช้กรอกเป็นตัวเลข
  const cleaned = raw.replace(/[,\s฿]/g, "");
  if (!cleaned) return Number.NaN;
  return Number(cleaned);
}

export function getDefaultDatesForThaiFiscalYear(thaiYear: string): {
  readonly startDate: string;
  readonly endDate: string;
} {
  // คำนวณวันเริ่มต้นและวันสิ้นสุดมาตรฐานของปีงบประมาณไทย (1 ต.ค. - 30 ก.ย.)
  if (!thaiYear) {
    return { startDate: "", endDate: "" };
  }
  const ceYear = Number(thaiYear) - 543;
  if (!Number.isFinite(ceYear)) {
    return { startDate: "", endDate: "" };
  }
  return {
    startDate: `${ceYear - 1}-10-01`,
    endDate: `${ceYear}-09-30`,
  };
}

// คำนวณส่วนต่างจำนวนวันระหว่างสองวันที่แบบ ISO (YYYY-MM-DD)
function diffIsoDays(fromIso: string, toIso: string): number | null {
  // คำนวณจำนวนวันต่างระหว่างวันที่ ISO สองค่า
  const fromMs = Date.parse(`${fromIso}T00:00:00.000Z`);
  const toMs = Date.parse(`${toIso}T00:00:00.000Z`);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) return null;
  return Math.round((toMs - fromMs) / 86_400_000);
}

// ตรวจสอบปีงบประมาณที่เปิดใช้งานอยู่ว่าใกล้สิ้นสุด (≤ 7 วัน), เลยกำหนดแล้ว หรือยังไม่มีปีที่เปิดใช้งาน
export function getFiscalYearExpiryAlert(
  fiscalYears: readonly FiscalYearRecord[],
  warningDays = FISCAL_YEAR_EXPIRY_WARNING_DAYS,
  todayIso: string = getTodayIsoBangkok()
): FiscalYearExpiryAlert | null {
  // ตรวจสถานะปีงบประมาณที่ใช้งานอยู่ว่าใกล้หมดอายุ หมดอายุแล้ว หรือยังไม่ได้เปิดใช้งาน
  const activeYear = fiscalYears.find((item) => item.status === "active");

  if (!activeYear) {
    return {
      urgency: "no_active",
      fiscalYear: null,
      endDate: null,
      daysRemaining: null,
    };
  }

  const daysRemaining = diffIsoDays(todayIso, activeYear.endDate);
  if (daysRemaining === null) return null;

  if (daysRemaining < 0) {
    return {
      urgency: "expired",
      fiscalYear: activeYear.fiscalYear,
      endDate: activeYear.endDate,
      daysRemaining,
    };
  }

  if (daysRemaining <= warningDays) {
    return {
      urgency: "expiring_soon",
      fiscalYear: activeYear.fiscalYear,
      endDate: activeYear.endDate,
      daysRemaining,
    };
  }

  return null;
}
