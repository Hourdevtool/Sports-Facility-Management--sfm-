"use client";

import * as React from "react";
import { AlertCircle, ChevronDown } from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { Label } from "@/app/components/ui/label";
import { ThaiDateInput } from "@/app/components/ui/ThaiDateInput";
import {
  getDefaultDatesForThaiFiscalYear,
  getFiscalYearOptions,
} from "@/lib/budget/format";

interface FiscalFormErrors {
  fiscalYear?: string;
  startDate?: string;
  endDate?: string;
}

export interface FiscalYearSheetFormProps {
  readonly mode: "create" | "edit";
  readonly existingYears: readonly string[];
  readonly initialYear?: string;
  readonly initialStartDate?: string;
  readonly initialEndDate?: string;
  readonly onCancel?: () => void;
  readonly onSubmit: (data: {
    readonly fiscalYear: string;
    readonly startDate: string;
    readonly endDate: string;
  }) => void;
}

export function FiscalYearSheetForm({
  mode,
  existingYears,
  initialYear = "",
  initialStartDate = "",
  initialEndDate = "",
  onCancel,
  onSubmit,
}: FiscalYearSheetFormProps) {
  // ฟอร์มสร้างปีงบประมาณใหม่หรือแก้ไขวันเริ่มต้น-สิ้นสุดของปีงบประมาณ
  const yearId = React.useId();
  const startDateId = React.useId();
  const endDateId = React.useId();

  const [fiscalYear, setFiscalYear] = React.useState<string>(initialYear);
  const [startDate, setStartDate] = React.useState<string>(initialStartDate);
  const [endDate, setEndDate] = React.useState<string>(initialEndDate);
  const [errors, setErrors] = React.useState<FiscalFormErrors>({});

  const existingSet = React.useMemo(
    () => new Set(existingYears),
    [existingYears]
  );

  const availableYears = React.useMemo(
    () =>
      getFiscalYearOptions(existingYears).filter(
        (year) => !existingSet.has(year)
      ),
    [existingYears, existingSet]
  );

  const handleYearChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    // เติมวันเริ่มต้น-สิ้นสุดมาตรฐานของปีงบประมาณไทยให้อัตโนมัติเมื่อเลือกปี
    const nextYear = event.target.value;
    const defaults = getDefaultDatesForThaiFiscalYear(nextYear);
    setFiscalYear(nextYear);
    setStartDate(defaults.startDate);
    setEndDate(defaults.endDate);
    setErrors({});
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    // ตรวจสอบความถูกต้องของปีงบประมาณและช่วงวันที่ก่อนส่งข้อมูล
    event.preventDefault();
    const nextErrors: FiscalFormErrors = {};

    if (mode === "create") {
      if (!fiscalYear) {
        nextErrors.fiscalYear = "กรุณาเลือกปีงบประมาณ";
      } else if (existingSet.has(fiscalYear)) {
        nextErrors.fiscalYear = `มีปีงบประมาณ ${fiscalYear} อยู่ในระบบแล้ว`;
      }
    }

    if (!startDate) {
      nextErrors.startDate = "กรุณาเลือกวันเริ่มต้นให้ครบถ้วน";
    }

    if (!endDate) {
      nextErrors.endDate = "กรุณาเลือกวันสิ้นสุดให้ครบถ้วน";
    } else if (startDate && endDate <= startDate) {
      nextErrors.endDate = "วันสิ้นสุดต้องอยู่หลังวันเริ่มต้น";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSubmit({ fiscalYear, startDate, endDate });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="space-y-5">
        {mode === "create" ? (
          <div className="space-y-2">
            <Label htmlFor={yearId} className="text-sm font-medium text-slate-900">
              ปีงบประมาณ (พ.ศ.)
            </Label>
            <div className="relative">
              <select
                id={yearId}
                name="fiscal_year"
                value={fiscalYear}
                onChange={handleYearChange}
                aria-invalid={Boolean(errors.fiscalYear)}
                aria-describedby={
                  errors.fiscalYear ? `${yearId}-error` : undefined
                }
                className="flex h-11 w-full cursor-pointer appearance-none rounded-[12px] border border-slate-200 bg-white px-3.5 pr-10 font-secondary text-sm font-medium text-slate-900 tabular-nums transition-[border-color,box-shadow] duration-150 outline-none hover:border-slate-300 focus-visible:border-brand-blue focus-visible:ring-3 focus-visible:ring-brand-blue/20 aria-invalid:border-destructive"
              >
                <option value="">เลือกปีงบประมาณ</option>
                {availableYears.map((year) => (
                  <option key={year} value={year}>
                    ปีงบประมาณ {year}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
            </div>
            <p className="font-secondary text-xs text-slate-500">
              ระบบจะเติมช่วงวันมาตรฐาน (1 ต.ค. – 30 ก.ย.) ให้อัตโนมัติเมื่อเลือกปี
            </p>
            {errors.fiscalYear ? (
              <p
                id={`${yearId}-error`}
                className="flex items-center gap-1.5 font-secondary text-xs text-destructive"
              >
                <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{errors.fiscalYear}</span>
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-2">
          <Label
            htmlFor={startDateId}
            className="text-sm font-medium text-slate-900"
          >
            วันเริ่มต้น
          </Label>
          <ThaiDateInput
            id={startDateId}
            value={startDate}
            onChange={(iso) => {
              setStartDate(iso);
              if (errors.startDate || errors.endDate) {
                setErrors((prev) => ({
                  ...prev,
                  startDate: undefined,
                  endDate: undefined,
                }));
              }
            }}
            invalid={Boolean(errors.startDate)}
            describedBy={errors.startDate ? `${startDateId}-error` : undefined}
            ariaLabelPrefix="วันเริ่มต้น"
          />
          {errors.startDate ? (
            <p
              id={`${startDateId}-error`}
              className="flex items-center gap-1.5 font-secondary text-xs text-destructive"
            >
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.startDate}</span>
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label
            htmlFor={endDateId}
            className="text-sm font-medium text-slate-900"
          >
            วันสิ้นสุด
          </Label>
          <ThaiDateInput
            id={endDateId}
            value={endDate}
            onChange={(iso) => {
              setEndDate(iso);
              if (errors.endDate) {
                setErrors((prev) => ({ ...prev, endDate: undefined }));
              }
            }}
            invalid={Boolean(errors.endDate)}
            describedBy={errors.endDate ? `${endDateId}-error` : undefined}
            ariaLabelPrefix="วันสิ้นสุด"
          />
          {errors.endDate ? (
            <p
              id={`${endDateId}-error`}
              className="flex items-center gap-1.5 font-secondary text-xs text-destructive"
            >
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.endDate}</span>
            </p>
          ) : null}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-end gap-2.5 pt-2">
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="h-10 rounded-[10px] border-slate-200 bg-white px-4 font-primary text-sm font-medium text-slate-700"
          >
            ยกเลิก
          </Button>
        ) : null}
        <Button
          type="submit"
          variant={mode === "create" && !onCancel ? "primary" : "secondary"}
          className="h-10 rounded-[10px] px-5 font-primary text-sm font-semibold"
        >
          {mode === "create" ? "สร้างปีงบประมาณ" : "บันทึกช่วงวันที่"}
        </Button>
      </div>
    </form>
  );
}

export default FiscalYearSheetForm;
