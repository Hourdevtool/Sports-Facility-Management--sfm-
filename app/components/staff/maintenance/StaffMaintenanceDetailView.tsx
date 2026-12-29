"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Layers,
  MapPin,
  Maximize2,
  Receipt,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Upload,
  User,
  Wrench,
  X,
} from "lucide-react";

import {
  formatCurrencyTHB,
  formatThaiDateTime,
  getApprovalTierByAmount,
  getRepairProgressInfo,
  REPAIR_SEVERITY_META,
  REPAIR_STATUS_META,
  REPAIR_WORKFLOW_STEPS,
  stripHtmlTags,
} from "@/app/components/staff/maintenance/maintenanceLabels";
import { Button } from "@/app/components/ui/Button";
import { Card } from "@/app/components/ui/Card";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type {
  BudgetRequestStatus,
  RepairSeverity,
  StaffRepairItemDTO,
} from "@/types/report";

interface StaffMaintenanceDetailViewProps {
  readonly initialRepair: StaffRepairItemDTO;
  readonly backQuery?: string;
}

const SEVERITY_OPTIONS: readonly {
  readonly value: RepairSeverity;
  readonly label: string;
  readonly hint: string;
}[] = [
  { value: "LOW", label: "ต่ำ", hint: "ใช้งานต่อได้ รอซ่อมตามรอบ" },
  { value: "MEDIUM", label: "ปานกลาง", hint: "กระทบการใช้งานบางส่วน" },
  { value: "HIGH", label: "สูง", hint: "กระทบการใช้งานหลัก ควรเร่งซ่อม" },
  { value: "URGENT", label: "ด่วนมาก", hint: "เสี่ยงอันตราย/ใช้งานไม่ได้" },
];

const BUDGET_STATUS_META: Readonly<
  Record<
    BudgetRequestStatus,
    { readonly label: string; readonly badgeClass: string }
  >
> = {
  PENDING: {
    label: "รอพิจารณาอนุมัติ",
    badgeClass: "border-indigo-200 bg-indigo-50 text-indigo-900",
  },
  APPROVED: {
    label: "อนุมัติงบแล้ว",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-900",
  },
  REJECTED: {
    label: "ถูกตีกลับ / ไม่อนุมัติ",
    badgeClass: "border-red-200 bg-red-50 text-destructive",
  },
};

const APPROVAL_TIER_MATRIX: readonly {
  readonly tierLabel: string;
  readonly rangeLabel: string;
  readonly approver: string;
  readonly minAmount: number;
  readonly maxAmount: number;
}[] = [
  {
    tierLabel: "ระดับที่ 1",
    rangeLabel: "≤ 500 บาท",
    approver: "ประธานชมรม (เหรัญญิกตรวจ ≤ 24 ชม.)",
    minAmount: 0,
    maxAmount: 500,
  },
  {
    tierLabel: "ระดับที่ 2",
    rangeLabel: "501 – 2,000 บาท",
    approver: "ประธานชมรม",
    minAmount: 500.01,
    maxAmount: 2000,
  },
  {
    tierLabel: "ระดับที่ 3",
    rangeLabel: "2,001 – 5,000 บาท",
    approver: "ประธานชมรม + กรรมการ 2 คน",
    minAmount: 2000.01,
    maxAmount: 5000,
  },
  {
    tierLabel: "ระดับที่ 4",
    rangeLabel: "> 5,000 บาท",
    approver: "มติคณะกรรมการบริหาร",
    minAmount: 5000.01,
    maxAmount: Number.POSITIVE_INFINITY,
  },
];

function getChevronClipPath(index: number, total: number): string {
  if (index === 0) {
    return "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)";
  }
  if (index === total - 1) {
    return "polygon(0 0, 100% 0, 100% 100%, 0 100%, 14px 50%)";
  }
  return "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)";
}

export function StaffMaintenanceDetailView({
  initialRepair,
  backQuery = "",
}: StaffMaintenanceDetailViewProps) {
  // หน้ารายละเอียดงานซ่อมแบบครบข้อมูลพร้อม Chevron Stepper และแผงดำเนินการ
  const router = useRouter();
  const [repair, setRepair] = useState<StaffRepairItemDTO>(initialRepair);

  // ฟอร์มประเมินความเสียหายและประมาณการงบ (ขั้นที่ 2 -> 3)
  const [severityLevel, setSeverityLevel] = useState<RepairSeverity>(
    initialRepair.severityLevel,
  );
  const [estimatedAmountText, setEstimatedAmountText] = useState<string>(
    initialRepair.estimatedAmount !== null
      ? String(initialRepair.estimatedAmount)
      : "",
  );
  const [estimatedError, setEstimatedError] = useState<string | null>(null);

  // ฟอร์มปิดงานหลังได้รับอนุมัติงบแล้ว (ขั้นที่ 4 -> 5)
  const [actualCostText, setActualCostText] = useState<string>(
    initialRepair.actualCost > 0
      ? String(initialRepair.actualCost)
      : initialRepair.estimatedAmount !== null
        ? String(initialRepair.estimatedAmount)
        : "",
  );
  const [actualCostError, setActualCostError] = useState<string | null>(null);
  const [completionNote, setCompletionNote] = useState<string>(
    initialRepair.completionNote ?? "",
  );
  const [completionFile, setCompletionFile] = useState<File | null>(null);
  const [completionPreviewUrl, setCompletionPreviewUrl] = useState<
    string | null
  >(null);
  const [completionFileError, setCompletionFileError] = useState<string | null>(
    null,
  );
  const [isDraggingCompletionFile, setIsDraggingCompletionFile] =
    useState(false);
  const completionFileInputRef = useRef<HTMLInputElement>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [isRefreshingDetail, setIsRefreshingDetail] = useState(false);
  const [expandedImageUrl, setExpandedImageUrl] = useState<string | null>(null);

  const statusMeta = REPAIR_STATUS_META[repair.status];
  const severityMeta = REPAIR_SEVERITY_META[repair.severityLevel];
  const progress = getRepairProgressInfo(repair);
  const plainDescription = stripHtmlTags(repair.description);
  const backHref = backQuery
    ? `/staff/maintenance?${backQuery}`
    : "/staff/maintenance";

  const canAssessAndRequest =
    repair.status === "REPORTED" || repair.budgetRequestStatus === "REJECTED";
  const isAwaitingApproval =
    repair.status === "PENDING_APPROVAL" &&
    repair.budgetRequestStatus !== "REJECTED";
  const canCompleteRepair =
    repair.status === "IN_PROGRESS" ||
    repair.budgetRequestStatus === "APPROVED";

  const parsedEstimated =
    estimatedAmountText.trim() === ""
      ? null
      : Number(estimatedAmountText.trim());
  const previewAmount =
    parsedEstimated !== null &&
    Number.isFinite(parsedEstimated) &&
    parsedEstimated > 0
      ? parsedEstimated
      : (repair.estimatedAmount ?? null);
  const approvalTier =
    previewAmount !== null ? getApprovalTierByAmount(previewAmount) : null;

  const budgetStatusMeta = repair.budgetRequestStatus
    ? BUDGET_STATUS_META[repair.budgetRequestStatus]
    : null;

  const isAssessmentDirty =
    canAssessAndRequest &&
    (severityLevel !== repair.severityLevel ||
      estimatedAmountText.trim() !==
        (repair.estimatedAmount !== null
          ? String(repair.estimatedAmount)
          : ""));

  useEffect(() => {
    if (!isAssessmentDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isAssessmentDirty]);

  const parsedActualCost =
    actualCostText.trim() === "" ? null : Number(actualCostText.trim());
  const overBudgetDelta =
    parsedActualCost !== null &&
    Number.isFinite(parsedActualCost) &&
    repair.estimatedAmount !== null &&
    parsedActualCost > repair.estimatedAmount
      ? Number((parsedActualCost - repair.estimatedAmount).toFixed(2))
      : 0;

  const completedBudgetDelta =
    repair.status === "COMPLETED" && repair.estimatedAmount !== null
      ? Number((repair.actualCost - repair.estimatedAmount).toFixed(2))
      : null;

  const handleBackNavigation = async (
    event: React.MouseEvent<HTMLAnchorElement>,
  ) => {
    // ป้องกันการออกจากหน้าโดยไม่ตั้งใจขณะมีข้อมูลประเมินค้างบันทึก
    if (!isAssessmentDirty) return;
    event.preventDefault();
    const confirmed = await notify.confirm({
      title: "ยังไม่ได้บันทึกผลการประเมิน",
      description:
        "ข้อมูลระดับความเสียหายหรือวงเงินประมาณการที่แก้ไขไว้จะหายไป ต้องการออกจากหน้านี้หรือไม่?",
      confirmText: "ออกจากหน้านี้",
      cancelText: "อยู่แก้ไขต่อ",
      tone: "warning",
    });
    if (confirmed) {
      router.push(backHref);
    }
  };

  const handleRefreshDetail = async () => {
    // เช็กสถานะการอนุมัติล่าสุดจากเซิร์ฟเวอร์โดยไม่ต้องรีโหลดทั้งหน้า
    setIsRefreshingDetail(true);
    try {
      const response = await fetch(`/api/staff/maintenance/${repair.repairId}`, {
        method: "GET",
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly data?: StaffRepairItemDTO;
        readonly message?: string;
      } | null;
      if (!response.ok || !body?.ok || !body.data) {
        notify.error(body?.message ?? "ไม่สามารถตรวจสอบสถานะล่าสุดได้");
        return;
      }
      setRepair(body.data);
      notify.success("อัปเดตสถานะงานซ่อมล่าสุดแล้ว");
      router.refresh();
    } catch {
      notify.error("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setIsRefreshingDetail(false);
    }
  };

  const handleResetAssessment = () => {
    setSeverityLevel(repair.severityLevel);
    setEstimatedAmountText(
      repair.estimatedAmount !== null ? String(repair.estimatedAmount) : "",
    );
    setEstimatedError(null);
  };

  const handleCompletionFileSelect = (file: File | null) => {
    // ตรวจสอบชนิดและขนาดไฟล์หลักฐานหลังซ่อม (PNG, JPG, WebP หรือ PDF ไม่เกิน 10MB)
    setCompletionFileError(null);
    if (!file) return;

    const acceptedTypes = new Set([
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
      "application/pdf",
    ]);
    if (!acceptedTypes.has(file.type)) {
      setCompletionFileError(
        "รองรับเฉพาะไฟล์ PNG, JPG, WebP หรือ PDF เท่านั้น",
      );
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setCompletionFileError("ขนาดไฟล์ต้องไม่เกิน 10MB");
      return;
    }

    if (completionPreviewUrl) {
      URL.revokeObjectURL(completionPreviewUrl);
    }

    setCompletionFile(file);
    setCompletionPreviewUrl(
      file.type === "application/pdf" ? null : URL.createObjectURL(file),
    );
  };

  const handleClearCompletionFile = () => {
    // ล้างไฟล์หลักฐานหลังซ่อมที่เลือกไว้
    if (completionPreviewUrl) {
      URL.revokeObjectURL(completionPreviewUrl);
    }
    setCompletionFile(null);
    setCompletionPreviewUrl(null);
    setCompletionFileError(null);
    if (completionFileInputRef.current) {
      completionFileInputRef.current.value = "";
    }
  };

  const handleSubmitAssessment = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    // บันทึกผลการประเมินความเสียหายและสร้างคำขอใช้งบประมาณส่งให้คณะกรรมการพิจารณา
    event.preventDefault();
    if (isSubmittingRef.current) return;

    const trimmed = estimatedAmountText.trim();
    const amount = Number(trimmed);
    if (
      trimmed === "" ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 10_000_000
    ) {
      setEstimatedError(
        "กรุณาระบุวงเงินประมาณการมากกว่า 0 บาท (ไม่เกิน 10,000,000 บาท)",
      );
      return;
    }

    isSubmittingRef.current = true;
    try {
      const tier = getApprovalTierByAmount(amount);
      const confirmed = await notify.confirm({
        title: "ยืนยันส่งผลประเมินและคำขอใช้งบประมาณ",
        description: `วงเงินประมาณการ ${formatCurrencyTHB(amount)} (${tier.tierLabel}: ${tier.approver}) เรื่องจะถูกส่งให้เหรัญญิกตรวจงบและรออนุมัติตามระเบียบ`,
        confirmText: "ส่งขออนุมัติงบประมาณ",
        cancelText: "กลับไปตรวจสอบ",
        tone: "primary",
      });
      if (!confirmed) return;

      setEstimatedError(null);
      setIsSubmitting(true);

      const response = await fetch(
        `/api/staff/maintenance/${repair.repairId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "assess_and_request_budget",
            severityLevel,
            estimatedAmount: amount,
          }),
        },
      );

      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly data?: StaffRepairItemDTO;
        readonly message?: string;
      } | null;

      if (!response.ok || !body?.ok || !body.data) {
        notify.error(body?.message ?? "ไม่สามารถส่งคำขอใช้งบประมาณได้");
        return;
      }

      setRepair(body.data);
      setSeverityLevel(body.data.severityLevel);
      setEstimatedAmountText(
        body.data.estimatedAmount !== null
          ? String(body.data.estimatedAmount)
          : "",
      );
      notify.success("ส่งผลประเมินและคำขอใช้งบประมาณเรียบร้อยแล้ว");
      router.refresh();
    } catch {
      notify.error("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleCompleteRepair = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    // บันทึกค่าใช้จ่ายจริง เอกสารหลักฐาน และหมายเหตุปิดงานซ่อมหลังได้รับอนุมัติงบประมาณแล้ว
    event.preventDefault();
    if (isSubmittingRef.current) return;

    const trimmed = actualCostText.trim();
    const cost = Number(trimmed);
    if (
      trimmed === "" ||
      !Number.isFinite(cost) ||
      cost < 0 ||
      cost > 10_000_000
    ) {
      setActualCostError("กรุณากรอกค่าใช้จ่ายจริงเป็นตัวเลขตั้งแต่ 0 ขึ้นไป");
      return;
    }

    isSubmittingRef.current = true;
    try {
      const isOverApprovedBudget =
        repair.estimatedAmount !== null && cost > repair.estimatedAmount;
      const overDelta = isOverApprovedBudget
        ? Number((cost - (repair.estimatedAmount ?? 0)).toFixed(2))
        : 0;

      const confirmed = await notify.confirm({
        title: isOverApprovedBudget
          ? "ยืนยันปิดงานซ่อม (ใช้จ่ายเกินวงเงินอนุมัติ)"
          : "ยืนยันบันทึกซ่อมเสร็จสิ้น",
        description: isOverApprovedBudget
          ? `ค่าใช้จ่ายจริง ${formatCurrencyTHB(cost)} เกินวงเงินที่ได้รับอนุมัติ +${formatCurrencyTHB(overDelta)} กรุณาตรวจสอบความถูกต้องและแนบหลักฐานชี้แจงพร้อมใบเสร็จ`
          : `ค่าใช้จ่ายจริง ${formatCurrencyTHB(cost)}${completionFile ? " พร้อมแนบไฟล์หลักฐานเรียบร้อย" : " (สามารถแนบสลิป/ภาพถ่ายหลังซ่อมได้ในฟอร์มนี้)"}`,
        confirmText: "ยืนยันปิดงานซ่อม",
        cancelText: "ยกเลิก",
        tone: isOverApprovedBudget ? "warning" : "primary",
      });
      if (!confirmed) return;

      setActualCostError(null);
      setIsSubmitting(true);

      let uploadedDocsUrl: string | null = null;
      if (completionFile) {
        const formData = new FormData();
        formData.append("file", completionFile);
        const uploadRes = await fetch("/api/staff/maintenance/upload", {
          method: "POST",
          body: formData,
        });
        const uploadBody = (await uploadRes.json().catch(() => null)) as {
          readonly ok?: boolean;
          readonly data?: { readonly fileUrl?: string };
          readonly message?: string;
        } | null;
        if (!uploadRes.ok || !uploadBody?.ok || !uploadBody.data?.fileUrl) {
          notify.error(
            uploadBody?.message ?? "ไม่สามารถอัปโหลดไฟล์หลักฐานได้",
          );
          return;
        }
        uploadedDocsUrl = uploadBody.data.fileUrl;
      }

      const response = await fetch(
        `/api/staff/maintenance/${repair.repairId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "complete_repair",
            actualCost: cost,
            completionDocsUrl: uploadedDocsUrl,
            completionNote: completionNote.trim() || null,
          }),
        },
      );

      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly data?: StaffRepairItemDTO;
        readonly message?: string;
      } | null;

      if (!response.ok || !body?.ok || !body.data) {
        notify.error(body?.message ?? "ไม่สามารถบันทึกปิดงานซ่อมได้");
        return;
      }

      setRepair(body.data);
      handleClearCompletionFile();
      notify.success("บันทึกซ่อมเสร็จสิ้นเรียบร้อยแล้ว");
      router.refresh();
    } catch {
      notify.error("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <section aria-labelledby="maintenance-detail-heading" className="space-y-4">
      {/* Unified Command Header + 4-Column Telemetry Strip */}
      <Card
        variant="default"
        size="full"
        className="select-auto overflow-hidden rounded-[14px] border border-slate-200 bg-white p-0 shadow-none sm:p-0"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={backHref}
                onClick={(event) => void handleBackNavigation(event)}
                className="inline-flex items-center gap-1.5 rounded-[8px] border border-slate-200 bg-slate-50 px-2.5 py-1 font-secondary text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-950"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>กลับหน้ารายการแจ้งซ่อม</span>
              </Link>
              <span className="rounded-[6px] border border-slate-200 bg-slate-100 px-2 py-0.5 font-primary text-xs font-bold text-slate-700 tabular-nums">
                รหัสงาน #{repair.repairId}
              </span>
              {repair.budgetRequestId ? (
                <span className="rounded-[6px] border border-blue-200 bg-blue-50 px-2 py-0.5 font-primary text-xs font-bold text-brand-blue tabular-nums">
                  คำของบ #{repair.budgetRequestId}
                </span>
              ) : null}
            </div>

            <h1
              id="maintenance-detail-heading"
              className="font-primary text-xl font-bold tracking-tight text-slate-950 sm:text-2xl"
            >
              {repair.title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center rounded-[8px] border px-2.5 py-1 font-secondary text-xs font-semibold",
                severityMeta.badgeClass,
              )}
            >
              ความเสียหาย: {severityMeta.label}
            </span>
            <span
              className={cn(
                "inline-flex items-center rounded-[8px] border px-2.5 py-1 font-secondary text-xs font-semibold",
                progress.isRejected
                  ? "border-red-200 bg-red-50 text-destructive"
                  : statusMeta.badgeClass,
              )}
            >
              {progress.isRejected ? "คำขอใช้งบถูกตีกลับ" : statusMeta.label}
            </span>
            <Button
              type="button"
              variant="outline"
              size="auto"
              disabled={isRefreshingDetail}
              onClick={() => void handleRefreshDetail()}
              className="h-8 gap-1.5 rounded-[8px] border-slate-200 bg-white px-2.5 font-secondary text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  isRefreshingDetail && "animate-spin",
                )}
                aria-hidden="true"
              />
              <span>รีเฟรช</span>
            </Button>
          </div>
        </div>

        {/* Dense 4-Column Telemetry Strip (All Fetched Data Visible at a Glance) */}
        <dl className="grid grid-cols-1 divide-y divide-slate-200/80 bg-slate-50/60 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="px-5 py-3.5 sm:px-6">
            <dt className="flex items-center gap-1.5 font-secondary text-xs font-medium text-slate-500">
              <MapPin
                className="h-3.5 w-3.5 text-brand-blue"
                aria-hidden="true"
              />
              <span>สนาม / ประเภทกีฬา</span>
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-slate-900">
              {repair.facilityName}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-500">
              ชนิดกีฬา: {repair.sportType} (รหัสสนาม #{repair.facilityId})
            </dd>
          </div>

          <div className="px-5 py-3.5 sm:px-6">
            <dt className="flex items-center gap-1.5 font-secondary text-xs font-medium text-slate-500">
              <User
                className="h-3.5 w-3.5 text-brand-blue"
                aria-hidden="true"
              />
              <span>ผู้แจ้งเรื่อง / วันที่รับแจ้ง</span>
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-slate-900">
              {repair.reporterName ?? "ผู้แจ้งไม่ระบุตัวตน"}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-500 tabular-nums">
              {formatThaiDateTime(repair.createdAt)}
            </dd>
          </div>

          <div className="px-5 py-3.5 sm:px-6">
            <dt className="flex items-center gap-1.5 font-secondary text-xs font-medium text-slate-500">
              <Banknote
                className="h-3.5 w-3.5 text-brand-blue"
                aria-hidden="true"
              />
              <span>วงเงินประมาณการ / คำของบ</span>
            </dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2 font-primary text-sm font-bold text-slate-900 tabular-nums">
              <span>
                {repair.estimatedAmount !== null
                  ? formatCurrencyTHB(repair.estimatedAmount)
                  : "ยังไม่ระบุงบประมาณ"}
              </span>
              {budgetStatusMeta ? (
                <span
                  className={cn(
                    "inline-flex items-center rounded-[6px] border px-1.5 py-0.5 font-secondary text-[11px] font-semibold",
                    budgetStatusMeta.badgeClass,
                  )}
                >
                  {budgetStatusMeta.label}
                </span>
              ) : null}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-500 tabular-nums">
              {repair.budgetApprovedDate
                ? `อนุมัติเมื่อ ${formatThaiDateTime(repair.budgetApprovedDate)}`
                : repair.budgetRequestId
                  ? `เลขที่คำขอ #${repair.budgetRequestId}`
                  : "ยังไม่สร้างคำขอใช้งบประมาณ"}
            </dd>
          </div>

          <div className="px-5 py-3.5 sm:px-6">
            <dt className="flex items-center gap-1.5 font-secondary text-xs font-medium text-slate-500">
              <Receipt
                className="h-3.5 w-3.5 text-brand-blue"
                aria-hidden="true"
              />
              <span>ค่าใช้จ่ายจริง / การปิดงาน</span>
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-slate-900 tabular-nums">
              {repair.status === "COMPLETED" || repair.actualCost > 0
                ? formatCurrencyTHB(repair.actualCost)
                : "รอดำเนินการซ่อม"}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-500 tabular-nums">
              {repair.completedAt
                ? `ปิดงานเมื่อ ${formatThaiDateTime(repair.completedAt)}`
                : "ต้องแนบภาพและใบเสร็จภายใน 7 วันหลังซ่อม"}
            </dd>
          </div>
        </dl>
      </Card>

      {/* Chevron Stepper Workflow Progress Card */}
      <Card
        variant="default"
        size="full"
        className="select-auto space-y-4 rounded-[14px] border border-slate-200 bg-white p-5 shadow-none sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]",
                progress.isRejected
                  ? "bg-red-50 text-destructive"
                  : repair.status === "COMPLETED"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-blue-50 text-brand-blue",
              )}
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-primary text-sm font-bold text-slate-950">
                ความคืบหน้าขั้นตอนการแจ้งซ่อมและขออนุมัติงบประมาณ
              </h2>
              <p
                className={cn(
                  "mt-0.5 font-secondary text-xs font-medium",
                  progress.isRejected ? "text-destructive" : "text-slate-600",
                )}
              >
                {progress.label}
                {repair.budgetRequestId
                  ? ` · เลขที่คำขอใช้งบ #${repair.budgetRequestId}`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="rounded-full bg-slate-100 px-3 py-1 font-secondary text-xs font-semibold text-slate-700 tabular-nums">
              ขั้นที่ {progress.currentStep} จาก {REPAIR_WORKFLOW_STEPS.length}
            </span>
            <span
              className={cn(
                "font-primary text-lg font-bold tabular-nums",
                progress.isRejected
                  ? "text-destructive"
                  : repair.status === "COMPLETED"
                    ? "text-emerald-700"
                    : "text-navy-surface",
              )}
            >
              {progress.percent}%
            </span>
          </div>
        </div>

        {/* Desktop Interlocking Chevron Stepper (Matches Reference Image) */}
        <div
          role="progressbar"
          aria-label={`ความคืบหน้าการดำเนินงาน: ${progress.label}`}
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="hidden md:block"
        >
          <ol className="flex w-full items-stretch overflow-hidden rounded-[12px] bg-white">
            {REPAIR_WORKFLOW_STEPS.map((item, index) => {
              const isCompleted = progress.currentStep > item.step;
              const isCurrent = progress.currentStep === item.step;
              const total = REPAIR_WORKFLOW_STEPS.length;

              return (
                <li
                  key={item.step}
                  style={{
                    clipPath: getChevronClipPath(index, total),
                    zIndex: total - index,
                  }}
                  className={cn(
                    "relative flex min-h-[54px] flex-1 items-center justify-center px-5 py-2.5 text-center transition-colors duration-200",
                    index > 0 && "-ml-[11px]",
                    isCompleted
                      ? "bg-card text-white"
                      : isCurrent
                        ? progress.isRejected
                          ? "bg-destructive text-white"
                          : "bg-brand-blue text-white"
                        : "bg-slate-100 text-slate-600",
                  )}
                >
                  <div className="flex items-center justify-center gap-2 pl-2">
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full font-primary text-xs font-bold tabular-nums",
                        isCompleted
                          ? "bg-white/20 text-white"
                          : isCurrent
                            ? "bg-white text-slate-900"
                            : "bg-slate-200 text-slate-600",
                      )}
                    >
                      {isCompleted ? (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        item.step
                      )}
                    </span>
                    <span className="font-primary text-xs font-bold leading-tight whitespace-nowrap lg:text-[13px]">
                      {item.shortLabel}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Step Sub-details Row Under Chevrons */}
          <div className="mt-2.5 grid grid-cols-5 gap-2">
            {REPAIR_WORKFLOW_STEPS.map((item) => {
              const isCompleted = progress.currentStep > item.step;
              const isCurrent = progress.currentStep === item.step;
              return (
                <div
                  key={item.step}
                  className={cn(
                    "rounded-[8px] border px-2.5 py-2",
                    isCurrent
                      ? progress.isRejected
                        ? "border-red-200 bg-red-50/70"
                        : "border-brand-blue/30 bg-blue-50/60"
                      : isCompleted
                        ? "border-slate-200/80 bg-slate-50/80"
                        : "border-slate-100 bg-slate-50/40",
                  )}
                >
                  <p
                    className={cn(
                      "font-secondary text-[11px] font-semibold leading-snug",
                      isCurrent
                        ? progress.isRejected
                          ? "text-destructive"
                          : "text-brand-blue"
                        : isCompleted
                          ? "text-navy-surface"
                          : "text-slate-400",
                    )}
                  >
                    {isCompleted
                      ? "เสร็จสิ้นแล้ว"
                      : isCurrent
                        ? progress.isRejected
                          ? "ต้องแก้ไขใหม่"
                          : "กำลังดำเนินการ"
                        : "รอดำเนินการ"}
                  </p>
                  <p className="mt-0.5 font-secondary text-xs leading-snug text-slate-600">
                    {item.detailLabel}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Mobile Compact Chevron Step List */}
        <ol className="space-y-2 md:hidden">
          {REPAIR_WORKFLOW_STEPS.map((item) => {
            const isCompleted = progress.currentStep > item.step;
            const isCurrent = progress.currentStep === item.step;
            return (
              <li
                key={item.step}
                className={cn(
                  "flex items-center gap-3 rounded-[10px] border px-3 py-2.5",
                  isCompleted
                    ? "border-card/20 bg-card text-white"
                    : isCurrent
                      ? progress.isRejected
                        ? "border-destructive bg-destructive text-white"
                        : "border-brand-blue bg-brand-blue text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700",
                )}
              >
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full font-primary text-xs font-bold tabular-nums",
                    isCompleted
                      ? "bg-white/20 text-white"
                      : isCurrent
                        ? "bg-white text-slate-900"
                        : "bg-slate-200 text-slate-600",
                  )}
                >
                  {isCompleted ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    item.step
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-primary text-xs font-bold">
                    {item.shortLabel}
                  </p>
                  <p
                    className={cn(
                      "font-secondary text-xs",
                      isCompleted || isCurrent
                        ? "text-white/85"
                        : "text-slate-500",
                    )}
                  >
                    {item.detailLabel}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </Card>

      {/* Main 12-Column Dense Operational Workbench */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Column (7 cols): Incident Details, Evidence, & Approval Rule Matrix */}
        <div className="space-y-5 lg:col-span-7">
          {/* Incident Description & Evidence Card */}
          <Card
            variant="default"
            size="full"
            className="select-auto overflow-hidden rounded-[14px] border border-slate-200 bg-white p-0 shadow-none sm:p-0"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-3.5 sm:px-6">
              <div className="flex items-center gap-2">
                <ClipboardList
                  className="h-4 w-4 text-brand-blue"
                  aria-hidden="true"
                />
                <h2 className="font-primary text-base font-bold text-slate-950">
                  รายละเอียดข้อขัดข้องและหลักฐานหน้างาน
                </h2>
              </div>
              <span className="font-secondary text-xs font-medium text-slate-500 tabular-nums">
                อัปเดตล่าสุด {formatThaiDateTime(repair.createdAt)}
              </span>
            </div>

            {repair.imageUrl ? (
              <div className="relative aspect-[16/9] w-full border-b border-slate-200 bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={repair.imageUrl}
                  alt={repair.title}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setExpandedImageUrl(repair.imageUrl)}
                  aria-label="ขยายดูรูปถ่ายความเสียหายแบบเต็มภาพ"
                  className="absolute right-3 bottom-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white/95 px-3 font-secondary text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:bg-white"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ดูภาพเต็ม</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-3 text-slate-600 sm:px-6">
                <div className="flex items-center gap-2">
                  <ImageIcon
                    className="h-4 w-4 shrink-0 text-slate-400"
                    aria-hidden="true"
                  />
                  <span className="font-secondary text-xs font-medium">
                    ผู้แจ้งไม่ได้แนบรูปถ่ายความเสียหายประกอบ
                  </span>
                </div>
                <span className="rounded-[6px] bg-slate-200/70 px-2 py-0.5 font-secondary text-[11px] font-medium text-slate-600">
                  ไม่มีภาพแนบ
                </span>
              </div>
            )}

            <div className="space-y-4 p-5 sm:p-6">
              <div>
                <h3 className="font-primary text-xs font-bold tracking-wide text-slate-500 uppercase">
                  คำอธิบายปัญหาที่ได้รับแจ้ง
                </h3>
                <div className="mt-2 rounded-[10px] border border-slate-200/80 bg-slate-50/70 p-4">
                  <p className="max-w-[75ch] whitespace-pre-line font-secondary text-sm leading-relaxed text-slate-800">
                    {plainDescription || "ไม่มีรายละเอียดเพิ่มเติม"}
                  </p>
                </div>
              </div>

              {/* Structured Metadata Grid */}
              <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
                <div className="rounded-[10px] border border-slate-200/70 bg-white px-3.5 py-2.5">
                  <p className="font-secondary text-xs text-slate-500">
                    รหัสแจ้งซ่อม
                  </p>
                  <p className="mt-0.5 font-primary text-sm font-bold text-slate-900 tabular-nums">
                    #{repair.repairId}
                  </p>
                </div>
                <div className="rounded-[10px] border border-slate-200/70 bg-white px-3.5 py-2.5">
                  <p className="font-secondary text-xs text-slate-500">
                    เลขที่คำของบ
                  </p>
                  <p className="mt-0.5 font-primary text-sm font-bold text-slate-900 tabular-nums">
                    {repair.budgetRequestId ? `#${repair.budgetRequestId}` : "-"}
                  </p>
                </div>
                <div className="col-span-2 rounded-[10px] border border-slate-200/70 bg-white px-3.5 py-2.5 sm:col-span-1">
                  <p className="font-secondary text-xs text-slate-500">
                    สถานะคำของบ
                  </p>
                  <p className="mt-0.5 font-primary text-sm font-bold text-slate-900">
                    {budgetStatusMeta ? budgetStatusMeta.label : "ยังไม่ยื่นขอ"}
                  </p>
                </div>
              </div>
            </div>
          </Card>

          {/* 4-Tier Approval Reference Matrix (Always Visible for Operational Clarity) */}
          <Card
            variant="default"
            size="full"
            className="select-auto overflow-hidden rounded-[14px] border border-slate-200 bg-white p-0 shadow-none sm:p-0"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-3.5 sm:px-6">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="h-4 w-4 text-brand-blue"
                  aria-hidden="true"
                />
                <h2 className="font-primary text-sm font-bold text-slate-950">
                  ตารางเกณฑ์อำนาจอนุมัติงบซ่อมบำรุง 4 ระดับ (ระเบียบข้อ 11)
                </h2>
              </div>
              {approvalTier ? (
                <span className="rounded-full bg-brand-blue/10 px-2.5 py-0.5 font-secondary text-xs font-semibold text-brand-blue">
                  ตรงกับ{approvalTier.tierLabel}
                </span>
              ) : null}
            </div>

            <div className="divide-y divide-slate-100">
              {APPROVAL_TIER_MATRIX.map((row) => {
                const isMatchedTier =
                  previewAmount !== null &&
                  previewAmount >= row.minAmount &&
                  previewAmount <= row.maxAmount;
                return (
                  <div
                    key={row.tierLabel}
                    className={cn(
                      "flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6",
                      isMatchedTier ? "bg-blue-50/70" : "bg-white",
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          "inline-flex min-w-[68px] items-center justify-center rounded-[6px] px-2 py-0.5 font-primary text-xs font-bold",
                          isMatchedTier
                            ? "bg-brand-blue text-white"
                            : "bg-slate-100 text-slate-700",
                        )}
                      >
                        {row.tierLabel}
                      </span>
                      <span className="font-primary text-xs font-bold text-slate-900 tabular-nums">
                        {row.rangeLabel}
                      </span>
                    </div>
                    <p className="font-secondary text-xs text-slate-600 sm:text-right">
                      {row.approver}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Right Column (5 cols): Sticky Action Workbench */}
        <div className="lg:sticky lg:top-6 lg:col-span-5">
          {canAssessAndRequest ? (
            <Card
              variant="default"
              size="full"
              className="select-auto rounded-[14px] border border-slate-200 bg-white p-5 shadow-none sm:p-6"
            >
              <form noValidate onSubmit={handleSubmitAssessment}>
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-start gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-brand-yellow/25 text-gold-900">
                      <Wrench className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="font-primary text-base font-bold text-slate-950">
                        ประเมินความเสียหายและขอใช้งบประมาณ
                      </h2>
                      <p className="mt-0.5 font-secondary text-xs text-slate-600">
                        ระบุระดับความเสียหายและวงเงินประมาณการเพื่อส่งขออนุมัติ
                      </p>
                    </div>
                  </div>
                  {isAssessmentDirty ? (
                    <span className="shrink-0 rounded-[6px] border border-amber-200 bg-amber-50 px-2 py-0.5 font-secondary text-xs font-semibold text-amber-900">
                      ยังไม่บันทึก
                    </span>
                  ) : null}
                </div>

                {progress.isRejected ? (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-red-200 bg-red-50 p-3 text-destructive"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <p className="font-secondary text-xs leading-relaxed">
                      คำขอใช้งบประมาณก่อนหน้าไม่ได้รับอนุมัติ กรุณาปรับปรุงผลประเมินหรือวงเงินประมาณการแล้วส่งเรื่องใหม่อีกครั้ง
                    </p>
                  </div>
                ) : null}

                <div className="mt-5 space-y-5">
                  {/* Severity Assessment */}
                  <div className="space-y-2">
                    <span
                      id="severity-assess-label"
                      className="font-secondary text-sm font-medium text-slate-800"
                    >
                      ประเมินระดับความเสียหาย
                    </span>
                    <div
                      role="group"
                      aria-labelledby="severity-assess-label"
                      className="grid grid-cols-2 gap-2"
                    >
                      {SEVERITY_OPTIONS.map((option) => {
                        const isSelected = severityLevel === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setSeverityLevel(option.value)}
                            className={cn(
                              "flex cursor-pointer flex-col items-start rounded-[10px] border p-2.5 text-left transition-colors",
                              isSelected
                                ? "border-card bg-card text-white"
                                : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50",
                            )}
                          >
                            <span className="font-primary text-xs font-bold">
                              {option.label}
                            </span>
                            <span
                              className={cn(
                                "mt-0.5 font-secondary text-xs leading-snug",
                                isSelected
                                  ? "text-white/80"
                                  : "text-slate-500",
                              )}
                            >
                              {option.hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Estimated Budget Input */}
                  <div className="space-y-2">
                    <Label htmlFor="repair-estimated-amount">
                      ประมาณการวงเงินค่าซ่อม (บาท){" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="repair-estimated-amount"
                      name="estimatedAmount"
                      type="number"
                      min="1"
                      step="0.01"
                      inputMode="decimal"
                      aria-invalid={Boolean(estimatedError)}
                      aria-describedby={
                        estimatedError
                          ? "repair-estimated-amount-error"
                          : undefined
                      }
                      value={estimatedAmountText}
                      onChange={(event) => {
                        setEstimatedAmountText(event.target.value);
                        if (estimatedError) setEstimatedError(null);
                      }}
                      onWheel={(event) => event.currentTarget.blur()}
                      placeholder="เช่น 1500"
                      className="rounded-[10px] border-slate-300 bg-white tabular-nums"
                    />
                    {estimatedError ? (
                      <p
                        id="repair-estimated-amount-error"
                        role="alert"
                        className="font-secondary text-xs text-destructive"
                      >
                        {estimatedError}
                      </p>
                    ) : null}
                  </div>

                  {/* Live 4-Tier Approval Rule Box */}
                  {approvalTier ? (
                    <div className="space-y-2 rounded-[10px] border border-blue-200/80 bg-blue-50/50 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-primary text-xs font-bold text-card">
                          <ShieldCheck
                            className="h-4 w-4 text-brand-blue"
                            aria-hidden="true"
                          />
                          เกณฑ์อนุมัติที่ใช้ ({approvalTier.tierLabel})
                        </span>
                        <span className="font-secondary text-xs font-semibold text-slate-700">
                          {approvalTier.rangeLabel}
                        </span>
                      </div>
                      <dl className="space-y-1.5 border-t border-blue-200/60 pt-2 font-secondary text-xs">
                        <div>
                          <dt className="text-slate-500">
                            ขั้นตรวจสอบก่อนอนุมัติ:
                          </dt>
                          <dd className="font-medium text-slate-900">
                            {approvalTier.preCheck}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">
                            ผู้มีอำนาจอนุมัติ (ข้อ 11):
                          </dt>
                          <dd className="font-semibold text-card">
                            {approvalTier.approver}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500">
                            หลักฐานบังคับในระบบ:
                          </dt>
                          <dd className="text-slate-700">
                            {approvalTier.requiredEvidence}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  ) : (
                    <p className="rounded-[10px] border border-dashed border-slate-200 bg-slate-50/70 p-3 font-secondary text-xs text-slate-600">
                      กรอกวงเงินประมาณการเพื่อให้ระบบแสดงเกณฑ์ผู้มีอำนาจอนุมัติ 4 ระดับ (ข้อ 11) และหลักฐานที่ต้องแนบอัตโนมัติ
                    </p>
                  )}

                  <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                    {isAssessmentDirty ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="auto"
                        disabled={isSubmitting}
                        onClick={handleResetAssessment}
                        className="h-11 gap-1.5 rounded-[10px] border-slate-300 bg-white px-3.5 font-secondary text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        <span>คืนค่าเดิม</span>
                      </Button>
                    ) : null}

                    <Button
                      type="submit"
                      variant="primary"
                      size="full"
                      disabled={isSubmitting}
                      className="h-11 flex-1 gap-2 rounded-[10px] bg-brand-yellow font-primary text-sm font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {isSubmitting
                          ? "กำลังส่งเรื่อง..."
                          : "บันทึกผลประเมินและส่งขออนุมัติงบ"}
                      </span>
                    </Button>
                  </div>
                </div>
              </form>
            </Card>
          ) : isAwaitingApproval ? (
            <Card
              variant="default"
              size="full"
              className="select-auto space-y-4 rounded-[14px] border border-slate-200 bg-white p-5 shadow-none sm:p-6"
            >
              <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-indigo-50 text-indigo-700">
                  <Clock className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-primary text-base font-bold text-slate-950">
                    รอพิจารณาอนุมัติงบประมาณ
                  </h2>
                  <p className="mt-0.5 font-secondary text-xs leading-relaxed text-slate-600">
                    ส่งคำขอใช้งบประมาณเลขที่ #{repair.budgetRequestId ?? "-"} แล้ว อยู่ระหว่างรอเหรัญญิกตรวจงบและผู้มีอำนาจอนุมัติ
                  </p>
                </div>
              </div>

              {repair.estimatedAmount !== null && approvalTier ? (
                <div className="space-y-2.5 rounded-[10px] border border-slate-200 bg-slate-50 p-4 font-secondary text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">วงเงินที่ขออนุมัติ</span>
                    <span className="font-primary text-base font-bold text-slate-950 tabular-nums">
                      {formatCurrencyTHB(repair.estimatedAmount)}
                    </span>
                  </div>
                  <div className="border-t border-slate-200/80 pt-2.5">
                    <p className="text-slate-500">ขั้นตรวจสอบก่อนอนุมัติ</p>
                    <p className="font-medium text-slate-900">
                      {approvalTier.preCheck}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">ผู้มีอำนาจอนุมัติ (ข้อ 11)</p>
                    <p className="font-semibold text-card">
                      {approvalTier.approver}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">หลักฐานที่ต้องแนบหลังอนุมัติ</p>
                    <p className="text-slate-700">
                      {approvalTier.requiredEvidence}
                    </p>
                  </div>
                </div>
              ) : null}

              <Button
                type="button"
                variant="outline"
                size="full"
                disabled={isRefreshingDetail}
                onClick={() => void handleRefreshDetail()}
                className="h-10 gap-2 rounded-[10px] border-slate-300 bg-white font-secondary text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5",
                    isRefreshingDetail && "animate-spin",
                  )}
                  aria-hidden="true"
                />
                <span>
                  {isRefreshingDetail
                    ? "กำลังตรวจสอบสถานะ..."
                    : "ตรวจสอบสถานะการอนุมัติล่าสุด"}
                </span>
              </Button>
            </Card>
          ) : canCompleteRepair ? (
            <Card
              variant="default"
              size="full"
              className="select-auto rounded-[14px] border border-slate-200 bg-white p-5 shadow-none sm:p-6"
            >
              <form noValidate onSubmit={handleCompleteRepair}>
                <div className="border-b border-slate-100 pb-4">
                  <h2 className="font-primary text-base font-bold text-slate-950">
                    บันทึกผลการซ่อมแซม (อนุมัติงบแล้ว)
                  </h2>
                  <p className="mt-1 font-secondary text-xs text-slate-600">
                    คำขอใช้งบประมาณ #{repair.budgetRequestId ?? "-"} ได้รับอนุมัติแล้ว เมื่อดำเนินการซ่อมเสร็จให้บันทึกยอดใช้จ่ายจริงเพื่อปิดงาน
                  </p>
                </div>

                <div className="mt-5 space-y-4">
                  {repair.estimatedAmount !== null ? (
                    <div className="space-y-1.5 rounded-[10px] border border-blue-200 bg-blue-50/60 px-3.5 py-3 font-secondary text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-700">
                          วงเงินที่ได้รับอนุมัติ
                        </span>
                        <span className="font-primary text-sm font-bold text-brand-blue tabular-nums">
                          {formatCurrencyTHB(repair.estimatedAmount)}
                        </span>
                      </div>
                      {repair.budgetApprovedDate ? (
                        <div className="flex items-center justify-between text-slate-500">
                          <span>วันที่อนุมัติ</span>
                          <span className="tabular-nums">
                            {formatThaiDateTime(repair.budgetApprovedDate)}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="space-y-2">
                    <span className="font-secondary text-sm font-medium text-slate-800">
                      แนบหลักฐานหลังซ่อม / สลิป / ใบเสร็จ
                    </span>
                    <input
                      ref={completionFileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,application/pdf"
                      className="sr-only"
                      aria-label="เลือกไฟล์หลักฐานหลังซ่อม สลิป หรือใบเสร็จ"
                      onChange={(event) =>
                        handleCompletionFileSelect(
                          event.target.files?.[0] ?? null,
                        )
                      }
                    />

                    {!completionFile ? (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => completionFileInputRef.current?.click()}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            completionFileInputRef.current?.click();
                          }
                        }}
                        onDragOver={(event) => {
                          event.preventDefault();
                          setIsDraggingCompletionFile(true);
                        }}
                        onDragLeave={(event) => {
                          event.preventDefault();
                          setIsDraggingCompletionFile(false);
                        }}
                        onDrop={(event) => {
                          event.preventDefault();
                          setIsDraggingCompletionFile(false);
                          handleCompletionFileSelect(
                            event.dataTransfer.files[0] ?? null,
                          );
                        }}
                        className={cn(
                          "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[12px] border-2 border-dashed px-4 py-6 text-center transition-colors",
                          isDraggingCompletionFile
                            ? "border-brand-blue bg-blue-100/70"
                            : "border-brand-blue/45 bg-blue-50/70 hover:border-brand-blue hover:bg-blue-50",
                        )}
                      >
                        <Upload
                          className="h-5 w-5 text-brand-blue"
                          aria-hidden="true"
                        />
                        <p className="font-primary text-xs font-bold text-brand-blue">
                          อัปโหลดภาพถ่ายหลังซ่อม / สลิป / ใบเสร็จ
                        </p>
                        <p className="font-secondary text-[11px] text-slate-500">
                          PNG, JPG, WebP หรือ PDF (ไม่เกิน 10MB)
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3 rounded-[10px] border border-slate-200 bg-slate-50 p-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          {completionPreviewUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={completionPreviewUrl}
                              alt="ตัวอย่างหลักฐานหลังซ่อม"
                              className="h-12 w-12 shrink-0 rounded-[8px] border border-slate-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] border border-red-200 bg-red-50 text-destructive">
                              <FileText
                                className="h-5 w-5"
                                aria-hidden="true"
                              />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-secondary text-xs font-semibold text-slate-900">
                              {completionFile.name}
                            </p>
                            <p className="font-secondary text-[11px] text-slate-500 tabular-nums">
                              {(completionFile.size / 1024).toFixed(0)} KB
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleClearCompletionFile}
                          aria-label="ลบไฟล์หลักฐานที่เลือก"
                          className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    {completionFileError ? (
                      <p
                        role="alert"
                        className="font-secondary text-xs text-destructive"
                      >
                        {completionFileError}
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="repair-actual-cost">
                      ค่าใช้จ่ายจริงที่เกิดขึ้น (บาท)
                    </Label>
                    <Input
                      id="repair-actual-cost"
                      name="actualCost"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      aria-invalid={Boolean(actualCostError)}
                      aria-describedby={
                        actualCostError
                          ? "repair-actual-cost-error"
                          : undefined
                      }
                      value={actualCostText}
                      onChange={(event) => {
                        setActualCostText(event.target.value);
                        if (actualCostError) setActualCostError(null);
                      }}
                      onWheel={(event) => event.currentTarget.blur()}
                      placeholder="0.00"
                      className="rounded-[10px] border-slate-300 bg-white tabular-nums"
                    />
                    {actualCostError ? (
                      <p
                        id="repair-actual-cost-error"
                        role="alert"
                        className="font-secondary text-xs text-destructive"
                      >
                        {actualCostError}
                      </p>
                    ) : null}
                    {overBudgetDelta > 0 ? (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-[10px] border border-amber-300 bg-amber-50 p-3 text-amber-950"
                      >
                        <AlertTriangle
                          className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                          aria-hidden="true"
                        />
                        <p className="font-secondary text-xs leading-relaxed">
                          ยอดค่าใช้จ่ายจริงเกินวงเงินที่ได้รับอนุมัติ{" "}
                          <strong className="tabular-nums">
                            +{formatCurrencyTHB(overBudgetDelta)}
                          </strong>{" "}
                          กรุณาตรวจสอบใบเสร็จและเตรียมเอกสารชี้แจงเพิ่มเติม
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="repair-completion-note">
                      หมายเหตุ / ข้อมูลการปิดงานบำรุงรักษา
                    </Label>
                    <textarea
                      id="repair-completion-note"
                      name="completionNote"
                      rows={3}
                      maxLength={2000}
                      value={completionNote}
                      onChange={(event) => setCompletionNote(event.target.value)}
                      placeholder="ระบุงานที่ดำเนินการ วัสดุที่ใช้ เลขที่ใบเสร็จ หรือผู้รับผิดชอบ"
                      className="w-full resize-y rounded-[10px] border border-slate-300 bg-white px-3.5 py-2.5 font-secondary text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none"
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="full"
                    disabled={isSubmitting}
                    className="h-11 gap-2 rounded-[10px] bg-brand-yellow font-primary text-sm font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 disabled:opacity-50"
                  >
                    <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isSubmitting ? "กำลังบันทึก..." : "บันทึกปิดงานซ่อม"}
                    </span>
                  </Button>
                </div>
              </form>
            </Card>
          ) : (
            <Card
              variant="default"
              size="full"
              className="select-auto space-y-4 rounded-[14px] border border-emerald-200 bg-emerald-50/40 p-5 shadow-none sm:p-6"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-primary text-base font-bold text-emerald-950">
                    ดำเนินการซ่อมเสร็จสิ้นแล้ว
                  </h2>
                  <p className="mt-1 font-secondary text-xs text-emerald-900/80">
                    บันทึกปิดงานเรียบร้อยแล้ว กรุณาเก็บ/แนบภาพถ่ายและใบเสร็จหลักฐานภายใน 7 วันตามระเบียบ
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 rounded-[10px] border border-emerald-200/80 bg-white p-4 font-secondary text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">วงเงินที่ได้รับอนุมัติ</span>
                  <span className="font-primary text-sm font-semibold text-slate-700 tabular-nums">
                    {repair.estimatedAmount !== null
                      ? formatCurrencyTHB(repair.estimatedAmount)
                      : "-"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">ค่าใช้จ่ายจริง</span>
                  <span className="font-primary text-sm font-bold text-slate-950 tabular-nums">
                    {formatCurrencyTHB(repair.actualCost)}
                  </span>
                </div>
                {completedBudgetDelta !== null ? (
                  <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                    <span className="text-slate-500">ส่วนต่างงบประมาณ</span>
                    <span
                      className={cn(
                        "font-primary text-xs font-bold tabular-nums",
                        completedBudgetDelta > 0
                          ? "text-amber-700"
                          : "text-emerald-700",
                      )}
                    >
                      {completedBudgetDelta > 0
                        ? `เกินงบ +${formatCurrencyTHB(completedBudgetDelta)}`
                        : completedBudgetDelta < 0
                          ? `ประหยัดงบ ${formatCurrencyTHB(Math.abs(completedBudgetDelta))}`
                          : "ตรงตามงบที่อนุมัติ"}
                    </span>
                  </div>
                ) : null}
                {repair.budgetApprovedDate ? (
                  <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                    <span className="text-slate-500">วันที่อนุมัติงบ</span>
                    <span className="font-medium text-slate-900 tabular-nums">
                      {formatThaiDateTime(repair.budgetApprovedDate)}
                    </span>
                  </div>
                ) : null}
                {repair.completedAt ? (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">วันที่ปิดงาน</span>
                    <span className="font-medium text-slate-900 tabular-nums">
                      {formatThaiDateTime(repair.completedAt)}
                    </span>
                  </div>
                ) : null}
              </div>

              {repair.completionNote ? (
                <div className="rounded-[10px] border border-emerald-200/80 bg-white p-3.5">
                  <p className="font-primary text-xs font-bold text-slate-700">
                    หมายเหตุการปิดงาน
                  </p>
                  <p className="mt-1 whitespace-pre-line font-secondary text-xs leading-relaxed text-slate-700">
                    {repair.completionNote}
                  </p>
                </div>
              ) : null}

              {repair.completionDocsUrl ? (
                <div className="rounded-[10px] border border-emerald-200/80 bg-white p-3.5">
                  <p className="mb-2 font-primary text-xs font-bold text-slate-700">
                    หลักฐานหลังซ่อม / สลิป / ใบเสร็จที่แนบ
                  </p>
                  {repair.completionDocsUrl.toLowerCase().endsWith(".pdf") ? (
                    <a
                      href={repair.completionDocsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-[8px] border border-slate-200 bg-slate-50 px-3 py-2 font-secondary text-xs font-semibold text-brand-blue hover:bg-blue-50"
                    >
                      <FileText className="h-4 w-4" aria-hidden="true" />
                      <span>เปิดดูไฟล์ PDF หลักฐาน</span>
                      <ExternalLink
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                    </a>
                  ) : (
                    <div className="relative overflow-hidden rounded-[8px] border border-slate-200 bg-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={repair.completionDocsUrl}
                        alt="หลักฐานหลังซ่อม"
                        className="max-h-48 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedImageUrl(repair.completionDocsUrl)
                        }
                        aria-label="ขยายดูภาพหลักฐานหลังซ่อม"
                        className="absolute right-2 bottom-2 inline-flex h-8 cursor-pointer items-center gap-1 rounded-[6px] border border-slate-200 bg-white/95 px-2.5 font-secondary text-xs font-semibold text-slate-800 shadow-xs hover:bg-white"
                      >
                        <Maximize2
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>ดูภาพเต็ม</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : null}
            </Card>
          )}
        </div>
      </div>

      {/* Full Image Viewer Modal */}
      {expandedImageUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="รูปถ่ายหลักฐานขนาดเต็ม"
          onClick={() => setExpandedImageUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-[12px] bg-white p-2"
          >
            <button
              type="button"
              onClick={() => setExpandedImageUrl(null)}
              aria-label="ปิดหน้าต่างดูภาพเต็ม"
              className="absolute top-3 right-3 inline-flex size-9 cursor-pointer items-center justify-center rounded-[8px] bg-slate-900/80 text-white hover:bg-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={expandedImageUrl}
              alt={repair.title}
              className="max-h-[84vh] w-auto rounded-[8px] object-contain"
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
