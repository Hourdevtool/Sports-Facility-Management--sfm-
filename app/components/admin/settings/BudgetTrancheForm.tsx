"use client";

import * as React from "react";
import { AlertCircle, Check, Loader2 } from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Skeleton } from "@/app/components/ui/skeleton";
import { ThaiDateInput } from "@/app/components/ui/ThaiDateInput";
import { formatBaht, parseAmountInput } from "@/lib/budget/format";
import { cn } from "@/lib/utils";
import {
  BUDGET_SOURCE_OPTIONS,
  BUDGET_SOURCE_OTHER,
  BUDGET_SOURCE_SHORT_LABELS,
  type BudgetSourceOption,
  type BudgetTranche,
  type CreateBudgetTranchePayload,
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
  readonly editingTranche?: BudgetTranche | null;
  readonly onCancelEdit?: () => void;
  readonly onAddTranche: (
    data: CreateBudgetTranchePayload
  ) => void | boolean | Promise<void | boolean>;
  readonly onUpdateTranche?: (
    trancheId: string,
    data: CreateBudgetTranchePayload
  ) => void | boolean | Promise<void | boolean>;
}

// แยกค่า source เดิมออกเป็นตัวเลือกมาตรฐาน หรือ "อื่นๆ" + ข้อความกำหนดเอง
function resolveInitialSource(source?: string): {
  option: BudgetSourceOption | "";
  custom: string;
} {
  // แปลงแหล่งที่มาของงบจากฐานข้อมูลให้ตรงกับตัวเลือกในฟอร์มหรือช่องระบุเอง
  if (!source) return { option: "", custom: "" };
  const matched = BUDGET_SOURCE_OPTIONS.find(
    (item) => item !== BUDGET_SOURCE_OTHER && item === source
  );
  if (matched) return { option: matched, custom: "" };
  return { option: BUDGET_SOURCE_OTHER, custom: source };
}

export function BudgetTrancheForm({
  fiscalYear,
  disabled = false,
  disabledReason,
  isSubmitting = false,
  editingTranche = null,
  onCancelEdit,
  onAddTranche,
  onUpdateTranche,
}: BudgetTrancheFormProps) {
  // ฟอร์มเพิ่มหรือแก้ไขรายการก้อนงบประมาณพร้อมตรวจสอบความถูกต้อง
  const amountId = React.useId();
  const sourceId = React.useId();
  const customSourceId = React.useId();
  const receivedDateId = React.useId();
  const descriptionId = React.useId();

  const isEditMode = Boolean(editingTranche);
  const initialSource = resolveInitialSource(editingTranche?.source);

  const amountRef = React.useRef<HTMLInputElement | null>(null);
  const sourceButtonRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const customSourceRef = React.useRef<HTMLInputElement | null>(null);
  const dateContainerRef = React.useRef<HTMLDivElement | null>(null);
  const descriptionRef = React.useRef<HTMLTextAreaElement | null>(null);

  const [amountInput, setAmountInput] = React.useState<string>(
    editingTranche ? editingTranche.amount.toLocaleString("en-US") : ""
  );
  const [sourceOption, setSourceOption] = React.useState<
    BudgetSourceOption | ""
  >(initialSource.option);
  const [customSource, setCustomSource] = React.useState<string>(
    initialSource.custom
  );
  const [receivedDateInput, setReceivedDateInput] = React.useState<string>(
    editingTranche?.receivedDate ?? ""
  );
  const [descriptionInput, setDescriptionInput] = React.useState<string>(
    editingTranche?.description ?? ""
  );
  const [errors, setErrors] = React.useState<TrancheFormErrors>({});

  // เลือกแหล่งที่มาพร้อมล้าง error ที่เกี่ยวข้อง
  const selectSourceOption = (option: BudgetSourceOption) => {
    // อัปเดตตัวเลือกแหล่งที่มาของงบและล้างข้อความแจ้งเตือนที่เกี่ยวข้อง
    setSourceOption(option);
    if (option !== BUDGET_SOURCE_OTHER) {
      setCustomSource("");
    }
    if (errors.source || errors.customSource) {
      setErrors((prev) => ({
        ...prev,
        source: undefined,
        customSource: undefined,
      }));
    }
  };

  // รองรับปุ่มลูกศรใน radiogroup ตามมาตรฐาน WAI-ARIA (roving tabIndex)
  const handleSourceKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    // รองรับการเลื่อนเลือกแหล่งที่มาของงบด้วยปุ่มลูกศรบนคีย์บอร์ด
    if (fieldsDisabled) return;
    const total = BUDGET_SOURCE_OPTIONS.length;
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % total;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + total) % total;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    const nextOption = BUDGET_SOURCE_OPTIONS[nextIndex];
    selectSourceOption(nextOption);
    sourceButtonRefs.current[nextIndex]?.focus();
  };

  const isOtherSource = sourceOption === BUDGET_SOURCE_OTHER;
  const fieldsDisabled = disabled || isSubmitting;

  const parsedPreview = React.useMemo(
    () => parseAmountInput(amountInput),
    [amountInput]
  );
  const showAmountPreview =
    Number.isFinite(parsedPreview) && parsedPreview > 0;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    // ตรวจสอบข้อมูลก้อนงบประมาณ โฟกัสฟิลด์ที่ผิดพลาด และส่งบันทึก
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
      // เลื่อนโฟกัสไปยังฟิลด์แรกที่ไม่ผ่านการตรวจสอบทันที
      if (nextErrors.amount) {
        amountRef.current?.focus();
      } else if (nextErrors.source) {
        sourceButtonRefs.current[0]?.focus();
      } else if (nextErrors.customSource) {
        customSourceRef.current?.focus();
      } else if (nextErrors.receivedDate) {
        dateContainerRef.current?.querySelector("select")?.focus();
      } else if (nextErrors.description) {
        descriptionRef.current?.focus();
      }
      return;
    }

    const resolvedSource = isOtherSource ? customSource.trim() : sourceOption;
    const payload: CreateBudgetTranchePayload = {
      amount: Math.round(parsedAmount * 100) / 100,
      receivedDate: receivedDateInput,
      source: resolvedSource,
      description: descriptionInput.trim(),
    };

    if (editingTranche && onUpdateTranche) {
      await onUpdateTranche(editingTranche.id, payload);
      return;
    }

    const ok = await onAddTranche(payload);
    if (ok === false) return;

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
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-primary text-base font-bold tracking-tight text-slate-950">
            {isEditMode
              ? `แก้ไขก้อนงบ · ปีงบประมาณ ${fiscalYear ?? ""}`
              : fiscalYear
                ? `เพิ่มก้อนงบ · ปีงบประมาณ ${fiscalYear}`
                : "เพิ่มก้อนงบประมาณ"}
          </h2>
          {isEditMode ? (
            <span className="shrink-0 rounded-full bg-brand-blue/10 px-2.5 py-0.5 font-secondary text-xs font-semibold text-brand-blue">
              โหมดแก้ไข
            </span>
          ) : null}
        </div>
        <p className="mt-1 font-secondary text-xs leading-relaxed text-slate-500">
          {disabled && disabledReason
            ? disabledReason
            : isEditMode
              ? "ปรับปรุงจำนวนเงิน แหล่งที่มา วันที่ได้รับ หรือรายละเอียดของรายการนี้"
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
              ref={amountRef}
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
              className="rounded-[8px] border-slate-300 bg-white pl-8 tabular-nums placeholder:text-slate-400 hover:border-slate-400"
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

        {/* Budget Source Horizontal Wrapped Segmented Control */}
        <div className="space-y-1.5">
          <Label
            id={`${sourceId}-label`}
            className="text-xs font-medium text-slate-700"
          >
            แหล่งที่มาของงบ
          </Label>
          <div
            role="radiogroup"
            aria-labelledby={`${sourceId}-label`}
            aria-invalid={Boolean(errors.source)}
            aria-describedby={errors.source ? `${sourceId}-error` : undefined}
            className={cn(
              "flex flex-wrap gap-1.5 rounded-[8px] bg-slate-200/65 p-1.5 transition-colors",
              errors.source && "ring-2 ring-destructive/40"
            )}
          >
            {BUDGET_SOURCE_OPTIONS.map((option, index) => {
              const isSelected = sourceOption === option;
              const isTabStop = sourceOption ? isSelected : index === 0;
              return (
                <button
                  key={option}
                  ref={(node) => {
                    sourceButtonRefs.current[index] = node;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={isTabStop ? 0 : -1}
                  disabled={fieldsDisabled}
                  title={option}
                  onClick={() => selectSourceOption(option)}
                  onKeyDown={(event) => handleSourceKeyDown(event, index)}
                  className={cn(
                    "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] px-2.5 font-secondary text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 disabled:cursor-not-allowed",
                    isSelected
                      ? "bg-white text-slate-950 shadow-[0_1px_2px_rgba(15,23,42,0.08)] ring-1 ring-brand-blue/40"
                      : "text-slate-600 hover:bg-white/60 hover:text-slate-900"
                  )}
                >
                  <span>{BUDGET_SOURCE_SHORT_LABELS[option]}</span>
                  {isSelected ? (
                    <Check
                      className="size-3 shrink-0 text-brand-blue"
                      strokeWidth={2.5}
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
          {sourceOption && !isOtherSource ? (
            <p className="font-secondary text-xs leading-snug text-slate-500">
              บันทึกเป็น: <span className="text-slate-700">{sourceOption}</span>
            </p>
          ) : null}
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
                ref={customSourceRef}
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
                className="rounded-[8px] border-slate-300 bg-white placeholder:text-slate-400 hover:border-slate-400"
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
          <div ref={dateContainerRef}>
            <ThaiDateInput
              id={receivedDateId}
              disabled={fieldsDisabled}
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
            รายละเอียดเพิ่มเติม{" "}
            <span className="font-normal text-slate-400">(ไม่บังคับ)</span>
          </Label>
          <textarea
            ref={descriptionRef}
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
            className="flex w-full min-w-0 resize-none rounded-[8px] border border-slate-300 bg-white px-3.5 py-2.5 font-secondary text-sm leading-relaxed text-slate-900 caret-brand-blue transition-[border-color,box-shadow] duration-150 outline-none selection:bg-brand-yellow/40 selection:text-slate-900 placeholder:text-slate-400 hover:border-slate-400 focus-visible:border-brand-blue focus-visible:ring-3 focus-visible:ring-brand-blue/20 disabled:cursor-not-allowed aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/15"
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

        <div className={cn("flex gap-2.5", isEditMode && "pt-1")}>
          {isEditMode && onCancelEdit ? (
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={onCancelEdit}
              className="h-11 shrink-0 rounded-[8px] border-slate-300 bg-white px-4 font-primary text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </Button>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            disabled={fieldsDisabled}
            className="h-11 min-w-0 flex-1 shrink rounded-[8px] font-primary text-sm font-semibold"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>กำลังบันทึก...</span>
              </>
            ) : isEditMode ? (
              "บันทึกการแก้ไข"
            ) : fiscalYear ? (
              `บันทึกเข้าปี ${fiscalYear}`
            ) : (
              "บันทึกก้อนงบ"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

// Skeleton ของฟอร์มก้อนงบประมาณ (ใช้ซ้ำร่วมกับ Workspace Skeleton ได้เลย)
export function BudgetTrancheFormSkeleton() {
  // แสดงโครงร่างระหว่างรอโหลดฟอร์มก้อนงบประมาณ
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="space-y-2">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-3.5 w-60" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-11 w-full rounded-[8px]" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-28 w-full rounded-[8px]" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-3.5 w-20" />
        <Skeleton className="h-11 w-full rounded-[8px]" />
      </div>
      <Skeleton className="h-11 w-full rounded-[8px]" />
    </div>
  );
}

export default BudgetTrancheForm;
