"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  FileText,
  Maximize2,
  Pencil,
  ShieldCheck,
  Trash2,
  Upload,
  Wrench,
  X,
} from "lucide-react";

import { BudgetRequestFormPanel } from "@/app/components/budget-requests/BudgetRequestFormPanel";
import {
  formatCurrencyTHB,
  formatThaiDateTime,
  getApprovalTierByAmount,
} from "@/app/components/staff/maintenance/maintenanceLabels";
import { Button } from "@/app/components/ui/Button";
import { EvidenceDropzone } from "@/app/components/ui/EvidenceDropzone";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import {
  Progress,
  ProgressIndicator,
  ProgressTrack,
} from "@/app/components/ui/progress";
import {
  StatusBadge,
} from "@/app/components/ui/StatusBadge";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";
import {
  WorkflowChevronStepper,
  type WorkflowChevronStep,
} from "@/app/components/ui/WorkflowChevronStepper";
import {
  BUDGET_APPROVAL_STATUS_META,
  canRequesterModifyBudgetRequest,
  getReceiptDeadlineStatus,
} from "@/lib/budget/approval-rules";
import { notifySidebarBadgesChanged } from "@/lib/navigation/sidebar-events";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/auth";
import type {
  ActiveBudgetSummaryDTO,
  BudgetRequestDTO,
} from "@/types/budget-request";

interface BudgetRequestDetailClientProps {
  readonly initialRequest: BudgetRequestDTO;
  readonly activeBudget: ActiveBudgetSummaryDTO | null;
  readonly startInEditMode: boolean;
}

const PDF_URL_REGEX = /\.pdf(?:$|[?#])/i;
const CURRENCY_MAX_TWO_DECIMALS_REGEX = /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/;

const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  staff: "เจ้าหน้าที่ดูแลสนาม",
  coach: "โค้ชผู้ฝึกสอน",
  admin: "คณะกรรมการบริหาร",
  user: "ผู้ใช้งานทั่วไป",
};

const BUDGET_WORKFLOW_STEPS: readonly WorkflowChevronStep[] = [
  {
    step: 1,
    shortLabel: "ยื่นคำขอเบิกงบ",
    detailLabel: "บันทึกรายการสิ่งของและยอดรวม",
  },
  {
    step: 2,
    shortLabel: "ตรวจสอบงบประมาณ",
    detailLabel: "เหรัญญิกตรวจสอบความถูกต้อง",
  },
  {
    step: 3,
    shortLabel: "อนุมัติวงเงิน",
    detailLabel: "ผู้มีอำนาจพิจารณาตามเกณฑ์",
  },
  {
    step: 4,
    shortLabel: "เบิกจ่ายเสร็จสิ้น",
    detailLabel: "บันทึกยอดจ่ายจริงและหลักฐาน",
  },
];

function getBudgetProgress(request: BudgetRequestDTO): {
  readonly currentStep: number;
  readonly percent: number;
  readonly label: string;
  readonly isRejected: boolean;
} {
  if (request.status === "REJECTED") {
    const rejectedAtTreasurer = !request.treasurerCheckedAt;
    return {
      currentStep: rejectedAtTreasurer ? 2 : 3,
      percent: rejectedAtTreasurer ? 40 : 60,
      label: rejectedAtTreasurer
        ? "เหรัญญิกตีกลับคำขอ · สามารถแก้ไขรายการและส่งขออนุมัติใหม่ได้"
        : "คำขอไม่ได้รับอนุมัติ · สามารถแก้ไขรายการและส่งขออนุมัติใหม่ได้",
      isRejected: true,
    };
  }
  if (request.status === "APPROVED") {
    if (request.actualPaidAmount !== null) {
      return {
        currentStep: 4,
        percent: 100,
        label: "อนุมัติและบันทึกยอดจ่ายจริงเรียบร้อยแล้ว",
        isRejected: false,
      };
    }
    return {
      currentStep: 3,
      percent: 75,
      label: "ได้รับอนุมัติงบประมาณแล้ว · กรุณาบันทึกยอดจ่ายจริงและแนบหลักฐานใบเสร็จภายใน 7 วัน",
      isRejected: false,
    };
  }
  if (request.status === "PENDING_CO_APPROVAL") {
    const totalCo = request.coApprovers.length;
    const approvedCo = request.coApprovers.filter(
      (c) => c.decision === "APPROVED",
    ).length;
    const pendingNames = request.coApprovers
      .filter((c) => c.decision === "PENDING")
      .map((c) => c.assignedUserName ?? "กรรมการที่ได้รับมอบหมาย")
      .join(", ");
    return {
      currentStep: 3,
      percent: 65,
      label: `ลงนามแล้ว ${approvedCo + 1}/${totalCo + 1} คน · รอ ${pendingNames || "ผู้ร่วมอนุมัติ"}`,
      isRejected: false,
    };
  }
  if (request.status === "TREASURER_VERIFIED") {
    return {
      currentStep: 3,
      percent: 55,
      label: "เหรัญญิกตรวจงบผ่านแล้ว · อยู่ระหว่างรอประธานชมรมพิจารณา",
      isRejected: false,
    };
  }
  return {
    currentStep: 2,
    percent: 40,
    label: "ส่งคำขอแล้ว · อยู่ระหว่างรอเหรัญญิกตรวจงบประมาณก่อนเสนอประธาน",
    isRejected: false,
  };
}

export function BudgetRequestDetailClient({
  initialRequest,
  activeBudget,
  startInEditMode,
}: BudgetRequestDetailClientProps) {
  const router = useRouter();
  const [request, setRequest] = useState<BudgetRequestDTO>(initialRequest);
  const [isEditing, setIsEditing] = useState<boolean>(
    startInEditMode && canRequesterModifyBudgetRequest(initialRequest.status),
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const isDeletingRef = useRef(false);

  // ฟอร์มบันทึกยอดจ่ายจริงและอัปโหลดสลิป/ใบเสร็จ (สำหรับคำขอเบิกงบโดยตรงที่อนุมัติแล้ว)
  const [actualPaidText, setActualPaidText] = useState<string>(
    initialRequest.actualPaidAmount !== null
      ? String(initialRequest.actualPaidAmount)
      : String(initialRequest.totalEstimatedAmount),
  );
  const [actualPaidError, setActualPaidError] = useState<string | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(
    null,
  );
  const [receiptFileError, setReceiptFileError] = useState<string | null>(null);
  const [isSubmittingDisbursement, setIsSubmittingDisbursement] =
    useState(false);
  const [submitPhase, setSubmitPhase] = useState<
    "idle" | "uploading" | "saving"
  >("idle");
  const isSubmittingRef = useRef(false);
  const uploadedReceiptRef = useRef<{
    readonly file: File;
    readonly url: string;
  } | null>(null);
  const actualPaidInputRef = useRef<HTMLInputElement>(null);
  const [expandedImageUrl, setExpandedImageUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
    };
  }, [receiptPreviewUrl]);

  if (isEditing) {
    return (
      <BudgetRequestFormPanel
        key={`edit-${request.requestId}`}
        mode="edit"
        editingRequest={request}
        activeBudget={activeBudget}
        backHref="/budget-requests"
        backLabel="คำขอเบิกงบประมาณ"
        onSaved={(saved) => {
          setRequest(saved);
          setActualPaidText(String(saved.totalEstimatedAmount));
          setIsEditing(false);
          notifySidebarBadgesChanged();
          router.refresh();
        }}
        onCancel={() => setIsEditing(false)}
      />
    );
  }

  const statusMeta = BUDGET_APPROVAL_STATUS_META[request.status];
  const approvalTier = getApprovalTierByAmount(request.totalEstimatedAmount);
  const progress = getBudgetProgress(request);
  const canModify = canRequesterModifyBudgetRequest(request.status);
  const receiptStatus =
    request.status === "APPROVED"
      ? getReceiptDeadlineStatus(request.approvedDate, Boolean(request.docsUrl))
      : null;
  const canRecordDisbursement =
    request.status === "APPROVED" && request.actualPaidAmount === null;
  const isDisbursementCompleted =
    request.status === "APPROVED" && request.actualPaidAmount !== null;

  const trimmedActualPaid = actualPaidText.trim();
  const isActualPaidValid =
    trimmedActualPaid !== "" &&
    CURRENCY_MAX_TWO_DECIMALS_REGEX.test(trimmedActualPaid) &&
    Number.isFinite(Number(trimmedActualPaid)) &&
    Number(trimmedActualPaid) >= 0;
  const parsedActualPaid = isActualPaidValid ? Number(trimmedActualPaid) : null;
  const overBudgetDelta =
    parsedActualPaid !== null && parsedActualPaid > request.totalEstimatedAmount
      ? Number((parsedActualPaid - request.totalEstimatedAmount).toFixed(2))
      : 0;

  const recordedVariance =
    request.actualPaidAmount !== null
      ? Number(
          (request.actualPaidAmount - request.totalEstimatedAmount).toFixed(2),
        )
      : null;

  const budgetSharePercent =
    activeBudget && activeBudget.allocatedAmount > 0
      ? Math.min(
          100,
          Math.round(
            (request.totalEstimatedAmount / activeBudget.allocatedAmount) * 100,
          ),
        )
      : 0;

  const handleSelectReceiptFile = (file: File | null) => {
    setReceiptFileError(null);
    if (!file) return;

    const acceptedTypes = new Set([
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
      "application/pdf",
    ]);
    if (!acceptedTypes.has(file.type)) {
      setReceiptFileError("รองรับเฉพาะไฟล์ PNG, JPG, WebP หรือ PDF เท่านั้น");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setReceiptFileError("ขนาดไฟล์ต้องไม่เกิน 10MB");
      return;
    }

    if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
    setReceiptFile(file);
    setReceiptPreviewUrl(
      file.type === "application/pdf" ? null : URL.createObjectURL(file),
    );
  };

  const handleClearReceiptFile = () => {
    if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
    uploadedReceiptRef.current = null;
    setReceiptFile(null);
    setReceiptPreviewUrl(null);
    setReceiptFileError(null);
  };

  const uploadReceiptIfNeeded = async (): Promise<string | null> => {
    if (!receiptFile) return null;
    if (uploadedReceiptRef.current?.file === receiptFile) {
      return uploadedReceiptRef.current.url;
    }
    setSubmitPhase("uploading");
    const formData = new FormData();
    formData.append("file", receiptFile);
    const res = await fetch("/api/budget-requests/upload", {
      method: "POST",
      body: formData,
    });
    const body = (await res.json().catch(() => null)) as {
      readonly ok?: boolean;
      readonly data?: { readonly fileUrl?: string };
      readonly message?: string;
    } | null;
    if (!res.ok || !body?.ok || !body.data?.fileUrl) {
      throw new Error(body?.message ?? "ไม่สามารถอัปโหลดไฟล์หลักฐานได้");
    }
    uploadedReceiptRef.current = {
      file: receiptFile,
      url: body.data.fileUrl,
    };
    return body.data.fileUrl;
  };

  const handleRecordDisbursement = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (isSubmittingRef.current) return;

    const trimmed = actualPaidText.trim();
    const amount = Number(trimmed);
    if (
      trimmed === "" ||
      !Number.isFinite(amount) ||
      amount < 0 ||
      amount > 10_000_000
    ) {
      setActualPaidError("กรุณาระบุยอดจ่ายจริงเป็นตัวเลขตั้งแต่ 0 ขึ้นไป");
      actualPaidInputRef.current?.focus();
      return;
    }
    if (!CURRENCY_MAX_TWO_DECIMALS_REGEX.test(trimmed)) {
      setActualPaidError("กรุณาระบุทศนิยมไม่เกิน 2 ตำแหน่ง");
      actualPaidInputRef.current?.focus();
      return;
    }

    isSubmittingRef.current = true;
    try {
      const isOver = amount > request.totalEstimatedAmount;
      const confirmed = await notify.confirm({
        title: isOver
          ? "ยืนยันบันทึกยอดจ่ายจริง (เกินวงเงินที่อนุมัติ)"
          : "ยืนยันบันทึกยอดจ่ายจริงและปิดการเบิกจ่าย",
        description: `ยอดจ่ายจริง ${formatCurrencyTHB(amount)}${
          receiptFile
            ? ` พร้อมแนบไฟล์ "${receiptFile.name}"`
            : " (ยังไม่ได้แนบไฟล์ใบเสร็จ — สามารถแนบเพิ่มเติมภายหลังได้)"
        }`,
        confirmText: "ยืนยันบันทึกยอดจ่ายจริง",
        cancelText: "กลับไปตรวจสอบ",
        tone: isOver ? "warning" : "primary",
      });
      if (!confirmed) return;

      setActualPaidError(null);
      setIsSubmittingDisbursement(true);

      const uploadedUrl = await uploadReceiptIfNeeded();
      setSubmitPhase("saving");

      const response = await fetch(
        `/api/budget-requests/${request.requestId}/disbursement`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "record_disbursement",
            actualPaidAmount: Number(amount.toFixed(2)),
            docsUrl: uploadedUrl ?? undefined,
          }),
        },
      );
      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly data?: BudgetRequestDTO;
        readonly message?: string;
      } | null;

      if (!response.ok || !body?.ok || !body.data) {
        notify.error(body?.message ?? "ไม่สามารถบันทึกยอดจ่ายจริงได้");
        return;
      }

      setRequest(body.data);
      handleClearReceiptFile();
      notify.success("บันทึกยอดจ่ายจริงและปิดการเบิกจ่ายเรียบร้อยแล้ว");
      notifySidebarBadgesChanged();
      router.refresh();
    } catch (error: unknown) {
      notify.error(
        error instanceof Error
          ? error.message
          : "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง",
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmittingDisbursement(false);
      setSubmitPhase("idle");
    }
  };

  const handleAttachDocsOnly = async () => {
    if (isSubmittingRef.current || !receiptFile) return;
    isSubmittingRef.current = true;
    try {
      const confirmed = await notify.confirm({
        title: "ยืนยันแนบไฟล์ใบเสร็จ / หลักฐานเพิ่มเติม",
        description: `ไฟล์ "${receiptFile.name}" จะถูกบันทึกเป็นหลักฐานการเบิกจ่ายสำหรับคำขอ #${request.requestId}`,
        confirmText: "ยืนยันบันทึกหลักฐาน",
        cancelText: "ยกเลิก",
        tone: "primary",
      });
      if (!confirmed) return;

      setIsSubmittingDisbursement(true);
      const uploadedUrl = await uploadReceiptIfNeeded();
      setSubmitPhase("saving");

      const response = await fetch(
        `/api/budget-requests/${request.requestId}/disbursement`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "attach_docs",
            docsUrl: uploadedUrl,
          }),
        },
      );
      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly data?: BudgetRequestDTO;
        readonly message?: string;
      } | null;

      if (!response.ok || !body?.ok || !body.data) {
        notify.error(body?.message ?? "ไม่สามารถบันทึกไฟล์หลักฐานได้");
        return;
      }

      setRequest(body.data);
      handleClearReceiptFile();
      notify.success("แนบไฟล์หลักฐานการเบิกจ่ายเรียบร้อยแล้ว");
      notifySidebarBadgesChanged();
      router.refresh();
    } catch (error: unknown) {
      notify.error(
        error instanceof Error
          ? error.message
          : "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง",
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmittingDisbursement(false);
      setSubmitPhase("idle");
    }
  };

  const handleDelete = async () => {
    if (isDeletingRef.current) return;
    isDeletingRef.current = true;
    try {
      const confirmed = await notify.confirm({
        title: `ยืนยันลบคำขอเบิกงบ #${request.requestId}`,
        description: `ต้องการลบ "${request.title}" (${formatCurrencyTHB(request.totalEstimatedAmount)}) พร้อมรายการย่อยทั้งหมดหรือไม่?`,
        confirmText: "ลบคำขอนี้",
        cancelText: "ยกเลิก",
        tone: "destructive",
      });
      if (!confirmed) return;

      setIsDeleting(true);
      const response = await fetch(
        `/api/budget-requests/${request.requestId}`,
        { method: "DELETE" },
      );
      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly message?: string;
      } | null;

      if (!response.ok || !body?.ok) {
        notify.error(body?.message ?? "ไม่สามารถลบคำขอเบิกงบประมาณได้");
        return;
      }

      notify.success("ลบคำขอเบิกงบประมาณเรียบร้อยแล้ว");
      notifySidebarBadgesChanged();
      router.push("/budget-requests");
      router.refresh();
    } catch {
      notify.error("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      isDeletingRef.current = false;
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-white xl:flex-row">
      {/* Left Primary Detail Ledger (Full-Bleed White Canvas) */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 sm:px-8">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/budget-requests"
                className="inline-flex min-h-9 items-center gap-1.5 font-secondary text-xs font-semibold text-slate-600 transition-colors hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>คำขอเบิกงบประมาณ</span>
              </Link>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-primary text-xs font-bold text-slate-600 tabular-nums">
                #{request.requestId} · ปีงบ {request.fiscalYear}
              </span>
            </div>

            <h1 className="font-primary text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              {request.title}
            </h1>
          </div>

          <StatusBadge
            variant={statusMeta.variant}
            label={statusMeta.label}
            surface="pill"
          />
        </header>

        {/* Flat Hairline 4-Column Telemetry Strip */}
        <dl className="grid grid-cols-1 gap-px border-b border-slate-200/80 bg-slate-200/80 sm:grid-cols-2 2xl:grid-cols-4">
          <div className="bg-slate-50 px-5 py-3.5 sm:px-6">
            <dt className="font-secondary text-xs text-slate-600">
              ผู้ยื่นคำขอ / บทบาท
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-slate-950">
              {request.requesterName}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-600">
              {ROLE_LABELS[request.requesterRole]}
            </dd>
          </div>

          <div className="bg-slate-50 px-5 py-3.5 sm:px-6">
            <dt className="font-secondary text-xs text-slate-600">
              ปีงบประมาณ / วันที่ยื่นคำขอ
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-slate-950 tabular-nums">
              ปีงบประมาณ {request.fiscalYear}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-600 tabular-nums">
              {formatThaiDateTime(request.createdAt)}
            </dd>
          </div>

          <div className="bg-slate-50 px-5 py-3.5 sm:px-6">
            <dt className="font-secondary text-xs text-slate-600">
              ยอดขอเบิกรวม (ประมาณการ)
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-navy-surface tabular-nums">
              {formatCurrencyTHB(request.totalEstimatedAmount)}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-600 tabular-nums">
              {request.items.length > 0
                ? `${request.items.length} รายการย่อย`
                : "ระบุแบบยอดรวม"}
            </dd>
          </div>

          <div className="bg-slate-50 px-5 py-3.5 sm:px-6">
            <dt className="font-secondary text-xs text-slate-600">
              ยอดจ่ายจริง / วันที่อนุมัติ
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-slate-950 tabular-nums">
              {request.actualPaidAmount !== null
                ? formatCurrencyTHB(request.actualPaidAmount)
                : "ยังไม่บันทึกยอดจ่ายจริง"}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-600 tabular-nums">
              {request.approvedDate
                ? `อนุมัติเมื่อ ${formatThaiDateTime(request.approvedDate)}`
                : statusMeta.label}
            </dd>
          </div>
        </dl>

        {/* Unified Chevron Progress Stepper */}
        <WorkflowChevronStepper
          title="ขั้นตอนการดำเนินงาน"
          subtitle={progress.label}
          steps={BUDGET_WORKFLOW_STEPS}
          currentStep={progress.currentStep}
          percent={progress.percent}
          isRejected={progress.isRejected}
          ariaLabel="ความคืบหน้าการพิจารณาอนุมัติงบประมาณ"
        />

        {/* Main Content: Linked Repair + Itemized Breakdown Table */}
        <section className="flex-1 space-y-5 px-5 py-6 sm:px-8">
          {request.status === "REJECTED" && request.rejectionReason ? (
            <div
              role="status"
              className="rounded-[8px] border border-red-200 bg-red-50/70 px-4 py-3.5 text-red-950"
            >
              <p className="font-primary text-xs font-bold text-destructive">
                {request.treasurerCheckedAt
                  ? "เหตุผลที่ไม่อนุมัติ"
                  : "เหตุผลที่เหรัญญิกตีกลับให้แก้ไข"}
              </p>
              <p className="mt-1 font-secondary text-xs leading-relaxed">
                {request.rejectionReason}
              </p>
              {request.rejectedAt ? (
                <p className="mt-1 font-secondary text-xs text-red-800/80 tabular-nums">
                  โดย {request.rejectedByName ?? "คณะกรรมการบริหาร"} ·{" "}
                  {formatThaiDateTime(request.rejectedAt)}
                </p>
              ) : null}
            </div>
          ) : null}

          {request.status === "APPROVED" &&
          (request.resolutionRef || receiptStatus) ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-emerald-200 bg-emerald-50/60 px-4 py-3 font-secondary text-xs text-emerald-950">
              <div className="space-y-0.5">
                {request.resolutionRef ? (
                  <p className="font-primary font-bold text-emerald-900">
                    เลขอ้างอิงมติ (resolution_ref): {request.resolutionRef}
                  </p>
                ) : null}
                {request.approvedByName ? (
                  <p className="text-emerald-900">
                    อนุมัติโดย {request.approvedByName}
                    {request.coApprovedByName
                      ? ` และ ${request.coApprovedByName}`
                      : ""}
                  </p>
                ) : null}
              </div>
              {receiptStatus ? (
                <span
                  className={cn(
                    "inline-flex items-center rounded-[6px] border px-2 py-1 font-primary text-xs font-bold tabular-nums",
                    receiptStatus.state === "submitted"
                      ? "border-emerald-300 bg-white text-emerald-800"
                      : receiptStatus.state === "overdue"
                        ? "border-red-300 bg-red-50 text-destructive"
                        : receiptStatus.state === "due_soon"
                          ? "border-gold-300 bg-gold-50 text-gold-900"
                          : "border-slate-200 bg-white text-slate-700",
                  )}
                >
                  {receiptStatus.label}
                </span>
              ) : null}
            </div>
          ) : null}

          {request.linkedRepairId ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-blue-200 bg-blue-50/70 px-4 py-3">
              <div className="flex items-center gap-2 font-secondary text-xs font-medium text-brand-blue">
                <Wrench className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  คำขอเบิกงบนี้เชื่อมอยู่กับงานแจ้งซ่อมบำรุง #
                  {request.linkedRepairId} (สามารถแนบสลิป/ใบเสร็จและบันทึกยอดจ่ายจริงให้เหรัญญิกตรวจได้ที่นี่)
                </span>
              </div>
              <Link
                href={`/staff/maintenance/${request.linkedRepairId}`}
                className="font-primary text-xs font-bold text-brand-blue underline-offset-2 hover:underline"
              >
                เปิดดูงานแจ้งซ่อม →
              </Link>
            </div>
          ) : null}

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-primary text-sm font-bold text-slate-950">
                รายการสิ่งของที่ขอเบิก ({request.items.length} รายการ)
              </h2>
              <span className="font-primary text-sm font-bold text-navy-surface tabular-nums">
                รวม {formatCurrencyTHB(request.totalEstimatedAmount)}
              </span>
            </div>

            {request.items.length === 0 ? (
              <div className="flex items-center gap-3 rounded-[8px] border border-slate-200/80 bg-slate-50/60 px-4 py-5 text-slate-600">
                <FileText
                  className="h-5 w-5 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <p className="font-secondary text-xs leading-relaxed">
                  {request.linkedRepairId
                    ? "คำขอนี้สร้างจากงานแจ้งซ่อมแบบระบุวงเงินประมาณการรวม (ไม่ได้แยกรายการย่อย)"
                    : "ไม่มีรายการย่อยแนบไว้ในคำขอนี้"}
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-[8px] border border-slate-200/80 bg-white">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-12 text-center">#</TableHead>
                      <TableHead>รายการ</TableHead>
                      <TableHead className="text-right">จำนวน</TableHead>
                      <TableHead className="text-right">ราคาต่อหน่วย</TableHead>
                      <TableHead className="text-right">รวมเป็นเงิน</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {request.items.map((sub, idx) => (
                      <TableRow key={sub.itemId}>
                        <TableCell className="text-center font-primary text-xs font-bold text-slate-500 tabular-nums">
                          {idx + 1}
                        </TableCell>
                        <TableCell className="font-medium text-slate-900">
                          {sub.itemName}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {sub.quantity.toLocaleString("th-TH")}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatCurrencyTHB(sub.unitPrice)}
                        </TableCell>
                        <TableCell className="text-right font-primary font-bold text-slate-950 tabular-nums">
                          {formatCurrencyTHB(sub.totalPrice)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={4}
                        className="font-primary text-xs font-bold text-slate-800 sm:text-sm"
                      >
                        ยอดรวมประมาณการทั้งหมด (อัปเดตลงคำขอแล้ว)
                      </TableCell>
                      <TableCell className="text-right font-primary text-base font-bold text-navy-surface tabular-nums">
                        {formatCurrencyTHB(request.totalEstimatedAmount)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Right Docked Approval / Disbursement Workbench */}
      <aside
        aria-label="ข้อมูลเกณฑ์อนุมัติและบันทึกยอดจ่ายจริง"
        className="flex w-full shrink-0 flex-col border-t border-slate-200/80 bg-slate-50 xl:sticky xl:top-0 xl:h-dvh xl:w-[420px] xl:overflow-y-auto xl:border-t-0 xl:border-l 2xl:w-[460px]"
      >
        <div className="flex-1 divide-y divide-slate-200/80">
          {/* Step 3 -> Step 4: Direct Budget Disbursement Form */}
          {canRecordDisbursement ? (
            <form
              noValidate
              onSubmit={handleRecordDisbursement}
              className="space-y-4 px-6 py-5"
            >
              <div className="border-b border-slate-200/80 pb-3">
                <h2 className="font-primary text-base font-bold text-slate-950">
                  บันทึกยอดจ่ายจริงและแนบหลักฐาน
                </h2>
                <p className="mt-1 font-secondary text-xs text-slate-600">
                  คำขอนี้ได้รับอนุมัติวงเงิน{" "}
                  <strong className="text-navy-surface tabular-nums">
                    {formatCurrencyTHB(request.totalEstimatedAmount)}
                  </strong>{" "}
                  แล้ว กรุณาระบุยอดจ่ายจริงและแนบสลิป/ใบเสร็จเพื่อปิดการเบิกจ่าย
                </p>
              </div>

              {/* Receipt Upload Zone (Shared EvidenceDropzone) */}
              <EvidenceDropzone
                label="แนบสลิป / ใบเสร็จ / ภาพหลักฐาน"
                promptText="อัปโหลดใบเสร็จ / สลิปโอนเงิน / ภาพสินค้า"
                file={receiptFile}
                previewUrl={receiptPreviewUrl}
                error={receiptFileError}
                errorId="budget-receipt-file-error"
                onSelectFile={handleSelectReceiptFile}
                onClearFile={handleClearReceiptFile}
                onPreviewImage={(url) => setExpandedImageUrl(url)}
              />

              {/* Actual Paid Input */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <Label htmlFor="budget-actual-paid">
                    ยอดจ่ายจริงที่เกิดขึ้น (บาท){" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  {parsedActualPaid !== null ? (
                    <span className="font-primary text-xs font-bold text-navy-surface tabular-nums">
                      = {formatCurrencyTHB(parsedActualPaid)}
                    </span>
                  ) : null}
                </div>
                <Input
                  ref={actualPaidInputRef}
                  id="budget-actual-paid"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  aria-invalid={Boolean(actualPaidError)}
                  aria-describedby={
                    actualPaidError ? "budget-actual-paid-error" : undefined
                  }
                  value={actualPaidText}
                  onChange={(event) => {
                    setActualPaidText(event.target.value.replace(/[,\s]/g, ""));
                    if (actualPaidError) setActualPaidError(null);
                  }}
                  placeholder="0.00"
                  className="rounded-[6px] border-slate-300 bg-white tabular-nums"
                />
                {actualPaidError ? (
                  <p
                    id="budget-actual-paid-error"
                    role="alert"
                    className="font-secondary text-xs text-destructive"
                  >
                    {actualPaidError}
                  </p>
                ) : null}
                {overBudgetDelta > 0 ? (
                  <div
                    role="status"
                    className="flex items-start gap-2 rounded-[6px] border border-amber-300 bg-amber-50 p-2.5 text-amber-950"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <p className="font-secondary text-xs leading-relaxed">
                      ยอดจ่ายจริงเกินวงเงินที่อนุมัติ{" "}
                      <strong className="tabular-nums">
                        +{formatCurrencyTHB(overBudgetDelta)}
                      </strong>{" "}
                      กรุณาตรวจสอบยอดตามใบเสร็จจริง
                    </p>
                  </div>
                ) : null}
              </div>

              <Button
                type="submit"
                variant="primary"
                size="full"
                disabled={isSubmittingDisbursement}
                className="h-11 gap-2 rounded-[6px] bg-brand-yellow font-primary text-xs font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 disabled:opacity-50 xl:h-10"
              >
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {submitPhase === "uploading"
                    ? "กำลังอัปโหลดหลักฐาน..."
                    : isSubmittingDisbursement
                      ? "กำลังบันทึก..."
                      : "บันทึกยอดจ่ายจริงและปิดการเบิกจ่าย"}
                </span>
              </Button>
            </form>
          ) : isDisbursementCompleted ? (
            /* Step 4: Completed Disbursement Summary + Receipt Display / Late Upload */
            <div className="space-y-4 px-6 py-5">
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h2 className="font-primary text-base font-bold text-slate-950">
                  บันทึกการเบิกจ่ายเสร็จสิ้นแล้ว
                </h2>
              </div>

              <dl className="divide-y divide-slate-100 rounded-[8px] border border-slate-200/80 bg-white px-3.5 font-secondary text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-600">วงเงินที่ได้รับอนุมัติ</dt>
                  <dd className="font-primary font-semibold text-slate-700 tabular-nums">
                    {formatCurrencyTHB(request.totalEstimatedAmount)}
                  </dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <dt className="text-slate-600">ยอดจ่ายจริง</dt>
                  <dd className="font-primary text-sm font-bold text-slate-950 tabular-nums">
                    {formatCurrencyTHB(request.actualPaidAmount ?? 0)}
                  </dd>
                </div>
                {recordedVariance !== null ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <dt className="text-slate-600">ส่วนต่างงบประมาณ</dt>
                    <dd
                      className={cn(
                        "font-primary font-bold tabular-nums",
                        recordedVariance > 0
                          ? "text-amber-700"
                          : "text-emerald-700",
                      )}
                    >
                      {recordedVariance > 0
                        ? `เกินงบ +${formatCurrencyTHB(recordedVariance)}`
                        : recordedVariance < 0
                          ? `ประหยัดงบ ${formatCurrencyTHB(Math.abs(recordedVariance))}`
                          : "ตรงตามงบที่อนุมัติ"}
                    </dd>
                  </div>
                ) : null}
              </dl>

              {request.docsUrl ? (
                <div className="space-y-2">
                  <p className="font-primary text-xs font-bold text-slate-700">
                    หลักฐานใบเสร็จ / สลิปการจ่ายเงิน
                  </p>
                  {PDF_URL_REGEX.test(request.docsUrl) ? (
                    <a
                      href={request.docsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center gap-2 rounded-[6px] border border-slate-200 bg-white px-3 py-2 font-primary text-xs font-semibold text-brand-blue hover:bg-blue-50"
                    >
                      <FileText className="h-4 w-4" aria-hidden="true" />
                      <span>เปิดดูไฟล์ PDF ใบเสร็จ</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <div className="relative flex justify-center overflow-hidden rounded-[8px] border border-slate-200/80 bg-slate-100/70 p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={request.docsUrl}
                        alt="หลักฐานใบเสร็จการเบิกจ่าย"
                        className="max-h-[200px] w-auto max-w-full rounded-[6px] object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => setExpandedImageUrl(request.docsUrl)}
                        aria-label="ขยายดูภาพใบเสร็จแบบเต็มภาพ"
                        className="absolute right-2 bottom-2 inline-flex h-9 cursor-pointer items-center gap-1 rounded-[6px] border border-slate-200 bg-white/95 px-2.5 font-primary text-xs font-semibold text-slate-800 shadow-xs hover:bg-white"
                      >
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>ดูภาพเต็ม</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 border-t border-slate-200/80 pt-3">
                  <EvidenceDropzone
                    label="แนบไฟล์ใบเสร็จ / สลิปการโอนเงินเพิ่มเติม"
                    promptText="เลือกหรือลากวางไฟล์ใบเสร็จ / สลิป"
                    compact
                    file={receiptFile}
                    previewUrl={receiptPreviewUrl}
                    error={receiptFileError}
                    errorId="budget-late-receipt-error"
                    onSelectFile={handleSelectReceiptFile}
                    onClearFile={handleClearReceiptFile}
                    onPreviewImage={(url) => setExpandedImageUrl(url)}
                  />
                  {receiptFile ? (
                    <Button
                      type="button"
                      variant="primary"
                      size="full"
                      disabled={isSubmittingDisbursement}
                      onClick={() => void handleAttachDocsOnly()}
                      className="h-10 gap-1.5 rounded-[6px] bg-brand-yellow font-primary text-xs font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {isSubmittingDisbursement
                          ? "กำลังบันทึก..."
                          : "บันทึกไฟล์หลักฐานเพิ่มเติม"}
                      </span>
                    </Button>
                  ) : null}
                </div>
              )}
            </div>
          ) : (
            /* Pending / Rejected Summary & Share of Annual Budget */
            <div className="space-y-4 px-6 py-5">
              <div>
                <p className="font-secondary text-xs font-semibold text-slate-600">
                  วงเงินคำขอเบิกงบประมาณ
                </p>
                <p className="mt-1 font-primary text-3xl font-bold tracking-tight text-navy-surface tabular-nums">
                  {formatCurrencyTHB(request.totalEstimatedAmount)}
                </p>
              </div>

              {activeBudget ? (
                <div className="space-y-2 rounded-[8px] border border-slate-200/80 bg-white p-3.5">
                  <div className="flex items-center justify-between gap-2 font-secondary text-xs">
                    <span className="font-medium text-slate-700">
                      สัดส่วนเทียบงบปี {activeBudget.year}
                    </span>
                    <span className="font-primary font-bold text-brand-blue tabular-nums">
                      {budgetSharePercent}%
                    </span>
                  </div>
                  <Progress
                    value={budgetSharePercent}
                    aria-label={`คำขอนี้คิดเป็น ${budgetSharePercent}% ของงบประมาณประจำปี`}
                    className="gap-0"
                  >
                    <ProgressTrack className="h-1.5 bg-slate-200/80">
                      <ProgressIndicator className="bg-brand-blue" />
                    </ProgressTrack>
                  </Progress>
                  <p className="font-secondary text-xs text-slate-600 tabular-nums">
                    งบประมาณคงเหลือปัจจุบัน:{" "}
                    <strong className="text-slate-900">
                      {formatCurrencyTHB(activeBudget.remainingAmount)}
                    </strong>
                  </p>
                </div>
              ) : null}
            </div>
          )}

          {/* Approval Authority & Evidence Rules */}
          <div className="space-y-3 px-6 py-5">
            <h2 className="inline-flex items-center gap-1.5 font-primary text-xs font-bold text-slate-800">
              <ShieldCheck
                className="h-4 w-4 text-brand-blue"
                aria-hidden="true"
              />
              <span>เกณฑ์วงเงินอนุมัติและเอกสารประกอบ</span>
            </h2>

            <dl className="divide-y divide-slate-100 rounded-[8px] border border-blue-200/80 bg-white px-3.5 font-secondary text-xs">
              <div className="flex flex-wrap items-center justify-between gap-1.5 py-2.5">
                <dt className="text-slate-600">ระดับวงเงิน</dt>
                <dd className="text-right font-primary font-bold text-navy-surface">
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
                <dt className="text-slate-600">หลักฐานบังคับหลังเบิกจ่าย</dt>
                <dd className="mt-0.5 text-slate-700">
                  {approvalTier.requiredEvidence}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Sticky Bottom Actions */}
        <div className="sticky bottom-0 flex items-center gap-2 border-t border-slate-200/80 bg-slate-50 px-6 py-4">
          {canModify ? (
            <>
              <Button
                type="button"
                variant="primary"
                size="full"
                onClick={() => setIsEditing(true)}
                className="h-11 flex-1 gap-1.5 rounded-[6px] bg-brand-yellow font-primary text-xs font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 xl:h-10"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {request.status === "REJECTED"
                    ? "แก้ไขและส่งขออนุมัติใหม่"
                    : "แก้ไขรายการ"}
                </span>
              </Button>
              {!request.linkedRepairId ? (
                <Button
                  type="button"
                  variant="outline"
                  size="auto"
                  disabled={isDeleting}
                  onClick={() => void handleDelete()}
                  className="h-11 gap-1.5 rounded-[6px] border-red-200 bg-white px-3.5 font-primary text-xs font-semibold text-destructive hover:bg-red-50 xl:h-10"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ลบ</span>
                </Button>
              ) : null}
            </>
          ) : (
            <Link
              href="/budget-requests"
              className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-[6px] border border-slate-300 bg-white px-4 font-primary text-xs font-semibold text-slate-800 hover:bg-slate-50 xl:h-10"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>กลับไปหน้ารายการคำขอเบิกงบ</span>
            </Link>
          )}
        </div>
      </aside>

      {/* Lightbox for Receipt Image */}
      {expandedImageUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ภาพใบเสร็จการเบิกจ่าย"
          onClick={() => setExpandedImageUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-[8px] bg-white p-2"
          >
            <button
              type="button"
              onClick={() => setExpandedImageUrl(null)}
              aria-label="ปิดหน้าต่างดูภาพเต็ม"
              className="absolute top-3 right-3 inline-flex size-10 cursor-pointer items-center justify-center rounded-[6px] bg-slate-900/85 text-white hover:bg-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={expandedImageUrl}
              alt="หลักฐานใบเสร็จการเบิกจ่าย"
              className="max-h-[84vh] w-auto rounded-[6px] object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
