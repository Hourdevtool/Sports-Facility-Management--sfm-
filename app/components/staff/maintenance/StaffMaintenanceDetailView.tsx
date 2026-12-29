"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Maximize2,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";

import {
  formatCurrencyTHB,
  formatThaiDateTime,
  getApprovalTierByAmount,
  getEffectiveRepairStatus,
  getEvidenceDeadlineInfo,
  getRepairProgressInfo,
  REPAIR_SEVERITY_META,
  REPAIR_STATUS_META,
  REPAIR_WORKFLOW_STEPS,
  stripHtmlTags,
} from "@/app/components/staff/maintenance/maintenanceLabels";
import { Button } from "@/app/components/ui/Button";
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

interface ExpandedImageModalState {
  readonly url: string;
  readonly alt: string;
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

const PDF_URL_REGEX = /\.pdf(?:$|[?#])/i;
const CURRENCY_MAX_TWO_DECIMALS_REGEX = /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/;

function getChevronClipPath(index: number, total: number): string {
  if (index === 0) {
    return "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)";
  }
  if (index === total - 1) {
    return "polygon(0 0, 100% 0, 100% 100%, 0 100%, 14px 50%)";
  }
  return "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)";
}

function normalizeCurrencyInput(raw: string): string {
  // รองรับการวางตัวเลขที่มีคอมมาหรือช่องว่าง (เช่น "1,500.50") โดยคงเฉพาะตัวเลขและจุดทศนิยม
  return raw.replace(/[,\s]/g, "");
}

function validateCurrencyText(
  raw: string,
  options: { readonly allowZero: boolean },
): string | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || (options.allowZero ? num < 0 : num <= 0)) {
    return options.allowZero
      ? "กรุณากรอกค่าใช้จ่ายจริงเป็นตัวเลขตั้งแต่ 0 ขึ้นไป"
      : "กรุณาระบุวงเงินประมาณการมากกว่า 0 บาท";
  }
  if (num > 10_000_000) {
    return "วงเงินต้องไม่เกิน 10,000,000 บาท";
  }
  if (!CURRENCY_MAX_TWO_DECIMALS_REGEX.test(trimmed)) {
    return "กรุณาระบุทศนิยมไม่เกิน 2 ตำแหน่ง";
  }
  return null;
}

const EMPTY_SUBSCRIBE = () => () => {};

function getDefaultActualCostText(item: StaffRepairItemDTO): string {
  if (item.actualCost > 0) return String(item.actualCost);
  if (item.estimatedAmount !== null) return String(item.estimatedAmount);
  return "";
}

export function StaffMaintenanceDetailView({
  initialRepair,
  backQuery = "",
}: StaffMaintenanceDetailViewProps) {
  // หน้ารายละเอียดงานซ่อมแบบ Full-Bleed Hairline Split Workbench (เข้าคู่กับหน้ารายการแจ้งซ่อม)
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
  const [actualCostText, setActualCostText] = useState<string>(() =>
    getDefaultActualCostText(initialRepair),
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
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitPhase, setSubmitPhase] = useState<
    "idle" | "uploading" | "saving"
  >("idle");
  const isSubmittingRef = useRef(false);
  const uploadedCompletionRef = useRef<{
    readonly file: File;
    readonly url: string;
  } | null>(null);
  const estimatedInputRef = useRef<HTMLInputElement>(null);
  const actualCostInputRef = useRef<HTMLInputElement>(null);
  const [isRefreshingDetail, setIsRefreshingDetail] = useState(false);
  const [clientNowMs] = useState<number>(() => Date.now());
  const isClientHydrated = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false,
  );
  const [expandedImage, setExpandedImage] =
    useState<ExpandedImageModalState | null>(null);
  const [brokenImageUrls, setBrokenImageUrls] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const closeModalButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const effectiveStatus = getEffectiveRepairStatus(repair);
  const statusMeta = REPAIR_STATUS_META[effectiveStatus];
  const severityMeta = REPAIR_SEVERITY_META[repair.severityLevel];
  const progress = getRepairProgressInfo(repair);
  const activeWorkflowStep =
    REPAIR_WORKFLOW_STEPS.find((step) => step.step === progress.currentStep) ??
    REPAIR_WORKFLOW_STEPS[0];
  const plainDescription = stripHtmlTags(repair.description);
  const backHref = backQuery
    ? `/staff/maintenance?${backQuery}`
    : "/staff/maintenance";

  const canAssessAndRequest = effectiveStatus === "REPORTED";
  const isAwaitingApproval = effectiveStatus === "PENDING_APPROVAL";
  const canCompleteRepair = effectiveStatus === "IN_PROGRESS";

  const trimmedEstimated = estimatedAmountText.trim();
  const isEstimatedSyntaxValid =
    trimmedEstimated !== "" &&
    CURRENCY_MAX_TWO_DECIMALS_REGEX.test(trimmedEstimated);
  const parsedEstimated = isEstimatedSyntaxValid
    ? Number(trimmedEstimated)
    : null;
  const isValidEstimatedPreview =
    parsedEstimated !== null &&
    Number.isFinite(parsedEstimated) &&
    parsedEstimated > 0 &&
    parsedEstimated <= 10_000_000;
  const previewAmount = isValidEstimatedPreview
    ? parsedEstimated
    : trimmedEstimated === ""
      ? (repair.estimatedAmount ?? null)
      : null;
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

  const isCompletionDirty =
    canCompleteRepair &&
    (completionFile !== null ||
      completionNote.trim() !== (repair.completionNote ?? "") ||
      actualCostText.trim() !== getDefaultActualCostText(repair));

  const isPostCompletionDirty =
    effectiveStatus === "COMPLETED" &&
    !repair.completionDocsUrl &&
    completionFile !== null;

  const hasUnsavedChanges =
    isAssessmentDirty || isCompletionDirty || isPostCompletionDirty;

  // คืนหน่วยความจำ Object URL เมื่อเปลี่ยนภาพหรือ unmount
  useEffect(() => {
    return () => {
      if (completionPreviewUrl) {
        URL.revokeObjectURL(completionPreviewUrl);
      }
    };
  }, [completionPreviewUrl]);

  // เตือนก่อนปิดแท็บหรือรีเฟรชขณะมีข้อมูลค้างบันทึก (ทั้งขั้นประเมินและขั้นปิดงาน)
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  // จัดการ Escape, focus-on-open, body scroll lock และคืน focus เมื่อปิด Lightbox
  useEffect(() => {
    if (!expandedImage) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeModalButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setExpandedImage(null);
      } else if (event.key === "Tab") {
        event.preventDefault();
        closeModalButtonRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [expandedImage]);

  const trimmedActualCost = actualCostText.trim();
  const isActualCostSyntaxValid =
    trimmedActualCost !== "" &&
    CURRENCY_MAX_TWO_DECIMALS_REGEX.test(trimmedActualCost);
  const parsedActualCost = isActualCostSyntaxValid
    ? Number(trimmedActualCost)
    : null;
  const isValidActualCostPreview =
    parsedActualCost !== null &&
    Number.isFinite(parsedActualCost) &&
    parsedActualCost >= 0 &&
    parsedActualCost <= 10_000_000;
  const overBudgetDelta =
    isValidActualCostPreview &&
    repair.estimatedAmount !== null &&
    parsedActualCost > repair.estimatedAmount
      ? Number((parsedActualCost - repair.estimatedAmount).toFixed(2))
      : 0;

  const completedBudgetDelta =
    repair.status === "COMPLETED" && repair.estimatedAmount !== null
      ? Number((repair.actualCost - repair.estimatedAmount).toFixed(2))
      : null;

  const evidenceDeadline = getEvidenceDeadlineInfo(
    repair.completedAt,
    isClientHydrated ? clientNowMs : undefined,
  );

  const handleMarkImageBroken = (url: string) => {
    setBrokenImageUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  };

  const handleBackNavigation = async (
    event: React.MouseEvent<HTMLAnchorElement>,
  ) => {
    // อนุญาตให้ Ctrl/Cmd/Shift/Middle-click เปิดแท็บใหม่ได้โดยไม่ถูกดัก
    if (
      !hasUnsavedChanges ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    event.preventDefault();
    const confirmed = await notify.confirm({
      title: isPostCompletionDirty
        ? "ยังไม่ได้บันทึกไฟล์หลักฐานเพิ่มเติม"
        : isCompletionDirty
          ? "ยังไม่ได้บันทึกการปิดงานซ่อม"
          : "ยังไม่ได้บันทึกผลการประเมิน",
      description: isPostCompletionDirty
        ? "ไฟล์หลักฐานที่เลือกไว้ยังไม่ได้อัปโหลด ต้องการออกจากหน้านี้หรือไม่?"
        : isCompletionDirty
          ? "ไฟล์หลักฐาน ค่าใช้จ่ายจริง หรือหมายเหตุที่กรอกไว้จะหายไป ต้องการออกจากหน้านี้หรือไม่?"
          : "ข้อมูลระดับความเสียหายหรือวงเงินประมาณการที่แก้ไขไว้จะหายไป ต้องการออกจากหน้านี้หรือไม่?",
      confirmText: "ออกจากหน้านี้",
      cancelText: "อยู่แก้ไขต่อ",
      tone: "warning",
    });
    if (confirmed) {
      router.push(backHref);
    }
  };

  const handleRefreshDetail = async () => {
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
      setBrokenImageUrls(new Set());
      setSubmitError(null);
      // ซิงก์ค่าเริ่มต้นในฟอร์มเมื่อสถานะเปลี่ยนและผู้ใช้ยังไม่ได้พิมพ์ค้างไว้
      if (!isAssessmentDirty) {
        setSeverityLevel(body.data.severityLevel);
        setEstimatedAmountText(
          body.data.estimatedAmount !== null
            ? String(body.data.estimatedAmount)
            : "",
        );
      }
      if (!isCompletionDirty) {
        setActualCostText(getDefaultActualCostText(body.data));
        setCompletionNote(body.data.completionNote ?? "");
      }
      notify.success(
        isAssessmentDirty || isCompletionDirty
          ? "อัปเดตสถานะงานซ่อมล่าสุดแล้ว (คงข้อมูลที่คุณกำลังกรอกไว้)"
          : "อัปเดตสถานะงานซ่อมล่าสุดแล้ว",
      );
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
    setSubmitError(null);
  };

  const handleCompletionFileSelect = (file: File | null) => {
    setCompletionFileError(null);
    setSubmitError(null);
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

    setCompletionFile(file);
    setCompletionPreviewUrl(
      file.type === "application/pdf" ? null : URL.createObjectURL(file),
    );
  };

  const handleClearCompletionFile = () => {
    uploadedCompletionRef.current = null;
    setCompletionFile(null);
    setCompletionPreviewUrl(null);
    setCompletionFileError(null);
    setSubmitError(null);
    if (completionFileInputRef.current) {
      completionFileInputRef.current.value = "";
    }
  };

  const handleResetCompletion = () => {
    handleClearCompletionFile();
    setActualCostText(getDefaultActualCostText(repair));
    setCompletionNote(repair.completionNote ?? "");
    setActualCostError(null);
    setSubmitError(null);
  };

  const handleSubmitAssessment = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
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
      estimatedInputRef.current?.focus();
      return;
    }

    if (!CURRENCY_MAX_TWO_DECIMALS_REGEX.test(trimmed)) {
      setEstimatedError("กรุณาระบุทศนิยมไม่เกิน 2 ตำแหน่ง");
      estimatedInputRef.current?.focus();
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
      setSubmitError(null);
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
        const message = body?.message ?? "ไม่สามารถส่งคำขอใช้งบประมาณได้";
        setSubmitError(message);
        notify.error(message);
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
      const message = "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง";
      setSubmitError(message);
      notify.error(message);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      setSubmitPhase("idle");
    }
  };

  const handleCompleteRepair = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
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
      actualCostInputRef.current?.focus();
      return;
    }

    if (!CURRENCY_MAX_TWO_DECIMALS_REGEX.test(trimmed)) {
      setActualCostError("กรุณาระบุทศนิยมไม่เกิน 2 ตำแหน่ง");
      actualCostInputRef.current?.focus();
      return;
    }

    isSubmittingRef.current = true;
    try {
      const isOverApprovedBudget =
        repair.estimatedAmount !== null && cost > repair.estimatedAmount;
      const overDelta = isOverApprovedBudget
        ? Number((cost - (repair.estimatedAmount ?? 0)).toFixed(2))
        : 0;

      const missingEvidenceNote = !completionFile
        ? " (ยังไม่ได้แนบไฟล์หลักฐาน — สามารถกลับมาแนบเพิ่มเติมภายใน 7 วันได้)"
        : " พร้อมแนบไฟล์หลักฐานเรียบร้อย";

      const confirmed = await notify.confirm({
        title: isOverApprovedBudget
          ? "ยืนยันปิดงานซ่อม (ใช้จ่ายเกินวงเงินอนุมัติ)"
          : "ยืนยันบันทึกซ่อมเสร็จสิ้น",
        description: isOverApprovedBudget
          ? `ค่าใช้จ่ายจริง ${formatCurrencyTHB(cost)} เกินวงเงินที่ได้รับอนุมัติ +${formatCurrencyTHB(overDelta)}${missingEvidenceNote}`
          : `ค่าใช้จ่ายจริง ${formatCurrencyTHB(cost)}${missingEvidenceNote}`,
        confirmText: "ยืนยันปิดงานซ่อม",
        cancelText: "ยกเลิก",
        tone: isOverApprovedBudget ? "warning" : "primary",
      });
      if (!confirmed) return;

      setActualCostError(null);
      setSubmitError(null);
      setIsSubmitting(true);

      let uploadedDocsUrl: string | null = null;
      if (completionFile) {
        if (uploadedCompletionRef.current?.file === completionFile) {
          uploadedDocsUrl = uploadedCompletionRef.current.url;
        } else {
          setSubmitPhase("uploading");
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
            const message =
              uploadBody?.message ?? "ไม่สามารถอัปโหลดไฟล์หลักฐานได้";
            setSubmitError(message);
            notify.error(message);
            return;
          }
          uploadedDocsUrl = uploadBody.data.fileUrl;
          uploadedCompletionRef.current = {
            file: completionFile,
            url: uploadedDocsUrl,
          };
        }
      }

      setSubmitPhase("saving");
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
        const message = body?.message ?? "ไม่สามารถบันทึกปิดงานซ่อมได้";
        setSubmitError(message);
        notify.error(message);
        return;
      }

      setRepair(body.data);
      handleClearCompletionFile();
      notify.success("บันทึกซ่อมเสร็จสิ้นเรียบร้อยแล้ว");
      router.refresh();
    } catch {
      const message = "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง";
      setSubmitError(message);
      notify.error(message);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      setSubmitPhase("idle");
    }
  };

  const handleAttachPostCompletionDocs = async () => {
    // อัปโหลดและแนบหลักฐานหลังปิดงานเพิ่มเติมภายใน 7 วัน (กรณีปิดงานแล้วยังไม่ได้แนบไฟล์)
    if (isSubmittingRef.current || !completionFile) return;

    isSubmittingRef.current = true;
    try {
      const fileSizeKb = Math.max(1, Math.round(completionFile.size / 1024));
      const confirmed = await notify.confirm({
        title: "ยืนยันแนบหลักฐานหลังซ่อมเพิ่มเติม",
        description: `ไฟล์ "${completionFile.name}" (${fileSizeKb} KB) จะถูกบันทึกเป็นหลักฐานประกอบการเบิกจ่ายให้เหรัญญิกตรวจสอบ (ไม่สามารถแก้ไขไฟล์หลังบันทึกได้)`,
        confirmText: "ยืนยันบันทึกหลักฐาน",
        cancelText: "กลับไปตรวจสอบ",
        tone: "primary",
      });
      if (!confirmed) return;

      setSubmitError(null);
      setIsSubmitting(true);
      let uploadedDocsUrl: string;
      if (uploadedCompletionRef.current?.file === completionFile) {
        uploadedDocsUrl = uploadedCompletionRef.current.url;
      } else {
        setSubmitPhase("uploading");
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
          const message =
            uploadBody?.message ?? "ไม่สามารถอัปโหลดไฟล์หลักฐานได้";
          setSubmitError(message);
          notify.error(message);
          return;
        }
        uploadedDocsUrl = uploadBody.data.fileUrl;
        uploadedCompletionRef.current = {
          file: completionFile,
          url: uploadedDocsUrl,
        };
      }

      setSubmitPhase("saving");
      const response = await fetch(
        `/api/staff/maintenance/${repair.repairId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "attach_completion_docs",
            completionDocsUrl: uploadedDocsUrl,
          }),
        },
      );

      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly data?: StaffRepairItemDTO;
        readonly message?: string;
      } | null;

      if (!response.ok || !body?.ok || !body.data) {
        const message = body?.message ?? "ไม่สามารถบันทึกไฟล์หลักฐานได้";
        setSubmitError(message);
        notify.error(message);
        return;
      }

      setRepair(body.data);
      handleClearCompletionFile();
      notify.success("แนบหลักฐานหลังซ่อมเรียบร้อยแล้ว");
      router.refresh();
    } catch {
      const message = "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง";
      setSubmitError(message);
      notify.error(message);
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      setSubmitPhase("idle");
    }
  };

  const isIncidentImageBroken =
    repair.imageUrl !== null && brokenImageUrls.has(repair.imageUrl);
  const isCompletionImageBroken =
    repair.completionDocsUrl !== null &&
    brokenImageUrls.has(repair.completionDocsUrl);

  return (
    <div className="flex min-h-dvh flex-col bg-white xl:flex-row">
      {/* Left Main Ledger & Incident Pane (Pure White, Hairline Dividers) */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 sm:px-8">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={backHref}
                onClick={(event) => void handleBackNavigation(event)}
                className="inline-flex min-h-11 items-center gap-1.5 font-secondary text-xs font-semibold text-slate-600 transition-colors hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue xl:min-h-8"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>รายการแจ้งซ่อม</span>
              </Link>
              <span className="text-slate-300" aria-hidden="true">
                /
              </span>
              <span className="font-primary text-xs font-bold text-slate-600 tabular-nums">
                #{repair.repairId}
              </span>
              {repair.budgetRequestId ? (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-primary text-xs font-bold text-brand-blue tabular-nums">
                    คำของบ #{repair.budgetRequestId}
                  </span>
                </>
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
                "inline-flex items-center rounded-[6px] border px-2.5 py-1 font-secondary text-xs font-semibold",
                severityMeta.badgeClass,
              )}
            >
              ความเสียหาย: {severityMeta.label}
            </span>
            <span
              className={cn(
                "inline-flex items-center rounded-[6px] border px-2.5 py-1 font-secondary text-xs font-semibold",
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
              className="h-11 gap-1.5 rounded-[6px] border-slate-200 bg-white px-3 font-primary text-xs font-semibold text-slate-700 hover:bg-slate-50 xl:h-9"
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  isRefreshingDetail &&
                    "animate-spin motion-reduce:animate-none",
                )}
                aria-hidden="true"
              />
              <span>{isRefreshingDetail ? "กำลังโหลด..." : "รีเฟรช"}</span>
            </Button>
          </div>
        </header>

        {/* Flat Hairline 4-Column Telemetry Strip (2x2 at sm-xl prevents 1280px squeeze beside sidebar+aside; 4-col at 2xl) */}
        <dl className="grid grid-cols-1 gap-px border-b border-slate-200/80 bg-slate-200/80 sm:grid-cols-2 2xl:grid-cols-4">
          <div className="bg-slate-50 px-5 py-3.5 sm:px-6">
            <dt className="font-secondary text-xs text-slate-600">
              สนาม / ประเภทกีฬา
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-slate-950">
              {repair.facilityName}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-600">
              {repair.sportType} · รหัสสนาม #{repair.facilityId}
            </dd>
          </div>

          <div className="bg-slate-50 px-5 py-3.5 sm:px-6">
            <dt className="font-secondary text-xs text-slate-600">
              ผู้แจ้งเรื่อง / วันที่รับแจ้ง
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-slate-950">
              {repair.reporterName ?? "ไม่ระบุตัวตน"}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-600 tabular-nums">
              {formatThaiDateTime(repair.createdAt)}
            </dd>
          </div>

          <div className="bg-slate-50 px-5 py-3.5 sm:px-6">
            <dt className="font-secondary text-xs text-slate-600">
              วงเงินประมาณการ / คำของบ
            </dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2 font-primary text-sm font-bold text-slate-950 tabular-nums">
              <span>
                {repair.estimatedAmount !== null
                  ? formatCurrencyTHB(repair.estimatedAmount)
                  : "ยังไม่ระบุ"}
              </span>
              {budgetStatusMeta ? (
                <span
                  className={cn(
                    "inline-flex items-center rounded-[6px] border px-1.5 py-0.5 font-secondary text-xs font-semibold",
                    budgetStatusMeta.badgeClass,
                  )}
                >
                  {budgetStatusMeta.label}
                </span>
              ) : null}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-600 tabular-nums">
              {repair.budgetApprovedDate
                ? `อนุมัติเมื่อ ${formatThaiDateTime(repair.budgetApprovedDate)}`
                : repair.budgetRequestId
                  ? `เลขที่คำขอ #${repair.budgetRequestId}`
                  : "ยังไม่ยื่นคำขอใช้งบ"}
            </dd>
          </div>

          <div className="bg-slate-50 px-5 py-3.5 sm:px-6">
            <dt className="font-secondary text-xs text-slate-600">
              ค่าใช้จ่ายจริง / ปิดงาน
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-slate-950 tabular-nums">
              {repair.status === "COMPLETED" || repair.actualCost > 0
                ? formatCurrencyTHB(repair.actualCost)
                : "รอดำเนินการ"}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-600 tabular-nums">
              {repair.completedAt
                ? `ปิดงานเมื่อ ${formatThaiDateTime(repair.completedAt)}`
                : canCompleteRepair
                  ? "แนบหลักฐานภายใน 7 วันหลังซ่อม"
                  : "รอหลังอนุมัติงบประมาณ"}
            </dd>
          </div>
        </dl>

        {/* Full-Bleed Chevron Stepper Section */}
        <section
          aria-label="ความคืบหน้าขั้นตอนการแจ้งซ่อมและขออนุมัติงบประมาณ"
          className="space-y-3 border-b border-slate-200/80 px-5 py-5 sm:px-8"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-primary text-sm font-bold text-slate-950">
                ขั้นตอนการดำเนินงาน
              </h2>
              <p
                className={cn(
                  "mt-0.5 font-secondary text-xs font-medium",
                  progress.isRejected ? "text-destructive" : "text-slate-600",
                )}
              >
                {progress.label}
              </p>
            </div>
            <span className="font-primary text-sm font-bold text-navy-surface tabular-nums">
              ขั้น {progress.currentStep}/{REPAIR_WORKFLOW_STEPS.length} ·{" "}
              {progress.percent}%
            </span>
          </div>

          {/* Decoupled Accessible Progressbar Sibling */}
          <div
            role="progressbar"
            aria-label={`ความคืบหน้าการดำเนินงาน: ${progress.label}`}
            aria-valuenow={progress.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="sr-only"
          />

          {/* Wide Desktop Interlocking Chevron Stepper (2xl+ has ample width beside sidebar+aside) */}
          <div className="hidden 2xl:block">
            <ol
              aria-label="ขั้นตอนการซ่อมบำรุง 5 ขั้นตอน"
              className="flex w-full items-stretch overflow-hidden rounded-[8px] bg-white"
            >
              {REPAIR_WORKFLOW_STEPS.map((item, index) => {
                const isCompleted = progress.currentStep > item.step;
                const isCurrent = progress.currentStep === item.step;
                const total = REPAIR_WORKFLOW_STEPS.length;

                return (
                  <li
                    key={item.step}
                    aria-current={isCurrent ? "step" : undefined}
                    style={{
                      clipPath: getChevronClipPath(index, total),
                      zIndex: total - index,
                    }}
                    className={cn(
                      "relative flex min-h-[46px] flex-1 items-center justify-center px-3 py-2 text-center transition-colors duration-200",
                      index > 0 && "-ml-[11px]",
                      isCompleted
                        ? "bg-navy-surface text-white"
                        : isCurrent
                          ? progress.isRejected
                            ? "bg-destructive text-white"
                            : "bg-brand-blue text-white"
                          : "bg-slate-100 text-slate-700",
                    )}
                  >
                    <div
                      className={cn(
                        "flex items-center justify-center gap-1.5",
                        index > 0 && "pl-2",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full font-primary text-xs font-bold tabular-nums",
                          isCompleted
                            ? "bg-white/20 text-white"
                            : isCurrent
                              ? "bg-white text-slate-900"
                              : "bg-slate-200 text-slate-700",
                        )}
                      >
                        {isCompleted ? (
                          <Check className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          item.step
                        )}
                      </span>
                      <span className="font-primary text-xs font-bold leading-tight">
                        {item.shortLabel}
                      </span>
                      <span className="sr-only"> — {item.detailLabel}</span>
                    </div>
                  </li>
                );
              })}
            </ol>

            <div
              aria-hidden="true"
              className="mt-2 grid grid-cols-5 gap-3 px-1"
            >
              {REPAIR_WORKFLOW_STEPS.map((item) => {
                const isCurrent = progress.currentStep === item.step;
                return (
                  <p
                    key={item.step}
                    className={cn(
                      "font-secondary text-xs leading-snug",
                      isCurrent
                        ? "font-semibold text-slate-900"
                        : "text-slate-600",
                    )}
                  >
                    {item.detailLabel}
                  </p>
                );
              })}
            </div>
          </div>

          {/* Compact Non-Clipped Horizontal Stepper (md-xl: keeps photo above fold on 1280px laptops with active step caption) */}
          <div className="hidden space-y-2 md:block 2xl:hidden">
            <ol
              aria-label="ขั้นตอนการซ่อมบำรุง 5 ขั้นตอน"
              className="grid grid-cols-5 gap-1.5"
            >
              {REPAIR_WORKFLOW_STEPS.map((item) => {
                const isCompleted = progress.currentStep > item.step;
                const isCurrent = progress.currentStep === item.step;
                return (
                  <li
                    key={item.step}
                    aria-current={isCurrent ? "step" : undefined}
                    className={cn(
                      "flex flex-col gap-1.5 rounded-[6px] border px-2.5 py-2",
                      isCompleted
                        ? "border-navy-surface/20 bg-navy-surface/5"
                        : isCurrent
                          ? progress.isRejected
                            ? "border-destructive/40 bg-red-50/70"
                            : "border-brand-blue/40 bg-blue-50/60"
                          : "border-slate-200/80 bg-slate-50/50",
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "flex size-5 shrink-0 items-center justify-center rounded-full font-primary text-xs font-bold tabular-nums",
                          isCompleted
                            ? "bg-navy-surface text-white"
                            : isCurrent
                              ? progress.isRejected
                                ? "bg-destructive text-white"
                                : "bg-brand-blue text-white"
                              : "bg-slate-200 text-slate-700",
                        )}
                      >
                        {isCompleted ? (
                          <Check className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          item.step
                        )}
                      </span>
                      <span className="font-primary text-xs font-bold leading-tight text-slate-900">
                        {item.shortLabel}
                      </span>
                      <span className="sr-only"> — {item.detailLabel}</span>
                    </div>
                  </li>
                );
              })}
            </ol>
            <p className="font-secondary text-xs text-slate-600">
              <span className="font-semibold text-slate-800">
                ขั้นตอนปัจจุบัน ({activeWorkflowStep.shortLabel}):
              </span>{" "}
              {activeWorkflowStep.detailLabel}
            </p>
          </div>

          {/* Mobile Step List (< md) */}
          <ol
            aria-label="ขั้นตอนการซ่อมบำรุง 5 ขั้นตอน"
            className="divide-y divide-slate-100 rounded-[8px] border border-slate-200/80 md:hidden"
          >
            {REPAIR_WORKFLOW_STEPS.map((item) => {
              const isCompleted = progress.currentStep > item.step;
              const isCurrent = progress.currentStep === item.step;
              return (
                <li
                  key={item.step}
                  aria-current={isCurrent ? "step" : undefined}
                  className={cn(
                    "flex items-center gap-3 px-3.5 py-2.5",
                    isCurrent
                      ? progress.isRejected
                        ? "bg-red-50/70"
                        : "bg-blue-50/60"
                      : "bg-white",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full font-primary text-xs font-bold tabular-nums",
                      isCompleted
                        ? "bg-navy-surface text-white"
                        : isCurrent
                          ? progress.isRejected
                            ? "bg-destructive text-white"
                            : "bg-brand-blue text-white"
                          : "bg-slate-200 text-slate-700",
                    )}
                  >
                    {isCompleted ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      item.step
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="font-primary text-xs font-bold text-slate-900">
                      {item.shortLabel}
                    </p>
                    <p className="font-secondary text-xs text-slate-600">
                      {item.detailLabel}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Incident Evidence & Description Directly on White Canvas */}
        <section className="flex-1 space-y-6 px-5 py-6 sm:px-8">
          <div className="space-y-2.5">
            <h2 className="font-primary text-sm font-bold text-slate-950">
              ภาพหลักฐานหน้างาน
            </h2>
            {repair.imageUrl && !isIncidentImageBroken ? (
              <div className="relative flex justify-center overflow-hidden rounded-[8px] border border-slate-200/80 bg-slate-100/70 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={repair.imageUrl}
                  alt={repair.title}
                  onError={() => {
                    if (repair.imageUrl) {
                      handleMarkImageBroken(repair.imageUrl);
                    }
                  }}
                  className="max-h-[320px] w-auto max-w-full rounded-[6px] object-contain"
                />
                <button
                  type="button"
                  onClick={() =>
                    setExpandedImage({
                      url: repair.imageUrl as string,
                      alt: repair.title,
                    })
                  }
                  aria-label="ขยายดูรูปถ่ายความเสียหายแบบเต็มภาพ"
                  className="absolute right-3 bottom-3 inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-[6px] border border-slate-200 bg-white/95 px-3 font-primary text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue xl:h-9"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ดูภาพเต็ม</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-[6px] border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-slate-600">
                <ImageIcon
                  className="h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <span className="font-secondary text-xs">
                  {isIncidentImageBroken
                    ? "ไม่สามารถโหลดรูปถ่ายความเสียหายได้"
                    : "ผู้แจ้งไม่ได้แนบรูปถ่ายความเสียหายประกอบ"}
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-5">
            <h2 className="font-primary text-sm font-bold text-slate-950">
              รายละเอียดข้อขัดข้องที่ได้รับแจ้ง
            </h2>
            <p className="max-w-[70ch] whitespace-pre-line font-secondary text-sm leading-relaxed text-slate-800">
              {plainDescription || "ไม่มีรายละเอียดเพิ่มเติม"}
            </p>
          </div>
        </section>
      </div>

      {/* Right Docked Action Workbench */}
      <aside
        aria-label="แผงดำเนินการงานซ่อม"
        className="w-full shrink-0 border-t border-slate-200/80 bg-slate-50 px-5 py-6 sm:px-7 xl:sticky xl:top-0 xl:h-dvh xl:w-[440px] xl:overflow-y-auto xl:border-t-0 xl:border-l 2xl:w-[480px]"
      >
        {canAssessAndRequest ? (
          <form
            noValidate
            onSubmit={handleSubmitAssessment}
            className="space-y-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-4">
              <div>
                <h2 className="font-primary text-base font-bold text-slate-950">
                  ประเมินความเสียหายและขอใช้งบประมาณ
                </h2>
                <p className="mt-1 font-secondary text-xs text-slate-600">
                  ระบุระดับความเสียหายและวงเงินประมาณการเพื่อส่งขออนุมัติตามเกณฑ์วงเงิน
                </p>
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
                className="flex items-start gap-2.5 rounded-[8px] border border-red-200 bg-red-50 p-3 text-destructive"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <p className="font-secondary text-xs leading-relaxed">
                  คำขอใช้งบประมาณก่อนหน้าไม่ได้รับอนุมัติ กรุณาตรวจสอบรายละเอียดกับเหรัญญิก/ผู้ดูแลระบบ แล้วปรับปรุงผลประเมินหรือวงเงินเพื่อส่งเรื่องใหม่อีกครั้ง
                </p>
              </div>
            ) : null}

            {/* Severity Assessment */}
            <div className="space-y-2">
              <span
                id="severity-assess-label"
                className="font-secondary text-xs font-semibold text-slate-800"
              >
                ระดับความเสียหาย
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
                        "flex cursor-pointer flex-col items-start rounded-[6px] border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue",
                        isSelected
                          ? "border-navy-surface bg-navy-surface text-white"
                          : "border-slate-200 bg-white text-slate-800 hover:border-slate-300",
                      )}
                    >
                      <span className="flex w-full items-center justify-between gap-1 font-primary text-xs font-bold">
                        <span>{option.label}</span>
                        {isSelected ? (
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : null}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 font-secondary text-xs leading-snug",
                          isSelected ? "text-white/85" : "text-slate-600",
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
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="repair-estimated-amount">
                  ประมาณการวงเงินค่าซ่อม (บาท){" "}
                  <span className="text-destructive">*</span>
                </Label>
                {isValidEstimatedPreview ? (
                  <span className="font-primary text-xs font-bold text-navy-surface tabular-nums">
                    = {formatCurrencyTHB(parsedEstimated)}
                  </span>
                ) : null}
              </div>
              <Input
                ref={estimatedInputRef}
                id="repair-estimated-amount"
                name="estimatedAmount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-invalid={Boolean(estimatedError)}
                aria-describedby={
                  estimatedError ? "repair-estimated-amount-error" : undefined
                }
                value={estimatedAmountText}
                onChange={(event) => {
                  const next = normalizeCurrencyInput(event.target.value);
                  setEstimatedAmountText(next);
                  if (estimatedError) setEstimatedError(null);
                  if (submitError) setSubmitError(null);
                }}
                onBlur={() => {
                  const err = validateCurrencyText(estimatedAmountText, {
                    allowZero: false,
                  });
                  if (err) setEstimatedError(err);
                }}
                placeholder="เช่น 1500 หรือ 1,500"
                className="rounded-[6px] border-slate-300 bg-white tabular-nums"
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

            {/* Persistent Live Region for Regulation 11 Approval Tier */}
            <div aria-live="polite" aria-atomic="true">
              {approvalTier ? (
                <div className="space-y-2 rounded-[8px] border border-blue-200/80 bg-white p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-primary text-xs font-bold text-navy-surface">
                      <ShieldCheck
                        className="h-4 w-4 text-brand-blue"
                        aria-hidden="true"
                      />
                      เกณฑ์อนุมัติ ({approvalTier.tierLabel})
                    </span>
                    <span className="font-secondary text-xs font-semibold text-slate-700">
                      {approvalTier.rangeLabel}
                    </span>
                  </div>
                  <dl className="divide-y divide-slate-100 border-t border-slate-100 pt-1 font-secondary text-xs">
                    <div className="py-1.5">
                      <dt className="text-slate-600">ขั้นตรวจสอบก่อนอนุมัติ</dt>
                      <dd className="font-medium text-slate-900">
                        {approvalTier.preCheck}
                      </dd>
                    </div>
                    <div className="py-1.5">
                      <dt className="text-slate-600">ผู้มีอำนาจอนุมัติ</dt>
                      <dd className="font-semibold text-navy-surface">
                        {approvalTier.approver}
                      </dd>
                    </div>
                    <div className="py-1.5">
                      <dt className="text-slate-600">หลักฐานบังคับ</dt>
                      <dd className="text-slate-700">
                        {approvalTier.requiredEvidence}
                      </dd>
                    </div>
                  </dl>
                </div>
              ) : (
                <div className="space-y-1 rounded-[6px] border border-dashed border-slate-300 bg-white px-3 py-2.5 font-secondary text-xs text-slate-600">
                  <p className="font-semibold text-slate-800">
                    เกณฑ์อำนาจอนุมัติงบซ่อมบำรุง
                  </p>
                  <p className="tabular-nums">
                    ≤ 500 · 501–2,000 · 2,001–5,000 · &gt; 5,000 บาท (กรอกวงเงินเพื่อดูรายละเอียดผู้มีอำนาจอนุมัติ)
                  </p>
                </div>
              )}
            </div>

            {/* Expandable 4-Tier Reference (Always Accessible Without Clearing Input) */}
            <details className="rounded-[6px] border border-slate-200/80 bg-white px-3 py-2 font-secondary text-xs text-slate-700">
              <summary className="cursor-pointer font-primary font-semibold text-slate-800 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue">
                ดูเกณฑ์อำนาจอนุมัติครบ 4 ระดับ
              </summary>
              <p className="mt-1.5 font-secondary text-xs text-slate-500">
                อ้างอิงระเบียบข้อ 11 ว่าด้วยการเบิกจ่ายงบซ่อมบำรุงสนามกีฬา
              </p>
              <dl className="mt-2 divide-y divide-slate-100 border-t border-slate-100 pt-1 text-xs">
                <div className="flex justify-between gap-2 py-1.5">
                  <dt className="font-semibold text-slate-800 tabular-nums">
                    ≤ 500 บาท
                  </dt>
                  <dd className="text-right text-slate-600">
                    ประธานชมรม (เป้าตรวจ ≤ 24 ชม.)
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-1.5">
                  <dt className="font-semibold text-slate-800 tabular-nums">
                    501 – 2,000 บาท
                  </dt>
                  <dd className="text-right text-slate-600">ประธานชมรม</dd>
                </div>
                <div className="flex justify-between gap-2 py-1.5">
                  <dt className="font-semibold text-slate-800 tabular-nums">
                    2,001 – 5,000 บาท
                  </dt>
                  <dd className="text-right text-slate-600">
                    ประธาน + กรรมการร่วมกัน 2 คน
                  </dd>
                </div>
                <div className="flex justify-between gap-2 py-1.5">
                  <dt className="font-semibold text-slate-800 tabular-nums">
                    &gt; 5,000 บาท
                  </dt>
                  <dd className="text-right text-slate-600">
                    มติคณะกรรมการบริหาร
                  </dd>
                </div>
              </dl>
            </details>

            {submitError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[6px] border border-red-200 bg-red-50 px-3 py-2.5 text-destructive"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <p className="font-secondary text-xs leading-relaxed">
                  {submitError}
                </p>
              </div>
            ) : null}

            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              {isAssessmentDirty ? (
                <Button
                  type="button"
                  variant="outline"
                  size="auto"
                  disabled={isSubmitting}
                  onClick={handleResetAssessment}
                  className="h-11 gap-1.5 rounded-[6px] border-slate-300 bg-white px-3.5 font-primary text-xs font-semibold text-slate-700 hover:bg-slate-50 xl:h-10"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>คืนค่าเดิม</span>
                </Button>
              ) : null}

              <Button
                type="submit"
                variant="primary"
                size="full"
                disabled={isSubmitting}
                className="h-11 flex-1 gap-2 rounded-[6px] bg-brand-yellow font-primary text-xs font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 disabled:opacity-50 xl:h-10"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isSubmitting
                    ? "กำลังส่งเรื่อง..."
                    : "บันทึกผลประเมินและส่งขออนุมัติงบ"}
                </span>
              </Button>
            </div>
          </form>
        ) : isAwaitingApproval ? (
          <div className="space-y-5">
            <div className="border-b border-slate-200/80 pb-4">
              <div className="flex items-center gap-2 text-indigo-700">
                <Clock className="h-4 w-4" aria-hidden="true" />
                <h2 className="font-primary text-base font-bold text-slate-950">
                  รอพิจารณาอนุมัติงบประมาณ
                </h2>
              </div>
              <p className="mt-1 font-secondary text-xs leading-relaxed text-slate-600">
                ส่งคำขอใช้งบประมาณเลขที่ #{repair.budgetRequestId ?? "-"} แล้ว อยู่ระหว่างรอเหรัญญิกตรวจงบและผู้มีอำนาจอนุมัติ
              </p>
            </div>

            {repair.estimatedAmount !== null && approvalTier ? (
              <dl className="divide-y divide-slate-200/70 rounded-[8px] border border-slate-200/80 bg-white px-4 font-secondary text-xs">
                <div className="flex items-center justify-between py-3">
                  <dt className="text-slate-600">วงเงินที่ขออนุมัติ</dt>
                  <dd className="font-primary text-sm font-bold text-slate-950 tabular-nums">
                    {formatCurrencyTHB(repair.estimatedAmount)}
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="text-slate-600">ขั้นตรวจสอบก่อนอนุมัติ</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {approvalTier.preCheck}
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="text-slate-600">ผู้มีอำนาจอนุมัติ</dt>
                  <dd className="mt-0.5 font-semibold text-navy-surface">
                    {approvalTier.approver}
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="text-slate-600">หลักฐานที่ต้องแนบหลังอนุมัติ</dt>
                  <dd className="mt-0.5 text-slate-700">
                    {approvalTier.requiredEvidence}
                  </dd>
                </div>
              </dl>
            ) : null}

            <Button
              type="button"
              variant="outline"
              size="full"
              disabled={isRefreshingDetail}
              onClick={() => void handleRefreshDetail()}
              className="h-11 gap-2 rounded-[6px] border-slate-300 bg-white font-primary text-xs font-semibold text-slate-800 hover:bg-slate-50 xl:h-10"
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  isRefreshingDetail &&
                    "animate-spin motion-reduce:animate-none",
                )}
                aria-hidden="true"
              />
              <span>
                {isRefreshingDetail
                  ? "กำลังตรวจสอบสถานะ..."
                  : "ตรวจสอบสถานะการอนุมัติล่าสุด"}
              </span>
            </Button>
          </div>
        ) : canCompleteRepair ? (
          <form
            noValidate
            onSubmit={handleCompleteRepair}
            className="space-y-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-4">
              <div>
                <h2 className="font-primary text-base font-bold text-slate-950">
                  บันทึกผลการซ่อมแซมและปิดงาน
                </h2>
                <p className="mt-1 font-secondary text-xs text-slate-600">
                  คำขอใช้งบประมาณ #{repair.budgetRequestId ?? "-"} ได้รับอนุมัติแล้ว แนบภาพ/สลิป ระบุยอดใช้จ่ายจริง และบันทึกปิดงาน
                </p>
              </div>
              {isCompletionDirty ? (
                <span className="shrink-0 rounded-[6px] border border-amber-200 bg-amber-50 px-2 py-0.5 font-secondary text-xs font-semibold text-amber-900">
                  ยังไม่บันทึก
                </span>
              ) : null}
            </div>

            {repair.estimatedAmount !== null ? (
              <dl className="divide-y divide-slate-200/70 rounded-[8px] border border-blue-200/80 bg-white px-4 font-secondary text-xs">
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-600">วงเงินที่ได้รับอนุมัติ</dt>
                  <dd className="font-primary text-sm font-bold text-brand-blue tabular-nums">
                    {formatCurrencyTHB(repair.estimatedAmount)}
                  </dd>
                </div>
                {repair.budgetApprovedDate ? (
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-600">วันที่อนุมัติ</dt>
                    <dd className="text-slate-900 tabular-nums">
                      {formatThaiDateTime(repair.budgetApprovedDate)}
                    </dd>
                  </div>
                ) : null}
              </dl>
            ) : null}

            {/* Post-Completion Evidence Upload (Native Button Trigger) */}
            <div className="space-y-2">
              <p className="font-secondary text-xs font-semibold text-slate-800">
                แนบหลักฐานหลังซ่อม / สลิป / ใบเสร็จ
              </p>
              <input
                ref={completionFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,application/pdf"
                tabIndex={-1}
                aria-hidden="true"
                className="hidden"
                onChange={(event) =>
                  handleCompletionFileSelect(event.target.files?.[0] ?? null)
                }
              />

              {!completionFile ? (
                <button
                  type="button"
                  onClick={() => completionFileInputRef.current?.click()}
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
                  aria-describedby={
                    completionFileError ? "completion-file-error" : undefined
                  }
                  className={cn(
                    "flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[8px] border border-dashed px-4 py-6 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue",
                    isDraggingCompletionFile
                      ? "border-brand-blue bg-blue-50"
                      : "border-brand-blue/50 bg-white hover:border-brand-blue hover:bg-blue-50/40",
                  )}
                >
                  <Upload
                    className="pointer-events-none h-5 w-5 text-brand-blue"
                    aria-hidden="true"
                  />
                  <span className="pointer-events-none font-primary text-xs font-bold text-brand-blue">
                    อัปโหลดภาพถ่ายหลังซ่อม / สลิป / ใบเสร็จ
                  </span>
                  <span className="pointer-events-none font-secondary text-xs text-slate-600">
                    PNG, JPG, WebP หรือ PDF (ไม่เกิน 10MB)
                  </span>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-[8px] border border-slate-200 bg-white p-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    {completionPreviewUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedImage({
                            url: completionPreviewUrl,
                            alt: "ตัวอย่างหลักฐานหลังซ่อม",
                          })
                        }
                        aria-label="ขยายดูตัวอย่างภาพหลักฐานหลังซ่อม"
                        className="group relative shrink-0 cursor-pointer overflow-hidden rounded-[6px] border border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={completionPreviewUrl}
                          alt="ตัวอย่างหลักฐานหลังซ่อม"
                          className="h-12 w-12 object-cover transition-opacity group-hover:opacity-85"
                        />
                      </button>
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[6px] border border-red-200 bg-red-50 text-destructive">
                        <FileText className="h-5 w-5" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-secondary text-xs font-semibold text-slate-900">
                        {completionFile.name}
                      </p>
                      <p className="font-secondary text-xs text-slate-600 tabular-nums">
                        {(completionFile.size / 1024).toFixed(0)} KB
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearCompletionFile}
                    aria-label="ลบไฟล์หลักฐานที่เลือก"
                    className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue xl:size-9"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

              {completionFileError ? (
                <p
                  id="completion-file-error"
                  role="alert"
                  className="font-secondary text-xs text-destructive"
                >
                  {completionFileError}
                </p>
              ) : null}
            </div>

            {/* Actual Cost */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="repair-actual-cost">
                  ค่าใช้จ่ายจริงที่เกิดขึ้น (บาท){" "}
                  <span className="text-destructive">*</span>
                </Label>
                {isValidActualCostPreview ? (
                  <span className="font-primary text-xs font-bold text-navy-surface tabular-nums">
                    = {formatCurrencyTHB(parsedActualCost)}
                  </span>
                ) : null}
              </div>
              <Input
                ref={actualCostInputRef}
                id="repair-actual-cost"
                name="actualCost"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                aria-invalid={Boolean(actualCostError)}
                aria-describedby={
                  actualCostError
                    ? "repair-actual-cost-error"
                    : repair.estimatedAmount !== null
                      ? "repair-actual-cost-hint"
                      : undefined
                }
                value={actualCostText}
                onChange={(event) => {
                  setActualCostText(normalizeCurrencyInput(event.target.value));
                  if (actualCostError) setActualCostError(null);
                  if (submitError) setSubmitError(null);
                }}
                onBlur={() => {
                  const err = validateCurrencyText(actualCostText, {
                    allowZero: true,
                  });
                  if (err) setActualCostError(err);
                }}
                placeholder="0.00"
                className="rounded-[6px] border-slate-300 bg-white tabular-nums"
              />
              {repair.estimatedAmount !== null && !actualCostError ? (
                <p
                  id="repair-actual-cost-hint"
                  className="font-secondary text-xs text-slate-600"
                >
                  ค่าเริ่มต้นดึงจากวงเงินอนุมัติ กรุณาแก้ไขให้ตรงกับใบเสร็จจริง
                </p>
              ) : null}
              {actualCostError ? (
                <p
                  id="repair-actual-cost-error"
                  role="alert"
                  className="font-secondary text-xs text-destructive"
                >
                  {actualCostError}
                </p>
              ) : null}
              <div role="status" aria-live="polite" aria-atomic="true">
                {overBudgetDelta > 0 ? (
                  <div className="flex items-start gap-2 rounded-[8px] border border-amber-300 bg-amber-50 p-3 text-amber-950">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <p className="font-secondary text-xs leading-relaxed">
                      ค่าใช้จ่ายจริงเกินวงเงินที่อนุมัติ{" "}
                      <strong className="tabular-nums">
                        +{formatCurrencyTHB(overBudgetDelta)}
                      </strong>{" "}
                      กรุณาตรวจสอบใบเสร็จและระบุเหตุผลในช่องหมายเหตุด้านล่าง (หรือแนบเอกสารชี้แจง)
                    </p>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Completion Note */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="repair-completion-note">
                  หมายเหตุ / ข้อมูลการปิดงานบำรุงรักษา
                </Label>
                <span className="font-secondary text-xs text-slate-500 tabular-nums">
                  {completionNote.length}/2000
                </span>
              </div>
              <textarea
                id="repair-completion-note"
                name="completionNote"
                rows={3}
                maxLength={2000}
                value={completionNote}
                onChange={(event) => {
                  setCompletionNote(event.target.value);
                  if (submitError) setSubmitError(null);
                }}
                placeholder="ระบุงานที่ดำเนินการ วัสดุที่ใช้ เลขที่ใบเสร็จ หรือผู้รับผิดชอบ"
                className="w-full resize-y rounded-[6px] border border-slate-300 bg-white px-3 py-2 font-secondary text-sm text-slate-900 placeholder:text-slate-500 focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 focus:outline-none"
              />
            </div>

            {submitError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[6px] border border-red-200 bg-red-50 px-3 py-2.5 text-destructive"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <p className="font-secondary text-xs leading-relaxed">
                  {submitError}
                </p>
              </div>
            ) : null}

            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              {isCompletionDirty ? (
                <Button
                  type="button"
                  variant="outline"
                  size="auto"
                  disabled={isSubmitting}
                  onClick={handleResetCompletion}
                  className="h-11 gap-1.5 rounded-[6px] border-slate-300 bg-white px-3.5 font-primary text-xs font-semibold text-slate-700 hover:bg-slate-50 xl:h-10"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>คืนค่าเดิม</span>
                </Button>
              ) : null}

              <Button
                type="submit"
                variant="primary"
                size="full"
                disabled={isSubmitting}
                className="h-11 flex-1 gap-2 rounded-[6px] bg-brand-yellow font-primary text-xs font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 disabled:opacity-50 xl:h-10"
              >
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {submitPhase === "uploading"
                    ? "กำลังอัปโหลดหลักฐาน..."
                    : isSubmitting
                      ? "กำลังบันทึกปิดงาน..."
                      : "บันทึกปิดงานซ่อม"}
                </span>
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 pb-4">
              <div>
                <div className="flex items-center gap-2 text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <h2 className="font-primary text-base font-bold text-slate-950">
                    ดำเนินการซ่อมเสร็จสิ้นแล้ว
                  </h2>
                </div>
                <p className="mt-1 font-secondary text-xs text-slate-600">
                  {repair.completionDocsUrl
                    ? "บันทึกปิดงานเรียบร้อยแล้ว พร้อมแนบหลักฐานประกอบครบถ้วน"
                    : "บันทึกปิดงานเรียบร้อยแล้ว (ยังไม่ได้แนบไฟล์หลักฐานประกอบ)"}
                </p>
              </div>
              {isPostCompletionDirty ? (
                <span className="shrink-0 rounded-[6px] border border-amber-200 bg-amber-50 px-2 py-0.5 font-secondary text-xs font-semibold text-amber-900">
                  ยังไม่บันทึก
                </span>
              ) : null}
            </div>

            <dl className="divide-y divide-slate-200/70 rounded-[8px] border border-slate-200/80 bg-white px-4 font-secondary text-xs">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">วงเงินที่ได้รับอนุมัติ</dt>
                <dd className="font-primary font-semibold text-slate-700 tabular-nums">
                  {repair.estimatedAmount !== null
                    ? formatCurrencyTHB(repair.estimatedAmount)
                    : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-600">ค่าใช้จ่ายจริง</dt>
                <dd className="font-primary text-sm font-bold text-slate-950 tabular-nums">
                  {formatCurrencyTHB(repair.actualCost)}
                </dd>
              </div>
              {completedBudgetDelta !== null ? (
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-600">ส่วนต่างงบประมาณ</dt>
                  <dd
                    className={cn(
                      "font-primary font-bold tabular-nums",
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
                  </dd>
                </div>
              ) : null}
              {repair.budgetApprovedDate ? (
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-600">วันที่อนุมัติงบ</dt>
                  <dd className="font-medium text-slate-900 tabular-nums">
                    {formatThaiDateTime(repair.budgetApprovedDate)}
                  </dd>
                </div>
              ) : null}
              {repair.completedAt ? (
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-600">วันที่ปิดงาน</dt>
                  <dd className="font-medium text-slate-900 tabular-nums">
                    {formatThaiDateTime(repair.completedAt)}
                  </dd>
                </div>
              ) : null}
            </dl>

            {repair.completionNote ? (
              <div className="space-y-1.5 border-t border-slate-200/80 pt-4">
                <p className="font-primary text-xs font-bold text-slate-700">
                  หมายเหตุการปิดงาน
                </p>
                <p className="whitespace-pre-line font-secondary text-xs leading-relaxed text-slate-700">
                  {repair.completionNote}
                </p>
              </div>
            ) : null}

            {repair.completionDocsUrl ? (
              <div className="space-y-2 border-t border-slate-200/80 pt-4">
                <p className="font-primary text-xs font-bold text-slate-700">
                  หลักฐานหลังการซ่อมแซม / สลิป / ใบเสร็จ
                </p>
                {PDF_URL_REGEX.test(repair.completionDocsUrl) ? (
                  <a
                    href={repair.completionDocsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-[6px] border border-slate-200 bg-white px-3 py-2 font-primary text-xs font-semibold text-brand-blue hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue xl:min-h-9"
                  >
                    <FileText className="h-4 w-4" aria-hidden="true" />
                    <span>เปิดดูไฟล์ PDF หลักฐาน</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : !isCompletionImageBroken ? (
                  <div className="relative flex justify-center overflow-hidden rounded-[8px] border border-slate-200/80 bg-slate-100/70 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={repair.completionDocsUrl}
                      alt="หลักฐานหลังซ่อม"
                      loading="lazy"
                      decoding="async"
                      onError={() => {
                        if (repair.completionDocsUrl) {
                          handleMarkImageBroken(repair.completionDocsUrl);
                        }
                      }}
                      className="max-h-[220px] w-auto max-w-full rounded-[6px] object-contain"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedImage({
                          url: repair.completionDocsUrl as string,
                          alt: "หลักฐานหลังซ่อม",
                        })
                      }
                      aria-label="ขยายดูภาพหลักฐานหลังซ่อม"
                      className="absolute right-2 bottom-2 inline-flex h-11 cursor-pointer items-center gap-1 rounded-[6px] border border-slate-200 bg-white/95 px-2.5 font-primary text-xs font-semibold text-slate-800 shadow-xs hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue xl:h-9"
                    >
                      <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>ดูภาพเต็ม</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-[6px] border border-slate-200/80 bg-white px-3 py-2 text-slate-600">
                    <ImageIcon
                      className="h-4 w-4 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                    <span className="font-secondary text-xs">
                      ไม่สามารถโหลดภาพหลักฐานหลังซ่อมได้
                    </span>
                  </div>
                )}
              </div>
            ) : (
              /* แนบหลักฐานเพิ่มเติมภายใน 7 วันกรณีปิดงานแล้วยังไม่ได้แนบไฟล์ */
              <div className="space-y-2.5 border-t border-slate-200/80 pt-4">
                <div className="space-y-0.5">
                  <p className="font-primary text-xs font-bold text-slate-800">
                    แนบหลักฐานหลังซ่อมเพิ่มเติม (ภายใน 7 วัน)
                  </p>
                  {evidenceDeadline ? (
                    <p
                      className={cn(
                        "font-secondary text-xs tabular-nums",
                        evidenceDeadline.isOverdue
                          ? "font-semibold text-destructive"
                          : "text-slate-600",
                      )}
                    >
                      {evidenceDeadline.isOverdue
                        ? `เลยกำหนดแนบหลักฐานแล้ว (ครบกำหนด ${evidenceDeadline.deadlineLabel})`
                        : `ครบกำหนดส่งหลักฐานภายใน ${evidenceDeadline.deadlineLabel}`}
                    </p>
                  ) : null}
                </div>
                <input
                  ref={completionFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf"
                  tabIndex={-1}
                  aria-hidden="true"
                  className="hidden"
                  onChange={(event) =>
                    handleCompletionFileSelect(event.target.files?.[0] ?? null)
                  }
                />
                {!completionFile ? (
                  <button
                    type="button"
                    onClick={() => completionFileInputRef.current?.click()}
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
                    aria-describedby={
                      completionFileError
                        ? "post-completion-file-error"
                        : undefined
                    }
                    className={cn(
                      "flex w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-[8px] border border-dashed px-4 py-4 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue",
                      isDraggingCompletionFile
                        ? "border-brand-blue bg-blue-50"
                        : "border-brand-blue/50 bg-white hover:border-brand-blue hover:bg-blue-50/40",
                    )}
                  >
                    <Upload
                      className="pointer-events-none h-4 w-4 text-brand-blue"
                      aria-hidden="true"
                    />
                    <span className="pointer-events-none font-primary text-xs font-bold text-brand-blue">
                      เลือกหรือลากวางภาพหลังซ่อม / สลิป / ใบเสร็จ
                    </span>
                    <span className="pointer-events-none font-secondary text-xs text-slate-600">
                      PNG, JPG, WebP หรือ PDF (ไม่เกิน 10MB)
                    </span>
                  </button>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3 rounded-[8px] border border-slate-200 bg-white p-2.5">
                      <div className="flex min-w-0 items-center gap-3">
                        {completionPreviewUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedImage({
                                url: completionPreviewUrl,
                                alt: "ตัวอย่างหลักฐานหลังซ่อม",
                              })
                            }
                            aria-label="ขยายดูตัวอย่างภาพหลักฐานหลังซ่อม"
                            className="shrink-0 cursor-pointer overflow-hidden rounded-[6px] border border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={completionPreviewUrl}
                              alt="ตัวอย่างหลักฐานหลังซ่อม"
                              className="h-12 w-12 object-cover"
                            />
                          </button>
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[6px] border border-red-200 bg-red-50 text-destructive">
                            <FileText className="h-5 w-5" aria-hidden="true" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-secondary text-xs font-semibold text-slate-900">
                            {completionFile.name}
                          </p>
                          <p className="font-secondary text-xs text-slate-600 tabular-nums">
                            {(completionFile.size / 1024).toFixed(0)} KB
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleClearCompletionFile}
                        aria-label="ลบไฟล์หลักฐานที่เลือก"
                        className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue xl:size-9"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      size="full"
                      disabled={isSubmitting}
                      onClick={() => void handleAttachPostCompletionDocs()}
                      className="h-11 gap-2 rounded-[6px] bg-brand-yellow font-primary text-xs font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 disabled:opacity-50 xl:h-10"
                    >
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {submitPhase === "uploading"
                          ? "กำลังอัปโหลดหลักฐาน..."
                          : isSubmitting
                            ? "กำลังบันทึก..."
                            : "บันทึกไฟล์หลักฐานเพิ่มเติม"}
                      </span>
                    </Button>
                  </div>
                )}
                {submitError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-[6px] border border-red-200 bg-red-50 px-3 py-2.5 text-destructive"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <p className="font-secondary text-xs leading-relaxed">
                      {submitError}
                    </p>
                  </div>
                ) : null}
                {completionFileError ? (
                  <p
                    id="post-completion-file-error"
                    role="alert"
                    className="font-secondary text-xs text-destructive"
                  >
                    {completionFileError}
                  </p>
                ) : null}
              </div>
            )}
          </div>
        )}
      </aside>

      {/* Accessible Full Image Viewer Modal (Escape + Focus Restore + Scroll Lock) */}
      {expandedImage ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={expandedImage.alt}
          onClick={() => setExpandedImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-[8px] bg-white p-2"
          >
            <button
              ref={closeModalButtonRef}
              type="button"
              onClick={() => setExpandedImage(null)}
              aria-label="ปิดหน้าต่างดูภาพเต็ม"
              className="absolute top-3 right-3 inline-flex size-11 cursor-pointer items-center justify-center rounded-[6px] bg-slate-900/85 text-white hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow xl:size-9"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={expandedImage.url}
              alt={expandedImage.alt}
              className="max-h-[84vh] w-auto rounded-[6px] object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
