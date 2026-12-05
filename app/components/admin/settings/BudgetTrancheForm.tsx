"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { ThaiDateInput } from "@/app/components/ui/ThaiDateInput";
import { formatBaht, parseAmountInput } from "@/lib/budget/format";
import { cn } from "@/lib/utils";
import {
  BUDGET_SOURCE_CATEGORIES,
  type BudgetSourceCategory,
} from "@/types/budget";

interface TrancheFormErrors {
  amount?: string;
  receivedDate?: string;
  description?: string;
}

export interface BudgetTrancheFormProps {
  readonly fiscalYear: string | null;
  readonly disabled?: boolean;
  readonly disabledReason?: string;
  readonly onAddTranche: (data: {
    readonly amount: number;
    readonly receivedDate: string;
    readonly sourceCategory: BudgetSourceCategory;
    readonly description: string;
  }) => void;
}

export function BudgetTrancheForm({
  fiscalYear,
  disabled = false,
  disabledReason,
  onAddTranche,
}: BudgetTrancheFormProps) {
  const amountId = React.useId();
  const receivedDateId = React.useId();
  const descriptionId = React.useId();

  const [amountInput, setAmountInput] = React.useState<string>("");
  const [sourceCategory, setSourceCategory] =
    React.useState<BudgetSourceCategory>("งบอุดหนุนเทศบาล");
  const [receivedDateInput, setReceivedDateInput] = React.useState<string>("");
  const [descriptionInput, setDescriptionInput] = React.useState<string>("");
  const [errors, setErrors] = React.useState<TrancheFormErrors>({});

  const parsedPreview = React.useMemo(
    () => parseAmountInput(amountInput),
    [amountInput]
  );
  const showAmountPreview =
    Number.isFinite(parsedPreview) && parsedPreview > 0;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled) return;

    const nextErrors: TrancheFormErrors = {};
    const parsedAmount = parseAmountInput(amountInput);

    if (!amountInput.trim()) {
      nextErrors.amount = "กรุณาระบุจำนวนเงินงบประมาณ";
    } else if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = "จำนวนเงินต้องมากกว่า 0 บาท";
    } else if (parsedAmount > 999_999_999) {
      nextErrors.amount = "จำนวนเงินสูงเกินกำหนด กรุณาตรวจสอบอีกครั้ง";
    }

    if (!receivedDateInput) {
      nextErrors.receivedDate = "กรุณาเลือกวันที่ได้รับให้ครบถ้วน";
    }

    if (descriptionInput.trim().length > 255) {
      nextErrors.description = "รายละเอียดต้องไม่เกิน 255 ตัวอักษร";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onAddTranche({
      amount: Math.round(parsedAmount * 100) / 100,
      receivedDate: receivedDateInput,
      sourceCategory,
      description: descriptionInput.trim(),
    });

    setAmountInput("");
    setReceivedDateInput("");
    setDescriptionInput("");
    setErrors({});
  };

  return (
    <div>
      <div className="mb-5">
        <h2 className="font-primary text-base font-bold tracking-tight text-slate-950">
          {fiscalYear
            ? `เพิ่มก้อนงบ · ปีงบประมาณ ${fiscalYear}`
            : "เพิ่มก้อนงบประมาณ"}
        </h2>
        <p className="mt-1 font-secondary text-xs leading-relaxed text-slate-500">
          {disabled && disabledReason
            ? disabledReason
            : "ระบุจำนวนเงิน แหล่งที่มา และวันที่ได้รับเพื่อบันทึกเข้ายอดงบประมาณ"}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className={cn("space-y-4", disabled && "opacity-55")}
      >
        {/* Amount */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label
              htmlFor={amountId}
              className="text-xs font-medium text-slate-700"
            >
              จำนวนเงิน (บาท)
            </Label>
            {showAmountPreview ? (
              <span className="font-primary text-xs font-semibold text-brand-blue tabular-nums">
                {formatBaht(parsedPreview)}
              </span>
            ) : null}
          </div>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-primary text-sm font-semibold text-slate-400"
            >
              ฿
            </span>
            <Input
              id={amountId}
              name="amount"
              type="text"
              inputMode="decimal"
              disabled={disabled}
              placeholder="เช่น 100,000"
              value={amountInput}
              onChange={(event) => {
                setAmountInput(event.target.value);
                if (errors.amount) {
                  setErrors((prev) => ({ ...prev, amount: undefined }));
                }
              }}
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? `${amountId}-error` : undefined}
              className="border-slate-200 bg-white pl-8 tabular-nums placeholder:text-slate-400"
            />
          </div>
          {errors.amount ? (
            <p
              id={`${amountId}-error`}
              className="flex items-center gap-1.5 font-secondary text-xs text-destructive"
            >
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.amount}</span>
            </p>
          ) : null}
        </div>

        {/* Source Category */}
        <div className="space-y-1.5">
          <span className="block font-secondary text-xs font-medium text-slate-700">
            แหล่งที่มาของงบ
          </span>
          <div
            role="radiogroup"
            aria-label="เลือกแหล่งที่มาของงบประมาณ"
            className="grid grid-cols-2 gap-1.5"
          >
            {BUDGET_SOURCE_CATEGORIES.map((category) => {
              const isSelected = sourceCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="radio"
                  disabled={disabled}
                  aria-checked={isSelected}
                  onClick={() => setSourceCategory(category)}
                  className={cn(
                    "flex h-9 cursor-pointer items-center justify-center rounded-[10px] border px-2.5 font-secondary text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 disabled:pointer-events-none",
                    isSelected
                      ? "border-brand-blue bg-brand-blue/8 font-semibold text-brand-blue"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  )}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        {/* Thai Received Date */}
        <div className="space-y-1.5">
          <Label
            htmlFor={receivedDateId}
            className="text-xs font-medium text-slate-700"
          >
            วันที่ได้รับ
          </Label>
          <div className={cn(disabled && "pointer-events-none")}>
            <ThaiDateInput
              id={receivedDateId}
              value={receivedDateInput}
              onChange={(iso) => {
                setReceivedDateInput(iso);
                if (errors.receivedDate) {
                  setErrors((prev) => ({ ...prev, receivedDate: undefined }));
                }
              }}
              invalid={Boolean(errors.receivedDate)}
              describedBy={
                errors.receivedDate ? `${receivedDateId}-error` : undefined
              }
              ariaLabelPrefix="วันที่ได้รับ"
            />
          </div>
          {errors.receivedDate ? (
            <p
              id={`${receivedDateId}-error`}
              className="flex items-center gap-1.5 font-secondary text-xs text-destructive"
            >
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.receivedDate}</span>
            </p>
          ) : null}
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <Label
            htmlFor={descriptionId}
            className="text-xs font-medium text-slate-700"
          >
            รายละเอียดเพิ่มเติม
          </Label>
          <textarea
            id={descriptionId}
            name="description"
            rows={3}
            disabled={disabled}
            placeholder="เช่น งบอุดหนุนจากเทศบาล งวดที่ 1"
            value={descriptionInput}
            onChange={(event) => {
              setDescriptionInput(event.target.value);
              if (errors.description) {
                setErrors((prev) => ({ ...prev, description: undefined }));
              }
            }}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={
              errors.description ? `${descriptionId}-error` : undefined
            }
            className="flex w-full min-w-0 resize-y rounded-[12px] border border-slate-200 bg-white px-3.5 py-2.5 font-secondary text-sm leading-relaxed text-slate-900 caret-brand-blue transition-[border-color,box-shadow] duration-150 outline-none selection:bg-brand-yellow/40 selection:text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus-visible:border-brand-blue focus-visible:ring-3 focus-visible:ring-brand-blue/20 disabled:cursor-not-allowed aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/15"
          />
          {errors.description ? (
            <p
              id={`${descriptionId}-error`}
              className="flex items-center gap-1.5 font-secondary text-xs text-destructive"
            >
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.description}</span>
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          variant="primary"
          disabled={disabled}
          className="h-11 w-full rounded-[12px] font-primary text-sm font-semibold"
        >
          {fiscalYear ? `บันทึกเข้าปี ${fiscalYear}` : "บันทึกก้อนงบ"}
        </Button>
      </form>
    </div>
  );
}

export default BudgetTrancheForm;
