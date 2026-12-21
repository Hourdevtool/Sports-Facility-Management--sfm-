"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

import { getThaiYearRange } from "@/lib/budget/format";
import { cn } from "@/lib/utils";

const THAI_MONTHS: readonly { readonly value: number; readonly label: string }[] =
  [
    { value: 1, label: "มกราคม" },
    { value: 2, label: "กุมภาพันธ์" },
    { value: 3, label: "มีนาคม" },
    { value: 4, label: "เมษายน" },
    { value: 5, label: "พฤษภาคม" },
    { value: 6, label: "มิถุนายน" },
    { value: 7, label: "กรกฎาคม" },
    { value: 8, label: "สิงหาคม" },
    { value: 9, label: "กันยายน" },
    { value: 10, label: "ตุลาคม" },
    { value: 11, label: "พฤศจิกายน" },
    { value: 12, label: "ธันวาคม" },
  ];

interface DateParts {
  readonly day: string;
  readonly month: string;
  readonly beYear: string;
}

function getDaysInMonth(ceYear: number, month: number): number {
  // คำนวณจำนวนวันสูงสุดในเดือนและปี ค.ศ. ที่ระบุ
  if (!month) return 31;
  const safeYear = ceYear || 2024;
  return new Date(safeYear, month, 0).getDate();
}

function parseIsoParts(value: string): DateParts {
  // แยกสตริงวันที่ ISO (YYYY-MM-DD) ออกเป็นวัน เดือน และปี พ.ศ.
  if (!value) {
    return { day: "", month: "", beYear: "" };
  }
  const [y, m, d] = value.split("-");
  const ceYear = Number(y);
  const monthNum = Number(m);
  const dayNum = Number(d);

  if (
    !Number.isFinite(ceYear) ||
    !Number.isFinite(monthNum) ||
    !Number.isFinite(dayNum)
  ) {
    return { day: "", month: "", beYear: "" };
  }

  return {
    day: String(dayNum),
    month: String(monthNum),
    beYear: String(ceYear + 543),
  };
}

function padTwo(n: number): string {
  // เติมเลข 0 นำหน้าให้ตัวเลขมี 2 หลักเสมอ
  return String(n).padStart(2, "0");
}

export interface ThaiDateInputProps {
  readonly id?: string;
  readonly value: string; // YYYY-MM-DD (Gregorian ISO) or ""
  readonly onChange: (isoDate: string) => void;
  readonly disabled?: boolean;
  readonly invalid?: boolean;
  readonly describedBy?: string;
  readonly ariaLabelPrefix?: string;
  readonly className?: string;
}

export function ThaiDateInput({
  id,
  value,
  onChange,
  disabled = false,
  invalid = false,
  describedBy,
  ariaLabelPrefix = "วันที่",
  className,
}: ThaiDateInputProps) {
  // ช่องเลือกวันที่แบบแยก วัน / เดือนภาษาไทย / ปี พ.ศ. แล้วแปลงเป็นค่า ISO ส่งกลับ
  const [draft, setDraft] = React.useState<DateParts>({
    day: "",
    month: "",
    beYear: "",
  });

  // When parent passes a complete ISO date, derive directly from props;
  // when parent value is empty, display partial draft selection.
  const parts: DateParts = value ? parseIsoParts(value) : draft;

  const ceYearNum = parts.beYear ? Number(parts.beYear) - 543 : 0;
  const monthNum = parts.month ? Number(parts.month) : 0;
  const maxDays = getDaysInMonth(ceYearNum, monthNum);

  // จำช่วงปีสูงสุด/ต่ำสุดที่เคยเปิดใช้งาน เพื่อไม่ให้ตัวเลือกปีหดหายเมื่อเปลี่ยนปีหรือเคลียร์ค่า
  const currentSelectedBe = parts.beYear ? Number(parts.beYear) : undefined;
  const [expandedMaxBe, setExpandedMaxBe] = React.useState<number | undefined>(
    currentSelectedBe
  );
  React.useEffect(() => {
    // ขยายขอบเขตปี พ.ศ. สูงสุดเมื่อพบค่าปีที่เลือกเกินช่วงเดิม
    if (
      currentSelectedBe &&
      Number.isFinite(currentSelectedBe) &&
      (expandedMaxBe === undefined || currentSelectedBe > expandedMaxBe)
    ) {
      setExpandedMaxBe(currentSelectedBe);
    }
  }, [currentSelectedBe, expandedMaxBe]);

  // คำนวณช่วงปี พ.ศ. แบบ dynamic (ไม่ hardcode ปีสิ้นสุด)
  const yearOptions = React.useMemo(() => {
    // สร้างรายการตัวเลือกปี พ.ศ. ตามช่วงปีที่คำนวณได้
    const anchor =
      currentSelectedBe && expandedMaxBe
        ? Math.max(currentSelectedBe, expandedMaxBe)
        : currentSelectedBe ?? expandedMaxBe;
    return getThaiYearRange(anchor);
  }, [currentSelectedBe, expandedMaxBe]);

  const handlePartChange = (field: keyof DateParts, nextVal: string) => {
    // อัปเดตส่วนประกอบของวันที่ และส่งค่า ISO กลับเมื่อเลือกครบทั้งวัน เดือน ปี
    const next: DateParts = { ...parts, [field]: nextVal };

    if (!next.day || !next.month || !next.beYear) {
      setDraft(next);
      if (value) onChange("");
      return;
    }

    const nextCeYear = Number(next.beYear) - 543;
    const nextMonthNum = Number(next.month);
    const clampedDay = Math.min(
      Number(next.day),
      getDaysInMonth(nextCeYear, nextMonthNum)
    );

    const completeParts: DateParts = {
      day: String(clampedDay),
      month: next.month,
      beYear: next.beYear,
    };
    setDraft(completeParts);
    onChange(`${nextCeYear}-${padTwo(nextMonthNum)}-${padTwo(clampedDay)}`);
  };

  const selectClassName =
    "h-11 w-full cursor-pointer appearance-none bg-transparent pr-7 pl-3 font-secondary text-sm text-slate-900 tabular-nums outline-none focus-visible:bg-brand-blue/5 disabled:cursor-not-allowed";

  return (
    <div
      id={id}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className={cn(
        "grid grid-cols-[minmax(72px,0.75fr)_minmax(120px,1.35fr)_minmax(88px,0.9fr)] divide-x divide-slate-200 overflow-hidden rounded-[8px] border bg-white transition-[border-color,box-shadow] duration-150 focus-within:border-brand-blue focus-within:ring-3 focus-within:ring-brand-blue/20",
        invalid
          ? "border-destructive ring-3 ring-destructive/15"
          : "border-slate-300 hover:border-slate-400",
        disabled && "bg-slate-50/70",
        className
      )}
    >
      {/* Day */}
      <div className="relative">
        <select
          aria-label={`${ariaLabelPrefix} - วัน`}
          disabled={disabled}
          value={parts.day}
          // อัปเดตค่าวันที่เมื่อผู้ใช้เลือกวันใหม่
          onChange={(event) => handlePartChange("day", event.target.value)}
          className={cn(selectClassName, !parts.day && "text-slate-400")}
        >
          <option value="">วัน</option>
          {Array.from({ length: maxDays }, (_, idx) => idx + 1).map((d) => (
            // สร้างตัวเลือกวันที่แต่ละวันตามจำนวนวันสูงสุดของเดือน
            <option key={d} value={String(d)}>
              {d}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
      </div>

      {/* Thai Month */}
      <div className="relative">
        <select
          aria-label={`${ariaLabelPrefix} - เดือน`}
          disabled={disabled}
          value={parts.month}
          // อัปเดตค่าเดือนเมื่อผู้ใช้เลือกเดือนใหม่
          onChange={(event) => handlePartChange("month", event.target.value)}
          className={cn(selectClassName, !parts.month && "text-slate-400")}
        >
          <option value="">เดือน</option>
          {THAI_MONTHS.map((m) => (
            // สร้างตัวเลือกเดือนภาษาไทยทั้ง 12 เดือน
            <option key={m.value} value={String(m.value)}>
              {m.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
      </div>

      {/* Thai Buddhist Era Year */}
      <div className="relative">
        <select
          aria-label={`${ariaLabelPrefix} - ปี พ.ศ.`}
          disabled={disabled}
          value={parts.beYear}
          // อัปเดตค่าปี พ.ศ. เมื่อผู้ใช้เลือกปีใหม่
          onChange={(event) => handlePartChange("beYear", event.target.value)}
          className={cn(selectClassName, !parts.beYear && "text-slate-400")}
        >
          <option value="">พ.ศ.</option>
          {yearOptions.map((y) => (
            // สร้างตัวเลือกปี พ.ศ. จากช่วงที่คำนวณไว้
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

export default ThaiDateInput;
