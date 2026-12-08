"use client";

import * as React from "react";
import { AlertCircle, ChevronDown, Loader2 } from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { ThaiDateInput } from "@/app/components/ui/ThaiDateInput";
import { formatBaht, parseAmountInput } from "@/lib/budget/format";
import { cn } from "@/lib/utils";
import {
  BUDGET_SOURCE_OPTIONS,
  BUDGET_SOURCE_OTHER,
  type BudgetSourceOption,
} from "@/types/budget";

interface TrancheFormErrors {
  amount?: string;
  source?: string;
  customSource?: string;
  receivedDate?: string;
  description?: string;
}

export interface BudgetTrancheFormProps {
  readonly fiscalYear: string | null;
  readonly disabled?: boolean;
  readonly disabledReason?: string;
  readonly isSubmitting?: boolean;
  readonly onAddTranche: (data: {
    readonly amount: number;
    readonly receivedDate: string;
    readonly source: string;
    readonly description: string;
  }) => void | Promise<void>;
}

export function BudgetTrancheForm({
  fiscalYear,
  disabled = false,
  disabledReason,
  isSubmitting = false,
  onAddTranche,
}: BudgetTrancheFormProps) {
  const amountId = React.useId();
  const sourceId = React.useId();
  const customSourceId = React.useId();
  const receivedDateId = React.useId();
  const descriptionId = React.useId();

  const [amountInput, setAmountInput] = React.useState<string>("");
  const [sourceOption, setSourceOption] = React.useState<
    BudgetSourceOption | ""
  >("");
  const [customSource, setCustomSource] = React.useState<string>("");
  const [receivedDateInput, setReceivedDateInput] = React.useState<string>("");
  const [descriptionInput, setDescriptionInput] = React.useState<string>("");
  const [errors, setErrors] = React.useState<TrancheFormErrors>({});

  const isOtherSource = sourceOption === BUDGET_SOURCE_OTHER;
  const fieldsDisabled = disabled || isSubmitting;

  const parsedPreview = React.useMemo(
    () => parseAmountInput(amountInput),
    [amountInput]
  );
  const showAmountPreview =
    Number.isFinite(parsedPreview) && parsedPreview > 0;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (fieldsDisabled) return;

    const nextErrors: TrancheFormErrors = {};
    const parsedAmount = parseAmountInput(amountInput);

    if (!amountInput.trim()) {
      nextErrors.amount = "กรุณาระบุจำนวนเงินงบประมาณ";
    } else if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = "จำนวนเงินต้องมากกว่า 0 บาท";
    } else if (parsedAmount > 999_999_999) {
      nextErrors.amount = "จำนวนเงินสูงเกินกำหนด กรุณาตรวจสอบอีกครั้ง";
    }

    if (!sourceOption) {
      nextErrors.source = "กรุณาเลือกแหล่งที่มาของงบประมาณ";
    } else if (isOtherSource) {
      const trimmedCustom = customSource.trim();
      if (!trimmedCustom) {
        nextErrors.customSource = "กรุณาระบุแหล่งที่มาของงบประมาณ";
      } else if (trimmedCustom.length > 255) {
        nextErrors.customSource = "แหล่งที่มาต้องไม่เกิน 255 ตัวอักษร";
      }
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

    const resolvedSource = isOtherSource ? customSource.trim() : sourceOption;

    await onAddTranche({
      amount: Math.round(parsedAmount * 100) / 100,
      receivedDate: receivedDateInput,
      source: resolvedSource,
      description: descriptionInput.trim(),
    });

    setAmountInput("");
    setSourceOption("");
    setCustomSource("");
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
        onSubmit={(event) => void handleSubmit(event)}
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
              disabled={fieldsDisabled}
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

        {/* Budget Source Select */}
        <div className="space-y-1.5">
          <Label
            htmlFor={sourceId}
            className="text-xs font-medium text-slate-700"
          >
            แหล่งที่มาของงบ
          </Label>
          <div className="relative">
            <select
              id={sourceId}
              name="source"
              disabled={fieldsDisabled}
              value={sourceOption}
              onChange={(event) => {
                const nextValue = event.target.value as
                  | BudgetSourceOption
                  | "";
                setSourceOption(nextValue);
                if (nextValue !== BUDGET_SOURCE_OTHER) {
                  setCustomSource("");
                }
                if (errors.source || errors.customSource) {
                  setErrors((prev) => ({
                    ...prev,
                    source: undefined,
                    customSource: undefined,
                  }));
                }
              }}
              aria-invalid={Boolean(errors.source)}
              aria-describedby={errors.source ? `${sourceId}-error` : undefined}
              className={cn(
                "flex h-11 w-full cursor-pointer appearance-none rounded-[12px] border border-slate-200 bg-white px-3.5 pr-10 font-secondary text-sm transition-[border-color,box-shadow] duration-150 outline-none hover:border-slate-300 focus-visible:border-brand-blue focus-visible:ring-3 focus-visible:ring-brand-blue/20 disabled:cursor-not-allowed aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/15",
                sourceOption ? "text-slate-900" : "text-slate-400"
              )}
            >
              <option value="">เลือกแหล่งที่มาของงบประมาณ</option>
              {BUDGET_SOURCE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
          </div>
          {errors.source ? (
            <p
              id={`${sourceId}-error`}
              className="flex items-center gap-1.5 font-secondary text-xs text-destructive"
            >
              <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{errors.source}</span>
            </p>
          ) : null}

          {/* Custom Source Input when "อื่นๆ" is selected */}
          {isOtherSource ? (
            <div className="space-y-1.5 pt-1">
              <Label
                htmlFor={customSourceId}
                className="text-xs font-medium text-slate-700"
              >
                ระบุแหล่งที่มาเพิ่มเติม
              </Label>
              <Input
                id={customSourceId}
                name="custom_source"
                type="text"
                disabled={fieldsDisabled}
                placeholder="กรอกแหล่งที่มาของงบประมาณ"
                value={customSource}
                onChange={(event) => {
                  setCustomSource(event.target.value);
                  if (errors.customSource) {
                    setErrors((prev) => ({
                      ...prev,
                      customSource: undefined,
                    }));
                  }
                }}
                aria-invalid={Boolean(errors.customSource)}
                aria-describedby={
                  errors.customSource ? `${customSourceId}-error` : undefined
                }
                className="border-slate-200 bg-white placeholder:text-slate-400"
              />
              {errors.customSource ? (
                <p
                  id={`${customSourceId}-error`}
                  className="flex items-center gap-1.5 font-secondary text-xs text-destructive"
                >
                  <AlertCircle
                    className="size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{errors.customSource}</span>
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Thai Received Date */}
        <div className="space-y-1.5">
          <Label
            htmlFor={receivedDateId}
            className="text-xs font-medium text-slate-700"
          >
            วันที่ได้รับ
          </Label>
          <div className={cn(fieldsDisabled && "pointer-events-none")}>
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
            disabled={fieldsDisabled}
            placeholder="ระบุรายละเอียดเพิ่มเติม (ถ้ามี)"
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
          disabled={fieldsDisabled}
          className="h-11 w-full rounded-[12px] font-primary text-sm font-semibold"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              <span>กำลังบันทึก...</span>
            </>
          ) : fiscalYear ? (
            `บันทึกเข้าปี ${fiscalYear}`
          ) : (
            "บันทึกก้อนงบ"
          )}
        </Button>
      </form>
    </div>
  );
}

export default BudgetTrancheForm;
