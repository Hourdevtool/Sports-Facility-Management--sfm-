"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Wrench,
} from "lucide-react";

import {
  formatCurrencyTHB,
  getApprovalTierByAmount,
  REPAIR_WORKFLOW_STEPS,
} from "@/app/components/staff/maintenance/maintenanceLabels";
import { Button } from "@/app/components/ui/Button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import {
  Progress,
  ProgressIndicator,
  ProgressTrack,
} from "@/app/components/ui/progress";
import {
  WorkflowChevronStepper,
  type WorkflowChevronStep,
} from "@/app/components/ui/WorkflowChevronStepper";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type {
  ActiveBudgetSummaryDTO,
  BudgetRequestDTO,
  BudgetRequestItemInput,
} from "@/types/budget-request";
import type { RepairSeverity } from "@/types/report";

interface DraftItemRow {
  readonly localKey: string;
  readonly itemName: string;
  readonly quantityText: string;
  readonly unitPriceText: string;
}

interface RowFieldErrors {
  readonly itemName?: string;
  readonly quantity?: string;
  readonly unitPrice?: string;
}

export interface BudgetRequestFormPanelProps {
  readonly mode: "create" | "edit";
  readonly editingRequest: BudgetRequestDTO | null;
  readonly activeBudget: ActiveBudgetSummaryDTO | null;
  readonly initialTitle?: string;
  readonly linkedRepair?: {
    readonly repairId: number;
    readonly title: string;
    readonly facilityName: string;
    readonly severityLevel?: RepairSeverity;
  } | null;
  readonly backHref: string;
  readonly backLabel: string;
  readonly onSaved: (saved: BudgetRequestDTO, mode: "create" | "edit") => void;
  readonly onCancel: () => void;
}

const CURRENCY_MAX_TWO_DECIMALS_REGEX = /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/;
const MAX_ITEMS = 50;

const APPROVAL_TIERS_REFERENCE = [
  { range: "≤ 500 บาท", approver: "ประธานชมรม (ตรวจ ≤ 24 ชม.)" },
  { range: "501 – 2,000 บาท", approver: "ประธานชมรม" },
  { range: "2,001 – 5,000 บาท", approver: "ประธาน + กรรมการ 2 คน" },
  { range: "> 5,000 บาท", approver: "มติคณะกรรมการบริหาร" },
] as const;

const BUDGET_FORM_STEPS: readonly WorkflowChevronStep[] = [
  { step: 1, shortLabel: "ยื่นคำขอเบิกงบ", detailLabel: "ระบุหัวข้อและรายการสิ่งของที่จะเบิก" },
  { step: 2, shortLabel: "ตรวจสอบงบประมาณ", detailLabel: "เหรัญญิกตรวจความถูกต้องของรายการ" },
  { step: 3, shortLabel: "อนุมัติวงเงิน", detailLabel: "ผู้มีอำนาจพิจารณาตามเกณฑ์ 4 ระดับ" },
  { step: 4, shortLabel: "เบิกจ่ายเสร็จสิ้น", detailLabel: "ดำเนินการและแนบหลักฐานใบเสร็จ" },
];

let nextRowCounter = 1;

function createEmptyRow(): DraftItemRow {
  nextRowCounter += 1;
  return {
    localKey: `row-${nextRowCounter}`,
    itemName: "",
    quantityText: "1",
    unitPriceText: "",
  };
}

function buildInitialRows(
  editingRequest: BudgetRequestDTO | null,
): DraftItemRow[] {
  if (!editingRequest || editingRequest.items.length === 0) {
    return [createEmptyRow()];
  }
  return editingRequest.items.map((item) => ({
    localKey: `existing-${item.itemId}`,
    itemName: item.itemName,
    quantityText: String(item.quantity),
    unitPriceText: String(item.unitPrice),
  }));
}

function normalizeNumberInput(raw: string): string {
  return raw.replace(/[,\s]/g, "");
}

function computeRowTotal(row: DraftItemRow): number | null {
  const qty = Number.parseInt(row.quantityText.trim(), 10);
  const priceStr = row.unitPriceText.trim();
  if (
    !Number.isSafeInteger(qty) ||
    qty < 1 ||
    priceStr === "" ||
    !CURRENCY_MAX_TWO_DECIMALS_REGEX.test(priceStr)
  ) {
    return null;
  }
  const price = Number(priceStr);
  if (!Number.isFinite(price) || price <= 0) return null;
  return Number((qty * price).toFixed(2));
}

export function BudgetRequestFormPanel({
  mode,
  editingRequest,
  activeBudget,
  initialTitle,
  linkedRepair = null,
  backHref,
  backLabel,
  onSaved,
  onCancel,
}: BudgetRequestFormPanelProps) {
  const [title, setTitle] = useState<string>(
    editingRequest?.title ?? initialTitle ?? "",
  );
  const [rows, setRows] = useState<DraftItemRow[]>(() =>
    buildInitialRows(editingRequest),
  );
  const [titleError, setTitleError] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<
    Readonly<Record<string, RowFieldErrors>>
  >({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const fieldRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  const isEdit = mode === "edit" && editingRequest !== null;
  const isResubmittingRejected = isEdit && editingRequest.status === "REJECTED";

  const validRowCount = rows.filter(
    (row) => row.itemName.trim() !== "" && computeRowTotal(row) !== null,
  ).length;

  const grandTotal = rows.reduce((sum, row) => {
    const lineTotal = computeRowTotal(row);
    return lineTotal !== null ? Number((sum + lineTotal).toFixed(2)) : sum;
  }, 0);

  const approvalTier =
    grandTotal > 0 ? getApprovalTierByAmount(grandTotal) : null;

  const remainingAfterRequest = activeBudget
    ? Number((activeBudget.remainingAmount - grandTotal).toFixed(2))
    : null;
  const budgetImpactPercent =
    activeBudget && activeBudget.remainingAmount > 0
      ? Math.min(
          100,
          Math.round((grandTotal / activeBudget.remainingAmount) * 100),
        )
      : 0;
  const isOverRemainingBudget =
    remainingAfterRequest !== null && remainingAfterRequest < 0;

  const updateRow = (
    localKey: string,
    patch: Partial<Omit<DraftItemRow, "localKey">>,
  ) => {
    setRows((prev) =>
      prev.map((row) =>
        row.localKey === localKey ? { ...row, ...patch } : row,
      ),
    );
    setRowErrors((prev) => {
      const current = prev[localKey];
      if (!current) return prev;
      const nextEntry: RowFieldErrors = {
        ...current,
        ...(patch.itemName !== undefined ? { itemName: undefined } : {}),
        ...(patch.quantityText !== undefined ? { quantity: undefined } : {}),
        ...(patch.unitPriceText !== undefined ? { unitPrice: undefined } : {}),
      };
      return { ...prev, [localKey]: nextEntry };
    });
  };

  const handleAddRow = () => {
    if (rows.length >= MAX_ITEMS) {
      notify.error(`ระบุรายการย่อยได้สูงสุด ${MAX_ITEMS} รายการต่อคำขอ`);
      return;
    }
    setRows((prev) => [...prev, createEmptyRow()]);
  };

  const handleRemoveRow = (localKey: string) => {
    setRows((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((row) => row.localKey !== localKey);
    });
    setRowErrors((prev) => {
      if (!(localKey in prev)) return prev;
      const next = { ...prev };
      delete next[localKey];
      return next;
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmittingRef.current) return;

    let nextTitleError: string | null = null;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      nextTitleError = "กรุณาระบุหัวข้อคำขอใช้งบประมาณ";
    } else if (trimmedTitle.length > 200) {
      nextTitleError = "หัวข้อคำขอต้องไม่เกิน 200 ตัวอักษร";
    }

    const nextRowErrors: Record<string, RowFieldErrors> = {};
    const validatedItems: BudgetRequestItemInput[] = [];
    let firstInvalidFieldKey: string | null = nextTitleError ? "__title__" : null;

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      const err: { itemName?: string; quantity?: string; unitPrice?: string } =
        {};

      const itemName = row.itemName.trim();
      if (!itemName) {
        err.itemName = "กรุณาระบุชื่อสิ่งของหรือค่าใช้จ่าย";
        firstInvalidFieldKey ??= `${row.localKey}:itemName`;
      } else if (itemName.length > 200) {
        err.itemName = "ชื่อรายการต้องไม่เกิน 200 ตัวอักษร";
        firstInvalidFieldKey ??= `${row.localKey}:itemName`;
      }

      const quantity = Number.parseInt(row.quantityText.trim(), 10);
      if (
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        quantity > 99_999
      ) {
        err.quantity = "ระบุจำนวนตั้งแต่ 1 ขึ้นไป";
        firstInvalidFieldKey ??= `${row.localKey}:quantity`;
      }

      const priceText = row.unitPriceText.trim();
      const unitPrice = Number(priceText);
      if (
        priceText === "" ||
        !Number.isFinite(unitPrice) ||
        unitPrice <= 0 ||
        unitPrice > 10_000_000
      ) {
        err.unitPrice = "ระบุราคามากกว่า 0 บาท";
        firstInvalidFieldKey ??= `${row.localKey}:unitPrice`;
      } else if (!CURRENCY_MAX_TWO_DECIMALS_REGEX.test(priceText)) {
        err.unitPrice = "ทศนิยมไม่เกิน 2 ตำแหน่ง";
        firstInvalidFieldKey ??= `${row.localKey}:unitPrice`;
      }

      if (err.itemName || err.quantity || err.unitPrice) {
        nextRowErrors[row.localKey] = err;
      } else {
        validatedItems.push({
          itemName,
          quantity,
          unitPrice: Number(unitPrice.toFixed(2)),
        });
      }
    }

    setTitleError(nextTitleError);
    setRowErrors(nextRowErrors);

    if (firstInvalidFieldKey) {
      if (firstInvalidFieldKey === "__title__") {
        titleInputRef.current?.focus();
      } else {
        fieldRefs.current.get(firstInvalidFieldKey)?.focus();
      }
      return;
    }

    const computedTotal = Number(
      validatedItems
        .reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)
        .toFixed(2),
    );
    const tier = getApprovalTierByAmount(computedTotal);

    isSubmittingRef.current = true;
    try {
      const confirmed = await notify.confirm({
        title: isEdit
          ? isResubmittingRejected
            ? "ยืนยันแก้ไขและส่งคำขออนุมัติใหม่"
            : "ยืนยันบันทึกการแก้ไขคำขอใช้งบประมาณ"
          : "ยืนยันส่งคำขอใช้งบประมาณ",
        description: `รายการ "${trimmedTitle}" (${validatedItems.length} รายการย่อย) รวมยอด ${formatCurrencyTHB(computedTotal)} · ${tier.tierLabel} (${tier.approver})`,
        confirmText: isEdit ? "บันทึกการแก้ไข" : "ส่งคำขอใช้งบประมาณ",
        cancelText: "กลับไปตรวจสอบ",
        tone: isOverRemainingBudget ? "warning" : "primary",
      });
      if (!confirmed) return;

      setIsSubmitting(true);

      const endpoint = isEdit
        ? `/api/budget-requests/${editingRequest.requestId}`
        : "/api/budget-requests";
      const response = await fetch(endpoint, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          repairId: !isEdit && linkedRepair ? linkedRepair.repairId : undefined,
          severityLevel:
            !isEdit && linkedRepair?.severityLevel
              ? linkedRepair.severityLevel
              : undefined,
          items: validatedItems,
        }),
      });

      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly data?: BudgetRequestDTO;
        readonly message?: string;
      } | null;

      if (!response.ok || !body?.ok || !body.data) {
        const message = body?.message ?? "ไม่สามารถบันทึกคำขอใช้งบประมาณได้";
        notify.error(message);
        return;
      }

      notify.success(
        isEdit
          ? "บันทึกการแก้ไขคำขอใช้งบประมาณเรียบร้อยแล้ว"
          : "ส่งคำขอใช้งบประมาณเรียบร้อยแล้ว",
      );
      onSaved(body.data, mode);
    } catch {
      notify.error("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="flex min-h-dvh flex-col bg-white xl:flex-row"
    >
      {/* Left Primary Form Ledger (Full-Bleed White Canvas) */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 sm:px-8">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={backHref}
                className="inline-flex min-h-9 items-center gap-1.5 font-secondary text-xs font-semibold text-slate-600 transition-colors hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{backLabel}</span>
              </Link>
              {isEdit ? (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    /
                  </span>
                  <span className="font-primary text-xs font-bold text-slate-600 tabular-nums">
                    แก้ไข #{editingRequest.requestId}
                  </span>
                </>
              ) : null}
            </div>
            <h1 className="font-primary text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              {isEdit
                ? `แก้ไขคำขอเบิกงบประมาณ #${editingRequest.requestId}`
                : "ยื่นคำขอเบิกงบประมาณ"}
            </h1>
            <p className="font-secondary text-xs text-slate-600">
              {isResubmittingRejected
                ? "ปรับปรุงรายการสิ่งของและวงเงินเพื่อส่งเรื่องกลับเข้าสู่คิวรออนุมัติอีกครั้ง"
                : "ระบุหัวข้อและรายการสิ่งของที่ต้องเบิก ระบบจะคำนวณยอดรวมและบันทึกอัปเดตให้อัตโนมัติ"}
            </p>
          </div>

          {linkedRepair ? (
            <div className="inline-flex items-center gap-1.5 rounded-[8px] border border-blue-200 bg-blue-50/80 px-3 py-2 font-secondary text-xs font-medium text-brand-blue">
              <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                เชื่อมงานซ่อม #{linkedRepair.repairId} (
                {linkedRepair.facilityName})
              </span>
            </div>
          ) : null}
        </header>

        {/* Flat Hairline 4-Column Telemetry Strip */}
        <dl className="grid grid-cols-1 gap-px border-b border-slate-200/80 bg-slate-200/80 sm:grid-cols-2 2xl:grid-cols-4">
          <div className="bg-slate-50 px-5 py-3.5 sm:px-6">
            <dt className="font-secondary text-xs text-slate-600">
              ปีงบประมาณที่เปิดใช้งาน
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-slate-950 tabular-nums">
              {activeBudget ? `ปีงบประมาณ ${activeBudget.year}` : "ยังไม่เปิดปีงบ"}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-600 tabular-nums">
              {activeBudget
                ? `งบจัดสรรรวม ${formatCurrencyTHB(activeBudget.allocatedAmount)}`
                : "ติดต่อคณะกรรมการบริหาร"}
            </dd>
          </div>

          <div className="bg-slate-50 px-5 py-3.5 sm:px-6">
            <dt className="font-secondary text-xs text-slate-600">
              งบประมาณคงเหลือปัจจุบัน
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-brand-blue tabular-nums">
              {activeBudget
                ? formatCurrencyTHB(activeBudget.remainingAmount)
                : "—"}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-600 tabular-nums">
              {remainingAfterRequest !== null
                ? isOverRemainingBudget
                  ? `เกินงบคงเหลือ ${formatCurrencyTHB(Math.abs(remainingAfterRequest))}`
                  : `หลังหักคำขอนี้เหลือ ${formatCurrencyTHB(remainingAfterRequest)}`
                : "ยังไม่พบงบประมาณ"}
            </dd>
          </div>

          <div className="bg-slate-50 px-5 py-3.5 sm:px-6">
            <dt className="font-secondary text-xs text-slate-600">
              รายการสิ่งของที่กรอกแล้ว
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-slate-950 tabular-nums">
              {validRowCount} / {rows.length} รายการ
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-600">
              ระบุได้สูงสุด {MAX_ITEMS} รายการต่อคำขอ
            </dd>
          </div>

          <div className="bg-slate-50 px-5 py-3.5 sm:px-6">
            <dt className="font-secondary text-xs text-slate-600">
              ยอดขอเบิกรวม (ประมาณการ)
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-navy-surface tabular-nums">
              {formatCurrencyTHB(grandTotal)}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-600">
              {approvalTier
                ? `${approvalTier.tierLabel} · ${approvalTier.approver}`
                : "กรอกรายการเพื่อคำนวณเกณฑ์อนุมัติ"}
            </dd>
          </div>
        </dl>

        {/* Unified Chevron Progress Stepper (Same Component as Maintenance Detail Page) */}
        <WorkflowChevronStepper
          title="ขั้นตอนการดำเนินงาน"
          subtitle={
            linkedRepair
              ? "ขั้น 2/5 · ระบุรายการสิ่งของที่จะเบิกเพื่อส่งขออนุมัติงบประมาณ"
              : isResubmittingRejected
                ? "ขั้น 1/4 · แก้ไขรายการและส่งคำขออนุมัติงบประมาณใหม่"
                : "ขั้น 1/4 · กรอกหัวข้อและรายการสิ่งของเพื่อส่งขออนุมัติงบประมาณ"
          }
          steps={linkedRepair ? REPAIR_WORKFLOW_STEPS : BUDGET_FORM_STEPS}
          currentStep={linkedRepair ? 2 : 1}
          percent={linkedRepair ? 40 : 25}
          isRejected={isResubmittingRejected}
          ariaLabel="ขั้นตอนการยื่นคำขอเบิกงบประมาณ"
        />

        {/* Main Form Fields Directly on White Canvas */}
        <div className="flex-1 space-y-6 px-5 py-6 sm:px-8">
          {!isEdit && !activeBudget ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[8px] border border-red-200 bg-red-50 p-3.5 text-destructive"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <p className="font-secondary text-xs leading-relaxed">
                ยังไม่มีปีงบประมาณที่เปิดใช้งานในระบบ กรุณาติดต่อคณะกรรมการบริหารก่อนยื่นคำขอเบิกงบประมาณ
              </p>
            </div>
          ) : null}

          {/* Title Field */}
          <div className="space-y-1.5">
            <Label
              htmlFor="budget-request-title"
              className="text-sm font-semibold text-slate-900"
            >
              หัวข้อคำขอใช้งบประมาณ <span className="text-destructive">*</span>
            </Label>
            <Input
              ref={titleInputRef}
              id="budget-request-title"
              name="title"
              type="text"
              maxLength={200}
              aria-invalid={Boolean(titleError)}
              aria-describedby={
                titleError ? "budget-request-title-error" : undefined
              }
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                if (titleError) setTitleError(null);
              }}
              placeholder="เช่น จัดซื้อหลอดไฟสนามบาสฯ หรือ ซื้อลูกฟุตซอลและกรวยฝึกซ้อม"
              className="h-11 rounded-[6px] border-slate-300 bg-white text-sm"
            />
            {titleError ? (
              <p
                id="budget-request-title-error"
                role="alert"
                className="font-secondary text-xs text-destructive"
              >
                {titleError}
              </p>
            ) : null}
          </div>

          {/* Itemized Line-Item Builder Table */}
          <div className="space-y-3 border-t border-slate-100 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-primary text-sm font-bold text-slate-950">
                  รายการสิ่งของ / ค่าใช้จ่ายที่จะเบิก{" "}
                  <span className="text-destructive">*</span>
                </h2>
                <p className="mt-0.5 font-secondary text-xs text-slate-600">
                  เพิ่มได้หลายรายการ เมื่อกดส่งระบบจะรวมยอดอัปเดตลงคำขอเบิกงบให้อัตโนมัติ
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="auto"
                onClick={handleAddRow}
                className="h-10 gap-1.5 rounded-[6px] border-slate-300 bg-white px-3.5 font-primary text-xs font-semibold text-slate-800 hover:bg-slate-50 xl:h-9"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>เพิ่มรายการย่อย</span>
              </Button>
            </div>

            <div className="overflow-hidden rounded-[8px] border border-slate-200/80 bg-white">
              {/* Desktop Column Header */}
              <div className="hidden grid-cols-[36px_1fr_104px_150px_124px_40px] items-center gap-3 border-b border-slate-200/80 bg-slate-50/80 px-4 py-2.5 font-secondary text-xs font-semibold text-slate-600 md:grid">
                <span className="text-center">#</span>
                <span>ชื่อสิ่งของ / รายการ</span>
                <span className="text-right">จำนวน</span>
                <span className="text-right">ราคาต่อหน่วย (บาท)</span>
                <span className="text-right">รวมเป็นเงิน</span>
                <span className="sr-only">ลบ</span>
              </div>

              <div className="divide-y divide-slate-100">
                {rows.map((row, index) => {
                  const lineTotal = computeRowTotal(row);
                  const err = rowErrors[row.localKey];
                  return (
                    <div
                      key={row.localKey}
                      className="grid grid-cols-1 gap-3 px-4 py-3.5 md:grid-cols-[36px_1fr_104px_150px_124px_40px] md:items-start"
                    >
                      {/* Index (Desktop) / Header Row (Mobile) */}
                      <div className="flex items-center justify-between md:justify-center md:pt-2.5">
                        <span className="font-primary text-xs font-bold text-slate-500 tabular-nums">
                          <span className="md:hidden">รายการที่ </span>
                          {index + 1}
                        </span>
                        <div className="flex items-center gap-2 md:hidden">
                          <span className="font-primary text-xs font-bold text-navy-surface tabular-nums">
                            {lineTotal !== null
                              ? formatCurrencyTHB(lineTotal)
                              : "—"}
                          </span>
                          {rows.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => handleRemoveRow(row.localKey)}
                              aria-label={`ลบรายการที่ ${index + 1}`}
                              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-[6px] text-slate-500 hover:bg-red-50 hover:text-destructive"
                            >
                              <Trash2
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            </button>
                          ) : null}
                        </div>
                      </div>

                      {/* Item Name */}
                      <div>
                        <label
                          htmlFor={`item-name-${row.localKey}`}
                          className="mb-1 block font-secondary text-xs text-slate-600 md:sr-only"
                        >
                          ชื่อสิ่งของ / รายการที่ {index + 1}
                        </label>
                        <Input
                          ref={(node) => {
                            const key = `${row.localKey}:itemName`;
                            if (node) fieldRefs.current.set(key, node);
                            else fieldRefs.current.delete(key);
                          }}
                          id={`item-name-${row.localKey}`}
                          type="text"
                          maxLength={200}
                          aria-invalid={Boolean(err?.itemName)}
                          aria-describedby={
                            err?.itemName
                              ? `item-name-error-${row.localKey}`
                              : undefined
                          }
                          value={row.itemName}
                          onChange={(event) =>
                            updateRow(row.localKey, {
                              itemName: event.target.value,
                            })
                          }
                          placeholder="เช่น หลอดไฟ LED 50W, ลูกฟุตซอลหนัง"
                          className="h-10 rounded-[6px] border-slate-300 bg-white text-sm"
                        />
                        {err?.itemName ? (
                          <p
                            id={`item-name-error-${row.localKey}`}
                            role="alert"
                            className="mt-1 font-secondary text-xs text-destructive"
                          >
                            {err.itemName}
                          </p>
                        ) : null}
                      </div>

                      {/* Quantity & Unit Price (2-col on mobile, inline columns on md+) */}
                      <div className="grid grid-cols-2 gap-2.5 md:contents">
                        <div>
                          <label
                            htmlFor={`item-qty-${row.localKey}`}
                            className="mb-1 block font-secondary text-xs text-slate-600 md:sr-only"
                          >
                            จำนวน
                          </label>
                          <Input
                            ref={(node) => {
                              const key = `${row.localKey}:quantity`;
                              if (node) fieldRefs.current.set(key, node);
                              else fieldRefs.current.delete(key);
                            }}
                            id={`item-qty-${row.localKey}`}
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            aria-invalid={Boolean(err?.quantity)}
                            aria-describedby={
                              err?.quantity
                                ? `item-qty-error-${row.localKey}`
                                : undefined
                            }
                            value={row.quantityText}
                            onChange={(event) =>
                              updateRow(row.localKey, {
                                quantityText: event.target.value.replace(
                                  /\D/g,
                                  "",
                                ),
                              })
                            }
                            placeholder="1"
                            className="h-10 rounded-[6px] border-slate-300 bg-white text-right text-sm tabular-nums"
                          />
                          {err?.quantity ? (
                            <p
                              id={`item-qty-error-${row.localKey}`}
                              role="alert"
                              className="mt-1 font-secondary text-xs text-destructive"
                            >
                              {err.quantity}
                            </p>
                          ) : null}
                        </div>

                        <div>
                          <label
                            htmlFor={`item-price-${row.localKey}`}
                            className="mb-1 block font-secondary text-xs text-slate-600 md:sr-only"
                          >
                            ราคาต่อหน่วย (บาท)
                          </label>
                          <Input
                            ref={(node) => {
                              const key = `${row.localKey}:unitPrice`;
                              if (node) fieldRefs.current.set(key, node);
                              else fieldRefs.current.delete(key);
                            }}
                            id={`item-price-${row.localKey}`}
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            aria-invalid={Boolean(err?.unitPrice)}
                            aria-describedby={
                              err?.unitPrice
                                ? `item-price-error-${row.localKey}`
                                : undefined
                            }
                            value={row.unitPriceText}
                            onChange={(event) =>
                              updateRow(row.localKey, {
                                unitPriceText: normalizeNumberInput(
                                  event.target.value,
                                ),
                              })
                            }
                            placeholder="0.00"
                            className="h-10 rounded-[6px] border-slate-300 bg-white text-right text-sm tabular-nums"
                          />
                          {err?.unitPrice ? (
                            <p
                              id={`item-price-error-${row.localKey}`}
                              role="alert"
                              className="mt-1 font-secondary text-xs text-destructive"
                            >
                              {err.unitPrice}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      {/* Line Total (Desktop) */}
                      <div className="hidden pt-2.5 text-right font-primary text-sm font-bold text-slate-950 tabular-nums md:block">
                        {lineTotal !== null
                          ? formatCurrencyTHB(lineTotal)
                          : "—"}
                      </div>

                      {/* Delete Button (Desktop) */}
                      <div className="hidden justify-end pt-1 md:flex">
                        {rows.length > 1 ? (
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.localKey)}
                            aria-label={`ลบรายการที่ ${index + 1}`}
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-slate-500 transition-colors hover:bg-red-50 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        ) : (
                          <span className="size-8" aria-hidden="true" />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Table Footer Add Row Trigger */}
              <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50/70 px-4 py-2.5">
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex cursor-pointer items-center gap-1.5 font-primary text-xs font-semibold text-brand-blue hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>เพิ่มรายการสิ่งของอีก 1 แถว</span>
                </button>
                <div className="flex items-baseline gap-2">
                  <span className="font-secondary text-xs text-slate-600">
                    รวมทั้งหมด
                  </span>
                  <span className="font-primary text-base font-bold text-navy-surface tabular-nums">
                    {formatCurrencyTHB(grandTotal)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Docked Summary, Budget Progress & Approval Rule Workbench */}
      <aside
        aria-label="สรุปยอดเบิกและเกณฑ์อนุมัติงบประมาณ"
        className="flex w-full shrink-0 flex-col border-t border-slate-200/80 bg-slate-50 xl:sticky xl:top-0 xl:h-dvh xl:w-[420px] xl:overflow-y-auto xl:border-t-0 xl:border-l 2xl:w-[460px]"
      >
        <div className="flex-1 divide-y divide-slate-200/80">
          {/* Live Grand Total & Budget Impact Progress */}
          <div className="space-y-4 px-6 py-5">
            <div>
              <p className="font-secondary text-xs font-semibold text-slate-600">
                สรุปยอดขอเบิกงบประมาณ
              </p>
              <p className="mt-1 font-primary text-3xl font-bold tracking-tight text-navy-surface tabular-nums">
                {formatCurrencyTHB(grandTotal)}
              </p>
              <p className="mt-0.5 font-secondary text-xs text-slate-600 tabular-nums">
                จาก {validRowCount} รายการที่กรอกสมบูรณ์ (ทั้งหมด {rows.length}{" "}
                รายการย่อย)
              </p>
            </div>

            {activeBudget ? (
              <div className="space-y-2 rounded-[8px] border border-slate-200/80 bg-white p-3.5">
                <div className="flex items-center justify-between gap-2 font-secondary text-xs">
                  <span className="font-medium text-slate-700">
                    สัดส่วนเทียบงบคงเหลือปี {activeBudget.year}
                  </span>
                  <span
                    className={cn(
                      "font-primary font-bold tabular-nums",
                      isOverRemainingBudget
                        ? "text-destructive"
                        : "text-brand-blue",
                    )}
                  >
                    {budgetImpactPercent}%
                  </span>
                </div>
                <Progress
                  value={budgetImpactPercent}
                  aria-label={`คำขอนี้คิดเป็น ${budgetImpactPercent}% ของงบประมาณคงเหลือ`}
                  className="gap-0"
                >
                  <ProgressTrack className="h-1.5 bg-slate-200/80">
                    <ProgressIndicator
                      className={cn(
                        isOverRemainingBudget
                          ? "bg-destructive"
                          : budgetImpactPercent >= 70
                            ? "bg-amber-500"
                            : "bg-brand-blue",
                      )}
                    />
                  </ProgressTrack>
                </Progress>
                <div className="flex items-center justify-between font-secondary text-xs text-slate-600 tabular-nums">
                  <span>
                    คงเหลือ {formatCurrencyTHB(activeBudget.remainingAmount)}
                  </span>
                  {remainingAfterRequest !== null ? (
                    <span
                      className={cn(
                        "font-semibold",
                        isOverRemainingBudget
                          ? "text-destructive"
                          : "text-slate-800",
                      )}
                    >
                      {isOverRemainingBudget
                        ? `เกินงบ ${formatCurrencyTHB(Math.abs(remainingAfterRequest))}`
                        : `เหลือ ${formatCurrencyTHB(remainingAfterRequest)}`}
                    </span>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {/* Live 4-Tier Approval Rule Preview */}
          <div className="space-y-3 px-6 py-5" aria-live="polite">
            <h2 className="inline-flex items-center gap-1.5 font-primary text-xs font-bold text-slate-800">
              <ShieldCheck
                className="h-4 w-4 text-brand-blue"
                aria-hidden="true"
              />
              <span>เกณฑ์วงเงินอนุมัติงบประมาณ</span>
            </h2>

            {approvalTier ? (
              <dl className="divide-y divide-slate-100 rounded-[8px] border border-blue-200/80 bg-white px-3.5 font-secondary text-xs">
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-600">ระดับวงเงิน</dt>
                  <dd className="font-primary font-bold text-navy-surface">
                    {approvalTier.tierLabel} ({approvalTier.rangeLabel})
                  </dd>
                </div>
                <div className="py-2.5">
                  <dt className="text-slate-600">ผู้มีอำนาจอนุมัติ</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {approvalTier.approver}
                  </dd>
                </div>
                <div className="py-2.5">
                  <dt className="text-slate-600">ขั้นตรวจสอบก่อนอนุมัติ</dt>
                  <dd className="mt-0.5 text-slate-700">
                    {approvalTier.preCheck}
                  </dd>
                </div>
                <div className="py-2.5">
                  <dt className="text-slate-600">หลักฐานที่ต้องแนบหลังอนุมัติ</dt>
                  <dd className="mt-0.5 text-slate-700">
                    {approvalTier.requiredEvidence}
                  </dd>
                </div>
              </dl>
            ) : (
              <div className="rounded-[8px] border border-dashed border-slate-300 bg-white px-3.5 py-3 font-secondary text-xs text-slate-600">
                กรอกจำนวนและราคาต่อหน่วยทางด้านซ้าย เพื่อแสดงระดับวงเงินและผู้มีอำนาจอนุมัติอัตโนมัติ
              </div>
            )}

            {/* Compact 4-Tier Reference Table */}
            <div className="rounded-[8px] border border-slate-200/80 bg-white px-3.5 py-2.5">
              <p className="font-primary text-xs font-semibold text-slate-700">
                ตารางเกณฑ์อำนาจอนุมัติ 4 ระดับ
              </p>
              <dl className="mt-1.5 divide-y divide-slate-100 font-secondary text-xs">
                {APPROVAL_TIERS_REFERENCE.map((tier) => (
                  <div
                    key={tier.range}
                    className="flex items-center justify-between gap-2 py-1.5"
                  >
                    <dt className="font-semibold text-slate-800 tabular-nums">
                      {tier.range}
                    </dt>
                    <dd className="text-right text-slate-600">
                      {tier.approver}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>

        {/* Sticky Bottom Action Bar */}
        <div className="sticky bottom-0 flex items-center gap-2 border-t border-slate-200/80 bg-slate-50 px-6 py-4">
          <Button
            type="button"
            variant="outline"
            size="auto"
            disabled={isSubmitting}
            onClick={onCancel}
            className="h-11 rounded-[6px] border-slate-300 bg-white px-4 font-primary text-xs font-semibold text-slate-700 hover:bg-slate-50 xl:h-10"
          >
            ยกเลิก
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="full"
            disabled={isSubmitting || (!isEdit && !activeBudget)}
            className="h-11 flex-1 gap-2 rounded-[6px] bg-brand-yellow font-primary text-xs font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 disabled:opacity-50 xl:h-10"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isSubmitting
                ? "กำลังบันทึก..."
                : isEdit
                  ? isResubmittingRejected
                    ? "ส่งคำขออนุมัติใหม่"
                    : "บันทึกการแก้ไข"
                  : "ส่งคำขอใช้งบประมาณ"}
            </span>
          </Button>
        </div>
      </aside>
    </form>
  );
}
