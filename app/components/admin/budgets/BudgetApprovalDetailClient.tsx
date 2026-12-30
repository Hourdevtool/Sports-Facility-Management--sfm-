"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  FileText,
  Maximize2,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wrench,
  X,
  XCircle,
} from "lucide-react";

import {
  formatCurrencyTHB,
  formatThaiDateTime,
} from "@/app/components/staff/maintenance/maintenanceLabels";
import { Button } from "@/app/components/ui/Button";
import { Checkbox } from "@/app/components/ui/checkbox";
import { EvidenceDropzone } from "@/app/components/ui/EvidenceDropzone";
import {
  GuidedSearchInput,
  type GuidedSearchSuggestion,
} from "@/app/components/ui/GuidedSearchInput";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import {
  Progress,
  ProgressIndicator,
  ProgressTrack,
} from "@/app/components/ui/progress";
import { StatusBadge } from "@/app/components/ui/StatusBadge";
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
  COMMITTEE_POSITION_BADGE_STYLES,
  getApprovalTierByAmount,
  getReceiptDeadlineStatus,
  getTier1SlaStatus,
} from "@/lib/budget/approval-rules";
import { formatBaht } from "@/lib/budget/format";
import { notifySidebarBadgesChanged } from "@/lib/navigation/sidebar-events";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/auth";
import type {
  BudgetApprovalDetailDTO,
  BudgetApprovalItemDTO,
} from "@/types/budget-approval";

interface BudgetApprovalDetailClientProps {
  readonly initialData: BudgetApprovalDetailDTO;
  readonly initialNowMs: number;
}

const PDF_URL_REGEX = /\.pdf(?:$|[?#])/i;
const MAX_VISIBLE_CO_APPROVERS = 5;
const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  staff: "เจ้าหน้าที่ดูแลสนาม",
  coach: "โค้ชผู้ฝึกสอน",
  admin: "คณะกรรมการบริหาร",
  user: "ผู้ใช้งานทั่วไป",
};

const APPROVAL_WORKFLOW_STEPS: readonly WorkflowChevronStep[] = [
  {
    step: 1,
    shortLabel: "ยื่นคำขอ",
    detailLabel: "ผู้ขอเบิกบันทึกรายการและยอดรวม",
  },
  {
    step: 2,
    shortLabel: "เหรัญญิกตรวจงบ",
    detailLabel: "ตรวจเทียบงบใช้ได้สุทธิก่อนเสนอ",
  },
  {
    step: 3,
    shortLabel: "ผู้มีอำนาจพิจารณา",
    detailLabel: "อนุมัติตามเกณฑ์วงเงินข้อ 11",
  },
  {
    step: 4,
    shortLabel: "อนุมัติ / รอหลักฐาน",
    detailLabel: "แนบใบเสร็จภายใน 7 วันหลังอนุมัติ",
  },
  {
    step: 5,
    shortLabel: "เบิกจ่ายครบถ้วน",
    detailLabel: "บันทึกจ่ายจริงและหักงบคงเหลือแล้ว",
  },
];

function getStepperProgress(request: BudgetApprovalItemDTO): {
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
        ? "เหรัญญิกตีกลับคำขอให้ผู้ยื่นแก้ไข (ไม่ส่งถึงประธาน)"
        : "คำขอไม่ได้รับการอนุมัติและส่งกลับให้ผู้ยื่นแก้ไข",
      isRejected: true,
    };
  }
  if (request.status === "APPROVED") {
    const hasEvidence = Boolean(
      request.docsUrl || request.linkedRepairCompletionDocsUrl,
    );
    if (request.actualPaidAmount !== null && hasEvidence) {
      return {
        currentStep: 5,
        percent: 100,
        label: "บันทึกยอดจ่ายจริง หักงบประมาณ และแนบหลักฐานครบถ้วนแล้ว",
        isRejected: false,
      };
    }
    return {
      currentStep: 4,
      percent: request.actualPaidAmount !== null ? 90 : 80,
      label:
        request.actualPaidAmount !== null
          ? "บันทึกจ่ายจริงแล้ว · รอแนบภาพ/ใบเสร็จภายใน 7 วัน"
          : "อนุมัติแล้ว · รอบันทึกยอดจ่ายจริงและแนบใบเสร็จภายใน 7 วัน",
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
      label: "ผ่านการตรวจงบจากเหรัญญิกแล้ว · รอประธานชมรมพิจารณา",
      isRejected: false,
    };
  }
  return {
    currentStep: 2,
    percent: 35,
    label: "รอเหรัญญิกตรวจงบประมาณก่อนเสนอเรื่องถึงประธาน",
    isRejected: false,
  };
}

interface AuditEntry {
  readonly id: string;
  readonly label: string;
  readonly actor: string;
  readonly timestamp: string | null;
  readonly detail: string | null;
  readonly tone: "neutral" | "brand" | "success" | "danger" | "gold";
}

function buildAuditTrail(request: BudgetApprovalItemDTO): readonly AuditEntry[] {
  const entries: AuditEntry[] = [
    {
      id: "submitted",
      label: "ยื่นคำขอเบิกงบประมาณ",
      actor: `${request.requesterName} (${ROLE_LABELS[request.requesterRole]})`,
      timestamp: request.createdAt,
      detail: `ยอดประมาณการ ${formatCurrencyTHB(request.totalEstimatedAmount)}`,
      tone: "neutral",
    },
  ];

  // แสดงประวัติการตรวจ/ลงนาม/ตีกลับจริงทั้งหมดจากตาราง tb_budget_request_approvals (ครบทุกรอบ)
  for (const log of request.approvalLogs) {
    const roundPrefix =
      request.currentRound > 1 || log.roundNo > 1
        ? `[รอบที่ ${log.roundNo}] `
        : "";
    const actorName =
      log.actedByName ?? log.assignedUserName ?? "คณะกรรมการบริหาร";
    const actorPos = log.actedByPosition ?? log.assignedUserPosition;
    const actorDisplay = actorPos ? `${actorName} (${actorPos})` : actorName;

    if (log.stepType === "TREASURER_CHECK") {
      entries.push({
        id: `log-${log.approvalId}`,
        label:
          log.decision === "APPROVED"
            ? `${roundPrefix}เหรัญญิกตรวจงบผ่านและเสนอเรื่อง`
            : `${roundPrefix}เหรัญญิกตีกลับคำขอให้แก้ไข`,
        actor: actorDisplay,
        timestamp: log.actedAt ?? log.createdAt,
        detail: log.note
          ? `${log.decision === "APPROVED" ? "หมายเหตุ" : "เหตุผล"}: ${log.note}`
          : log.decision === "APPROVED"
            ? "ตรวจสอบงบประมาณใช้ได้สุทธิเรียบร้อยแล้ว"
            : null,
        tone: log.decision === "APPROVED" ? "brand" : "danger",
      });
    } else if (log.stepType === "PRESIDENT_APPROVE") {
      entries.push({
        id: `log-${log.approvalId}`,
        label:
          log.decision === "APPROVED"
            ? `${roundPrefix}ประธานชมรมลงนามอนุมัติ`
            : `${roundPrefix}ประธานชมรมไม่อนุมัติ`,
        actor: actorDisplay,
        timestamp: log.actedAt ?? log.createdAt,
        detail: log.note
          ? log.decision === "APPROVED"
            ? log.note
            : `เหตุผล: ${log.note}`
          : null,
        tone: log.decision === "APPROVED" ? "success" : "danger",
      });
    } else {
      entries.push({
        id: `log-${log.approvalId}`,
        label:
          log.decision === "APPROVED"
            ? `${roundPrefix}ผู้ร่วมอนุมัติลงนามยืนยัน`
            : log.decision === "REJECTED"
              ? `${roundPrefix}ผู้ร่วมอนุมัติไม่อนุมัติ`
              : `${roundPrefix}รอผู้ร่วมอนุมัติลงนาม`,
        actor: actorDisplay,
        timestamp: log.actedAt,
        detail:
          log.decision === "REJECTED" && log.note
            ? `เหตุผล: ${log.note}`
            : log.decision === "PENDING"
              ? "มอบหมายให้ร่วมลงนามอนุมัติในรอบนี้"
              : null,
        tone:
          log.decision === "APPROVED"
            ? "success"
            : log.decision === "REJECTED"
              ? "danger"
              : "gold",
      });
    }
  }

  if (request.actualPaidAmount !== null) {
    entries.push({
      id: "disbursed",
      label: "บันทึกยอดจ่ายจริงและหักงบคงเหลือ",
      actor: request.requesterName,
      timestamp: null,
      detail: `ยอดจ่ายจริง ${formatCurrencyTHB(request.actualPaidAmount)}${
        request.docsUrl || request.linkedRepairCompletionDocsUrl
          ? " · แนบไฟล์หลักฐานใบเสร็จแล้ว"
          : " · ยังรอแนบไฟล์หลักฐานใบเสร็จ"
      }`,
      tone: "success",
    });
  }

  return entries;
}

export function BudgetApprovalDetailClient({
  initialData,
  initialNowMs,
}: BudgetApprovalDetailClientProps) {
  const router = useRouter();
  const [data, setData] = useState<BudgetApprovalDetailDTO>(initialData);
  const [nowMs, setNowMs] = useState<number>(initialNowMs);

  const [treasurerNote, setTreasurerNote] = useState("");
  const [selectedCoApproverIds, setSelectedCoApproverIds] = useState<
    readonly string[]
  >([]);
  const [coApproverSearch, setCoApproverSearch] = useState("");
  const [resolutionRef, setResolutionRef] = useState("");
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [approvalFile, setApprovalFile] = useState<File | null>(null);
  const [approvalPreviewUrl, setApprovalPreviewUrl] = useState<string | null>(
    null,
  );
  const [approvalFileError, setApprovalFileError] = useState<string | null>(
    null,
  );
  const uploadedDocRef = useRef<{ readonly file: File; readonly url: string } | null>(
    null,
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitPhase, setSubmitPhase] = useState<
    "idle" | "uploading" | "saving"
  >("idle");
  const isSubmittingRef = useRef(false);
  const [expandedImageUrl, setExpandedImageUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (approvalPreviewUrl) URL.revokeObjectURL(approvalPreviewUrl);
    };
  }, [approvalPreviewUrl]);

  const {
    actor,
    budgetHealth,
    otherCommittedAmount,
    effectiveAvailableForRequest,
    eligibleCoApprovers,
    request,
  } = data;

  const statusMeta = BUDGET_APPROVAL_STATUS_META[request.status];
  const tier = getApprovalTierByAmount(request.totalEstimatedAmount);
  const progress = getStepperProgress(request);
  const auditEntries = buildAuditTrail(request);

  const sla =
    request.status === "PENDING" && tier.tier === 1
      ? getTier1SlaStatus(request.createdAt, nowMs)
      : null;

  const receiptDocUrl = request.docsUrl ?? request.linkedRepairCompletionDocsUrl;
  const hasReceiptEvidence = Boolean(receiptDocUrl);
  const receiptStatus =
    request.status === "APPROVED"
      ? getReceiptDeadlineStatus(
          request.approvedDate,
          hasReceiptEvidence,
          nowMs,
        )
      : null;

  const isInsufficientBudget =
    request.totalEstimatedAmount > effectiveAvailableForRequest;
  const projectedRemaining = Number(
    (effectiveAvailableForRequest - request.totalEstimatedAmount).toFixed(2),
  );
  const requestSharePercent =
    effectiveAvailableForRequest > 0
      ? Math.min(
          100,
          Math.round(
            (request.totalEstimatedAmount / effectiveAvailableForRequest) * 100,
          ),
        )
      : request.totalEstimatedAmount > 0
        ? 100
        : 0;

  const canTreasurerAct =
    actor.position === "เหรัญญิก" && request.status === "PENDING";
  const canPresidentAct =
    actor.position === "ประธาน" &&
    request.status === "TREASURER_VERIFIED" &&
    request.treasurerCheckedAt !== null;
  const canCoApproverAct =
    actor.position !== null &&
    request.status === "PENDING_CO_APPROVAL" &&
    request.coApprovers.some(
      (c) => c.decision === "PENDING" && c.assignedUserId === actor.userId,
    ) &&
    actor.userId !== request.approvedBy &&
    actor.userId !== request.treasurerCheckedBy;

  const canTakeAction = canTreasurerAct || canPresidentAct || canCoApproverAct;

  // กรองรายชื่อผู้ร่วมอนุมัติด้วยคำค้นหาและแสดงผลสูงสุด 5 คนต่อครั้ง
  const coApproverKeyword = coApproverSearch.trim().toLowerCase();
  const filteredCoApprovers = eligibleCoApprovers.filter((person) => {
    if (!coApproverKeyword) return true;
    return (
      person.fullName.toLowerCase().includes(coApproverKeyword) ||
      person.position.toLowerCase().includes(coApproverKeyword)
    );
  });
  const visibleCoApprovers = filteredCoApprovers.slice(
    0,
    MAX_VISIBLE_CO_APPROVERS,
  );
  const selectedCoApprovers = eligibleCoApprovers.filter((person) =>
    selectedCoApproverIds.includes(person.userId),
  );
  const coApproverSuggestions: readonly GuidedSearchSuggestion[] =
    coApproverKeyword
      ? filteredCoApprovers.slice(0, MAX_VISIBLE_CO_APPROVERS).map((person) => ({
          id: person.userId,
          title: person.fullName,
          subtitle: selectedCoApproverIds.includes(person.userId)
            ? "เลือกแล้ว (คลิกเพื่อนำออก)"
            : "คลิกเพื่อเลือกเป็นผู้ร่วมอนุมัติ",
          badge: (
            <span
              className={cn(
                "shrink-0 rounded-[6px] border px-1.5 py-0.5 font-primary text-xs font-bold",
                COMMITTEE_POSITION_BADGE_STYLES[person.position],
              )}
            >
              {person.position}
            </span>
          ),
        }))
      : [];

  const toggleCoApprover = (userId: string, forceChecked?: boolean) => {
    setSelectedCoApproverIds((prev) => {
      const exists = prev.includes(userId);
      const shouldSelect = forceChecked ?? !exists;
      if (shouldSelect) {
        return exists ? prev : [...prev, userId];
      }
      return prev.filter((id) => id !== userId);
    });
  };

  const handleSelectApprovalFile = (file: File | null) => {
    setApprovalFileError(null);
    if (!file) return;
    const acceptedTypes = new Set([
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
      "application/pdf",
    ]);
    if (!acceptedTypes.has(file.type)) {
      setApprovalFileError("รองรับเฉพาะไฟล์ PNG, JPG, WebP หรือ PDF เท่านั้น");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setApprovalFileError("ขนาดไฟล์ต้องไม่เกิน 10MB");
      return;
    }
    if (approvalPreviewUrl) URL.revokeObjectURL(approvalPreviewUrl);
    uploadedDocRef.current = null;
    setApprovalFile(file);
    setApprovalPreviewUrl(
      file.type === "application/pdf" ? null : URL.createObjectURL(file),
    );
  };

  const handleClearApprovalFile = () => {
    if (approvalPreviewUrl) URL.revokeObjectURL(approvalPreviewUrl);
    uploadedDocRef.current = null;
    setApprovalFile(null);
    setApprovalPreviewUrl(null);
    setApprovalFileError(null);
  };

  const uploadApprovalDocIfNeeded = async (): Promise<string | null> => {
    if (!approvalFile) return null;
    if (uploadedDocRef.current?.file === approvalFile) {
      return uploadedDocRef.current.url;
    }
    setSubmitPhase("uploading");
    const formData = new FormData();
    formData.append("file", approvalFile);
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
      throw new Error(body?.message ?? "ไม่สามารถอัปโหลดไฟล์เอกสารได้");
    }
    uploadedDocRef.current = { file: approvalFile, url: body.data.fileUrl };
    return body.data.fileUrl;
  };

  const submitPatch = async (
    payload: Record<string, unknown>,
    successMessage: string,
  ) => {
    setSubmitPhase("saving");
    const response = await fetch(
      `/api/admin/budget-approvals/${request.requestId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    const body = (await response.json().catch(() => null)) as {
      readonly ok?: boolean;
      readonly data?: BudgetApprovalDetailDTO;
      readonly message?: string;
    } | null;

    if (!response.ok || !body?.ok || !body.data) {
      setFormError(body?.message ?? "ไม่สามารถดำเนินการได้ กรุณาลองใหม่อีกครั้ง");
      notify.error(body?.message ?? "ไม่สามารถดำเนินการได้");
      return;
    }

    setData(body.data);
    setNowMs(Date.now());
    setFormError(null);
    setShowRejectBox(false);
    setRejectionReason("");
    setTreasurerNote("");
    setResolutionRef("");
    setSelectedCoApproverIds([]);
    setCoApproverSearch("");
    handleClearApprovalFile();
    notify.success(successMessage);
    notifySidebarBadgesChanged();
    router.refresh();
  };

  const handleTreasurerVerify = async () => {
    if (isSubmittingRef.current) return;
    setFormError(null);
    if (isInsufficientBudget) {
      setFormError(
        "ยอดคำขอเกินงบประมาณใช้ได้สุทธิ ไม่สามารถเสนอเรื่องให้ประธานอนุมัติได้",
      );
      return;
    }

    isSubmittingRef.current = true;
    try {
      const confirmed = await notify.confirm({
        title: `ยืนยันตรวจงบผ่านและเสนอเรื่อง #${request.requestId}`,
        description: `ยืนยันว่าคำขอ "${request.title}" (${formatCurrencyTHB(request.totalEstimatedAmount)}) ผ่านการตรวจงบประมาณแล้ว และส่งต่อให้ประธานชมรมพิจารณา`,
        confirmText: "ยืนยันเสนอเรื่อง",
        cancelText: "กลับไปตรวจสอบ",
        tone: "primary",
      });
      if (!confirmed) return;

      setIsSubmitting(true);
      await submitPatch(
        {
          action: "treasurer_verify",
          treasurerNote: treasurerNote.trim() || null,
        },
        "ตรวจงบผ่านและเสนอเรื่องไปยังประธานเรียบร้อยแล้ว",
      );
    } catch (err: unknown) {
      notify.error(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการเชื่อมต่อ",
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      setSubmitPhase("idle");
    }
  };

  const handlePresidentApprove = async () => {
    if (isSubmittingRef.current) return;
    setFormError(null);

    if (isInsufficientBudget) {
      setFormError("ยอดคำขอเกินงบประมาณใช้ได้สุทธิ ไม่สามารถอนุมัติได้");
      return;
    }
    if (tier.requiresCoApprover && selectedCoApproverIds.length === 0) {
      setFormError(
        "วงเงินระดับที่ 3 (2,001 – 5,000 บาท) กรุณาเลือกกรรมการผู้ร่วมอนุมัติอย่างน้อย 1 คน",
      );
      return;
    }
    if (tier.requiresResolutionRef && resolutionRef.trim().length < 2) {
      setFormError(
        "วงเงินระดับที่ 4 (มากกว่า 5,000 บาท) กรุณากรอกเลขอ้างอิงมติคณะกรรมการบริหาร (resolution_ref)",
      );
      return;
    }

    const selectedNames = eligibleCoApprovers
      .filter((c) => selectedCoApproverIds.includes(c.userId))
      .map((c) => c.fullName)
      .join(", ");

    isSubmittingRef.current = true;
    try {
      const confirmed = await notify.confirm({
        title: tier.requiresCoApprover
          ? `ลงนามอนุมัติ (1/${selectedCoApproverIds.length + 1}) คำขอ #${request.requestId}`
          : `ยืนยันอนุมัติงบประมาณ #${request.requestId}`,
        description: tier.requiresCoApprover
          ? `ส่งต่อให้ ${selectedNames || "กรรมการที่เลือก"} (${selectedCoApproverIds.length} คน) ร่วมลงนามอนุมัติ (${formatCurrencyTHB(request.totalEstimatedAmount)})`
          : tier.requiresResolutionRef
            ? `อนุมัติตามมติ "${resolutionRef.trim()}" วงเงิน ${formatCurrencyTHB(request.totalEstimatedAmount)}`
            : `อนุมัติวงเงิน ${formatCurrencyTHB(request.totalEstimatedAmount)} (ยังไม่หักยอดคงเหลือจนกว่าจะบันทึกจ่ายจริง)`,
        confirmText: tier.requiresCoApprover
          ? `ลงนามและส่งผู้ร่วมอนุมัติ (${selectedCoApproverIds.length} คน)`
          : "ยืนยันอนุมัติ",
        cancelText: "กลับไปตรวจสอบ",
        tone: "primary",
      });
      if (!confirmed) return;

      setIsSubmitting(true);
      const docUrl = await uploadApprovalDocIfNeeded();
      await submitPatch(
        {
          action: "president_approve",
          coApproverIds: tier.requiresCoApprover ? selectedCoApproverIds : null,
          resolutionRef: tier.requiresResolutionRef
            ? resolutionRef.trim()
            : null,
          approvalDocsUrl: docUrl,
        },
        tier.requiresCoApprover
          ? "ลงนามเรียบร้อย ส่งให้ผู้ร่วมอนุมัติแล้ว"
          : "อนุมัติงบประมาณเรียบร้อยแล้ว",
      );
    } catch (err: unknown) {
      notify.error(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการเชื่อมต่อ",
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      setSubmitPhase("idle");
    }
  };

  const handleCoApprove = async () => {
    if (isSubmittingRef.current) return;
    setFormError(null);

    if (isInsufficientBudget) {
      setFormError("ยอดคำขอเกินงบประมาณใช้ได้สุทธิ ไม่สามารถอนุมัติได้");
      return;
    }

    isSubmittingRef.current = true;
    try {
      const confirmed = await notify.confirm({
        title: `ยืนยันลงนามอนุมัติร่วม (2/2) คำขอ #${request.requestId}`,
        description: `ร่วมลงนามอนุมัติ "${request.title}" วงเงิน ${formatCurrencyTHB(request.totalEstimatedAmount)} ต่อจากประธานชมรม`,
        confirmText: "ยืนยันลงนามอนุมัติ (2/2)",
        cancelText: "ยกเลิก",
        tone: "primary",
      });
      if (!confirmed) return;

      setIsSubmitting(true);
      const docUrl = await uploadApprovalDocIfNeeded();
      await submitPatch(
        {
          action: "co_approve",
          approvalDocsUrl: docUrl,
        },
        "ลงนามอนุมัติร่วมครบ 2 คนเรียบร้อยแล้ว",
      );
    } catch (err: unknown) {
      notify.error(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการเชื่อมต่อ",
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      setSubmitPhase("idle");
    }
  };

  const handleReject = async () => {
    if (isSubmittingRef.current) return;
    setFormError(null);
    const trimmed = rejectionReason.trim();
    if (trimmed.length < 5) {
      setFormError("กรุณาระบุเหตุผลที่ไม่อนุมัติ/ตีกลับอย่างน้อย 5 ตัวอักษร");
      return;
    }

    isSubmittingRef.current = true;
    try {
      const confirmed = await notify.confirm({
        title: canTreasurerAct
          ? `ยืนยันตีกลับคำขอ #${request.requestId}`
          : `ยืนยันไม่อนุมัติคำขอ #${request.requestId}`,
        description: canTreasurerAct
          ? "คำขอนี้จะถูกส่งกลับให้ผู้ยื่นแก้ไขทันทีโดยไม่แสดงต่อประธาน"
          : "คำขอนี้จะเปลี่ยนเป็นไม่อนุมัติและส่งกลับให้ผู้ยื่นแก้ไข (เมื่อส่งใหม่จะต้องผ่านเหรัญญิกอีกครั้ง)",
        confirmText: canTreasurerAct ? "ยืนยันตีกลับ" : "ยืนยันไม่อนุมัติ",
        cancelText: "ยกเลิก",
        tone: "destructive",
      });
      if (!confirmed) return;

      setIsSubmitting(true);
      await submitPatch(
        {
          action: "reject",
          rejectionReason: trimmed,
        },
        canTreasurerAct
          ? "ตีกลับคำขอให้ผู้ยื่นแก้ไขแล้ว"
          : "บันทึกการไม่อนุมัติเรียบร้อยแล้ว",
      );
    } catch (err: unknown) {
      notify.error(
        err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการเชื่อมต่อ",
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
      setSubmitPhase("idle");
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-white xl:flex-row">
      {/* Left Primary Detail Ledger */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-4 sm:px-8">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/budgets"
                className="inline-flex min-h-9 items-center gap-1.5 font-secondary text-xs font-semibold text-slate-600 transition-colors hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>อนุมัติงบประมาณ</span>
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

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-[6px] border border-slate-200 bg-slate-50 px-2 py-1 font-primary text-xs font-bold text-navy-surface">
              {tier.tierLabel} · {tier.rangeLabel}
            </span>
            <StatusBadge
              variant={statusMeta.variant}
              label={statusMeta.label}
              surface="pill"
            />
          </div>
        </header>

        {/* Unassigned Admin Warning */}
        {!actor.position ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-gold-300 bg-gold-50 px-5 py-3 text-gold-900 sm:px-8"
          >
            <div className="flex items-center gap-2 font-secondary text-xs">
              <ShieldAlert className="h-4 w-4 shrink-0 text-gold-700" aria-hidden="true" />
              <span>
                บัญชีของคุณยังไม่ได้ระบุตำแหน่งคณะกรรมการ (โหมดอ่านอย่างเดียว)
              </span>
            </div>
            <Link
              href="/admin/committee"
              className="font-primary text-xs font-bold text-gold-900 underline underline-offset-2"
            >
              ตั้งตำแหน่งที่หน้าจัดการคณะกรรมการ →
            </Link>
          </div>
        ) : null}

        {/* 4-Column Hairline Telemetry Strip */}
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
              วันที่ยื่น / เป้าหมายเวลา
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-slate-950 tabular-nums">
              {formatThaiDateTime(request.createdAt)}
            </dd>
            <dd
              className={cn(
                "mt-0.5 font-secondary text-xs font-medium tabular-nums",
                sla?.state === "overdue"
                  ? "text-destructive"
                  : sla?.state === "warning"
                    ? "text-gold-800"
                    : "text-slate-600",
              )}
            >
              {sla
                ? sla.label
                : receiptStatus
                  ? receiptStatus.label
                  : `ปีงบประมาณ ${request.fiscalYear}`}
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
              ยอดจ่ายจริง / สถานะใบเสร็จ
            </dt>
            <dd className="mt-1 font-primary text-sm font-bold text-slate-950 tabular-nums">
              {request.actualPaidAmount !== null
                ? formatCurrencyTHB(request.actualPaidAmount)
                : "ยังไม่บันทึกยอดจ่ายจริง"}
            </dd>
            <dd className="mt-0.5 font-secondary text-xs text-slate-600">
              {hasReceiptEvidence
                ? "แนบหลักฐานใบเสร็จแล้ว"
                : request.status === "APPROVED"
                  ? "รอแนบใบเสร็จภายใน 7 วัน"
                  : "ยังไม่ถึงขั้นเบิกจ่าย"}
            </dd>
          </div>
        </dl>

        {/* Unified 5-Step Chevron Stepper */}
        <WorkflowChevronStepper
          title="ขั้นตอนการอนุมัติและเบิกจ่าย"
          subtitle={progress.label}
          steps={APPROVAL_WORKFLOW_STEPS}
          currentStep={progress.currentStep}
          percent={progress.percent}
          isRejected={progress.isRejected}
          ariaLabel="ความคืบหน้าการอนุมัติคำขอเบิกงบประมาณ"
        />

        {/* Main Content Area */}
        <div className="flex-1 space-y-6 px-5 py-6 sm:px-8">
          {/* Rejection Callout */}
          {request.status === "REJECTED" && request.rejectionReason ? (
            <div
              role="status"
              className="rounded-[8px] border border-red-200 bg-red-50/70 px-4 py-3.5 text-red-950"
            >
              <div className="flex items-center gap-2 font-primary text-xs font-bold text-destructive">
                <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {request.treasurerCheckedAt
                    ? "เหตุผลที่ไม่อนุมัติ"
                    : "เหตุผลที่เหรัญญิกตีกลับ"}
                </span>
              </div>
              <p className="mt-1.5 font-secondary text-xs leading-relaxed">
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

          {/* Linked Repair Callout */}
          {request.linkedRepairId ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-blue-200 bg-blue-50/70 px-4 py-3">
              <div className="flex items-center gap-2 font-secondary text-xs font-medium text-brand-blue">
                <Wrench className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  เชื่อมกับงานแจ้งซ่อม #{request.linkedRepairId}
                  {request.linkedRepairTitle
                    ? `: ${request.linkedRepairTitle}`
                    : ""}
                  {request.linkedFacilityName
                    ? ` (${request.linkedFacilityName})`
                    : ""}
                </span>
              </div>
              <Link
                href={`/staff/maintenance/${request.linkedRepairId}`}
                className="font-primary text-xs font-bold text-brand-blue underline-offset-2 hover:underline"
              >
                ดูงานแจ้งซ่อม →
              </Link>
            </div>
          ) : null}

          {/* Itemized Breakdown Table */}
          <section aria-label="รายการสิ่งของที่ขอเบิก" className="space-y-3">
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
                        ยอดรวมประมาณการทั้งหมด
                      </TableCell>
                      <TableCell className="text-right font-primary text-base font-bold text-navy-surface tabular-nums">
                        {formatCurrencyTHB(request.totalEstimatedAmount)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            )}
          </section>

          {/* Attached Documents Section */}
          {(request.approvalDocsUrl || receiptDocUrl) ? (
            <section
              aria-label="เอกสารประกอบและหลักฐานใบเสร็จ"
              className="grid grid-cols-1 gap-4 md:grid-cols-2"
            >
              {request.approvalDocsUrl ? (
                <div className="space-y-2 rounded-[8px] border border-slate-200/80 bg-slate-50/50 p-4">
                  <p className="font-primary text-xs font-bold text-slate-800">
                    เอกสารประกอบการอนุมัติ / สำเนามติ
                  </p>
                  {PDF_URL_REGEX.test(request.approvalDocsUrl) ? (
                    <a
                      href={request.approvalDocsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center gap-2 rounded-[6px] border border-slate-200 bg-white px-3 py-2 font-primary text-xs font-semibold text-brand-blue hover:bg-blue-50"
                    >
                      <FileText className="h-4 w-4" aria-hidden="true" />
                      <span>เปิดดูไฟล์ PDF เอกสารอนุมัติ</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <div className="relative flex justify-center overflow-hidden rounded-[6px] border border-slate-200 bg-white p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={request.approvalDocsUrl}
                        alt="เอกสารประกอบการอนุมัติ"
                        className="max-h-[180px] w-auto object-contain"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedImageUrl(request.approvalDocsUrl)
                        }
                        aria-label="ขยายดูเอกสารประกอบการอนุมัติ"
                        className="absolute right-2 bottom-2 inline-flex h-8 cursor-pointer items-center gap-1 rounded-[6px] border border-slate-200 bg-white/95 px-2 font-primary text-xs font-semibold text-slate-800 hover:bg-white"
                      >
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>ขยาย</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : null}

              {receiptDocUrl ? (
                <div className="space-y-2 rounded-[8px] border border-slate-200/80 bg-slate-50/50 p-4">
                  <p className="font-primary text-xs font-bold text-slate-800">
                    หลักฐานใบเสร็จ / สลิปการจ่ายเงิน (ภายใน 7 วัน)
                  </p>
                  {PDF_URL_REGEX.test(receiptDocUrl) ? (
                    <a
                      href={receiptDocUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center gap-2 rounded-[6px] border border-slate-200 bg-white px-3 py-2 font-primary text-xs font-semibold text-brand-blue hover:bg-blue-50"
                    >
                      <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                      <span>เปิดดูไฟล์ PDF ใบเสร็จ</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <div className="relative flex justify-center overflow-hidden rounded-[6px] border border-slate-200 bg-white p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={receiptDocUrl}
                        alt="หลักฐานใบเสร็จการเบิกจ่าย"
                        className="max-h-[180px] w-auto object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => setExpandedImageUrl(receiptDocUrl)}
                        aria-label="ขยายดูภาพใบเสร็จการเบิกจ่าย"
                        className="absolute right-2 bottom-2 inline-flex h-8 cursor-pointer items-center gap-1 rounded-[6px] border border-slate-200 bg-white/95 px-2 font-primary text-xs font-semibold text-slate-800 hover:bg-white"
                      >
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>ขยาย</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : null}
            </section>
          ) : null}

          {/* Audit Trail Timeline */}
          <section aria-label="บันทึกการตรวจสอบและลงนาม" className="space-y-3">
            <h2 className="font-primary text-sm font-bold text-slate-950">
              บันทึกการตรวจสอบและลงนาม (Audit Trail)
            </h2>
            <ol className="divide-y divide-slate-100 rounded-[8px] border border-slate-200/80 bg-white">
              {auditEntries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-start justify-between gap-2 px-4 py-3"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-1.5 size-2 shrink-0 rounded-full",
                        entry.tone === "success"
                          ? "bg-emerald-500"
                          : entry.tone === "danger"
                            ? "bg-destructive"
                            : entry.tone === "brand"
                              ? "bg-brand-blue"
                              : entry.tone === "gold"
                                ? "bg-gold-500"
                                : "bg-slate-400",
                      )}
                    />
                    <div className="min-w-0">
                      <p className="font-primary text-xs font-bold text-slate-950">
                        {entry.label}
                      </p>
                      <p className="mt-0.5 font-secondary text-xs text-slate-600">
                        โดย {entry.actor}
                      </p>
                      {entry.detail ? (
                        <p className="mt-0.5 font-secondary text-xs leading-relaxed text-slate-700">
                          {entry.detail}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  {entry.timestamp ? (
                    <span className="shrink-0 font-secondary text-xs text-slate-500 tabular-nums">
                      {formatThaiDateTime(entry.timestamp)}
                    </span>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      {/* Right Sticky Action Workbench */}
      <aside
        aria-label="แผงตรวจเทียบวงเงินและลงนามอนุมัติ"
        className="flex w-full shrink-0 flex-col border-t border-slate-200/80 bg-slate-50 xl:sticky xl:top-0 xl:h-dvh xl:w-[420px] xl:overflow-y-auto xl:border-t-0 xl:border-l 2xl:w-[460px]"
      >
        <div className="flex-1 divide-y divide-slate-200/80">
          {/* 1. Budget Comparison Box */}
          <section className="space-y-3 px-6 py-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-primary text-sm font-bold text-slate-950">
                ตรวจเทียบงบประมาณคงเหลือ
              </h2>
              {actor.position ? (
                <span
                  className={cn(
                    "inline-flex items-center rounded-[6px] border px-2 py-0.5 font-primary text-xs font-bold",
                    COMMITTEE_POSITION_BADGE_STYLES[actor.position],
                  )}
                >
                  {actor.position}
                </span>
              ) : null}
            </div>

            <dl className="divide-y divide-slate-100 rounded-[8px] border border-slate-200/80 bg-white px-3.5 font-secondary text-xs">
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-600">
                  งบคงเหลือในบัญชี (ปี {budgetHealth?.fiscalYear ?? request.fiscalYear})
                </dt>
                <dd className="font-primary font-semibold text-slate-900 tabular-nums">
                  {formatBaht(budgetHealth?.remainingAmount ?? 0)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-600">
                  หักยอดผูกพันรายการอื่น (รอจ่ายจริง)
                </dt>
                <dd className="font-primary font-semibold text-gold-900 tabular-nums">
                  -{formatBaht(otherCommittedAmount)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="font-semibold text-slate-800">
                  งบใช้ได้สุทธิสำหรับคำขอนี้
                </dt>
                <dd className="font-primary text-sm font-bold text-slate-950 tabular-nums">
                  {formatBaht(effectiveAvailableForRequest)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-600">ยอดคำขอนี้</dt>
                <dd className="font-primary text-sm font-bold text-navy-surface tabular-nums">
                  {formatBaht(request.totalEstimatedAmount)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-600">คงเหลือสุทธิหลังรายการนี้</dt>
                <dd
                  className={cn(
                    "font-primary text-sm font-bold tabular-nums",
                    projectedRemaining < 0
                      ? "text-destructive"
                      : "text-emerald-700",
                  )}
                >
                  {formatBaht(projectedRemaining)}
                </dd>
              </div>
            </dl>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-secondary text-xs">
                <span className="text-slate-600">สัดส่วนเทียบงบใช้ได้สุทธิ</span>
                <span
                  className={cn(
                    "font-primary font-bold tabular-nums",
                    isInsufficientBudget ? "text-destructive" : "text-brand-blue",
                  )}
                >
                  {requestSharePercent}%
                </span>
              </div>
              <Progress
                value={requestSharePercent}
                aria-label={`คำขอนี้คิดเป็น ${requestSharePercent}% ของงบใช้ได้สุทธิ`}
                className="gap-0"
              >
                <ProgressTrack className="h-1.5 bg-slate-200/80">
                  <ProgressIndicator
                    className={
                      isInsufficientBudget ? "bg-destructive" : "bg-brand-blue"
                    }
                  />
                </ProgressTrack>
              </Progress>
            </div>

            {isInsufficientBudget && canTakeAction ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-[6px] border border-red-300 bg-red-50 p-3 text-red-950"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-destructive"
                  aria-hidden="true"
                />
                <p className="font-secondary text-xs leading-relaxed">
                  <strong>งบประมาณใช้ได้สุทธิไม่เพียงพอ:</strong>{" "}
                  ยอดคำขอเกินงบใช้ได้สุทธิ ระบบล็อกการเสนอเรื่องและอนุมัติเพื่อป้องกันงบประมาณติดลบเมื่อจ่ายจริง
                </p>
              </div>
            ) : null}
          </section>

          {/* 2. Clause 11 Authority Box */}
          <section className="space-y-3 px-6 py-5">
            <h2 className="inline-flex items-center gap-1.5 font-primary text-xs font-bold text-slate-800">
              <ShieldCheck
                className="h-4 w-4 text-brand-blue"
                aria-hidden="true"
              />
              <span>ระเบียบข้อ 11 สำหรับวงเงินนี้</span>
            </h2>
            <dl className="divide-y divide-slate-100 rounded-[8px] border border-blue-200/80 bg-white px-3.5 font-secondary text-xs">
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-slate-600">ระดับวงเงิน</dt>
                <dd className="font-primary font-bold text-navy-surface">
                  {tier.tierLabel} ({tier.rangeLabel})
                </dd>
              </div>
              <div className="py-2.5">
                <dt className="text-slate-600">ขั้นตรวจสอบก่อนอนุมัติ</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {tier.preCheck}
                </dd>
              </div>
              <div className="py-2.5">
                <dt className="text-slate-600">ผู้มีอำนาจอนุมัติ</dt>
                <dd className="mt-0.5 font-semibold text-slate-950">
                  {tier.approver}
                </dd>
              </div>
              <div className="py-2.5">
                <dt className="text-slate-600">หลักฐานบังคับในระบบ</dt>
                <dd className="mt-0.5 text-slate-700">
                  {tier.requiredEvidence}
                </dd>
              </div>
            </dl>
          </section>

          {/* 3. Position-Aware Action Panel */}
          <section className="space-y-4 px-6 py-5">
            {formError ? (
              <div
                role="alert"
                className="rounded-[6px] border border-red-300 bg-red-50 px-3 py-2.5 font-secondary text-xs text-destructive"
              >
                {formError}
              </div>
            ) : null}

            {/* A. Treasurer Review */}
            {canTreasurerAct ? (
              <div className="space-y-4">
                <div>
                  <h2 className="font-primary text-sm font-bold text-slate-950">
                    การตรวจงบประมาณโดยเหรัญญิก
                  </h2>
                  <p className="mt-0.5 font-secondary text-xs text-slate-600">
                    ประธานชมรมจะไม่เห็นคำขอนี้จนกว่าเหรัญญิกจะตรวจงบผ่านและเสนอเรื่อง
                  </p>
                </div>

                {sla ? (
                  <div
                    className={cn(
                      "flex items-center gap-2 rounded-[6px] border px-3 py-2 font-secondary text-xs font-semibold tabular-nums",
                      sla.state === "overdue"
                        ? "border-red-300 bg-red-50 text-destructive"
                        : sla.state === "warning"
                          ? "border-gold-300 bg-gold-50 text-gold-900"
                          : "border-sky-200 bg-sky-50 text-sky-900",
                    )}
                  >
                    <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{sla.label}</span>
                  </div>
                ) : null}

                <div className="space-y-1.5">
                  <Label htmlFor="treasurer-note">
                    หมายเหตุการตรวจงบ (ไม่บังคับ)
                  </Label>
                  <textarea
                    id="treasurer-note"
                    rows={3}
                    maxLength={1000}
                    value={treasurerNote}
                    onChange={(event) => setTreasurerNote(event.target.value)}
                    placeholder="เช่น ตรวจเทียบใบเสนอราคาและงบคงเหลือแล้ว อยู่ในกรอบ..."
                    className="w-full rounded-[6px] border border-slate-300 bg-white px-3 py-2 font-secondary text-xs text-slate-900 placeholder:text-slate-400 focus-visible:border-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/30"
                  />
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="full"
                  disabled={isSubmitting || isInsufficientBudget}
                  onClick={() => void handleTreasurerVerify()}
                  className="h-11 gap-2 rounded-[6px] bg-brand-yellow font-primary text-xs font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 disabled:opacity-50 xl:h-10"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isSubmitting
                      ? "กำลังบันทึก..."
                      : "ตรวจงบผ่านและเสนอเรื่องไปยังประธาน"}
                  </span>
                </Button>

                {!showRejectBox ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="full"
                    disabled={isSubmitting}
                    onClick={() => {
                      setShowRejectBox(true);
                      setFormError(null);
                    }}
                    className="h-10 rounded-[6px] border-red-200 bg-white font-primary text-xs font-semibold text-destructive hover:bg-red-50"
                  >
                    ตีกลับให้ผู้ยื่นแก้ไข
                  </Button>
                ) : (
                  <div className="space-y-2.5 rounded-[8px] border border-red-200 bg-white p-3.5">
                    <Label htmlFor="treasurer-reject-reason">
                      เหตุผลที่ตีกลับ <span className="text-destructive">*</span>
                    </Label>
                    <textarea
                      id="treasurer-reject-reason"
                      rows={3}
                      maxLength={1000}
                      value={rejectionReason}
                      onChange={(event) =>
                        setRejectionReason(event.target.value)
                      }
                      placeholder="ระบุสิ่งที่ต้องแก้ไขให้ผู้ยื่นคำขอทราบ (อย่างน้อย 5 ตัวอักษร)"
                      className="w-full rounded-[6px] border border-slate-300 bg-white px-3 py-2 font-secondary text-xs text-slate-900 placeholder:text-slate-400 focus-visible:border-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/20"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        size="auto"
                        disabled={isSubmitting}
                        onClick={() => void handleReject()}
                        className="h-10 flex-1 rounded-[6px] font-primary text-xs font-bold"
                      >
                        ยืนยันตีกลับ
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="auto"
                        disabled={isSubmitting}
                        onClick={() => {
                          setShowRejectBox(false);
                          setRejectionReason("");
                        }}
                        className="h-10 rounded-[6px] px-3 font-primary text-xs font-semibold"
                      >
                        ยกเลิก
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {/* B. President Approval */}
            {canPresidentAct ? (
              <div className="space-y-4">
                <div className="rounded-[8px] border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 font-secondary text-xs text-emerald-950">
                  <p className="font-primary font-bold text-emerald-800">
                    ผ่านการตรวจงบจากเหรัญญิกแล้ว
                  </p>
                  <p className="mt-0.5 tabular-nums">
                    โดย {request.treasurerCheckedByName ?? "เหรัญญิก"} ·{" "}
                    {request.treasurerCheckedAt
                      ? formatThaiDateTime(request.treasurerCheckedAt)
                      : "-"}
                  </p>
                  {request.treasurerNote ? (
                    <p className="mt-1 text-emerald-900">
                      หมายเหตุ: {request.treasurerNote}
                    </p>
                  ) : null}
                </div>

                {/* Tier 3: Multi-Select Co-Approvers with GuidedSearchInput (max 5 visible) */}
                {tier.requiresCoApprover ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Label>
                        เลือกกรรมการผู้ร่วมอนุมัติ (เลือกได้หลายคน){" "}
                        <span className="text-destructive">*</span>
                      </Label>
                      <span className="font-primary text-xs font-bold text-brand-blue tabular-nums">
                        เลือก {selectedCoApproverIds.length} คน
                      </span>
                    </div>
                    {eligibleCoApprovers.length === 0 ? (
                      <div
                        role="alert"
                        className="rounded-[6px] border border-gold-300 bg-gold-50 p-3 font-secondary text-xs text-gold-900"
                      >
                        ไม่พบกรรมการคนอื่นที่เปิดใช้งานสำหรับร่วมลงนาม
                        (ต้องไม่ใช่ตัวประธานเองและไม่ใช่เหรัญญิกผู้ตรวจรายการนี้)
                        <Link
                          href="/admin/committee"
                          className="mt-1 block font-primary font-bold underline"
                        >
                          ไปกำหนดตำแหน่งที่หน้าจัดการคณะกรรมการ →
                        </Link>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <GuidedSearchInput
                          value={coApproverSearch}
                          onChange={setCoApproverSearch}
                          placeholder="ค้นหาชื่อ หรือตำแหน่งกรรมการ..."
                          ariaLabel="ค้นหากรรมการผู้ร่วมอนุมัติ"
                          suggestions={coApproverSuggestions}
                          onSelectSuggestion={(suggestion) => {
                            toggleCoApprover(suggestion.id);
                            setCoApproverSearch("");
                          }}
                          className="[&>div:first-child]:min-h-10 [&>div:first-child]:rounded-[6px] [&>div:first-child]:border-slate-300 [&>div:first-child]:bg-white"
                        />

                        {selectedCoApprovers.length > 0 ? (
                          <div
                            aria-label="กรรมการผู้ร่วมอนุมัติที่เลือกไว้"
                            className="flex flex-wrap gap-1.5"
                          >
                            {selectedCoApprovers.map((person) => (
                              <button
                                key={person.userId}
                                type="button"
                                onClick={() => toggleCoApprover(person.userId, false)}
                                aria-label={`นำ ${person.fullName} ออกจากผู้ร่วมอนุมัติ`}
                                className="inline-flex min-h-7 cursor-pointer items-center gap-1 rounded-[6px] border border-blue-200 bg-blue-50 px-2 py-0.5 font-secondary text-xs font-semibold text-brand-blue transition-colors hover:bg-blue-100"
                              >
                                <span className="max-w-[160px] truncate">
                                  {person.fullName}
                                </span>
                                <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                              </button>
                            ))}
                          </div>
                        ) : null}

                        <div className="overflow-hidden rounded-[8px] border border-slate-300 bg-white">
                          {visibleCoApprovers.length === 0 ? (
                            <p className="px-3 py-4 text-center font-secondary text-xs text-slate-500">
                              ไม่พบรายชื่อที่ตรงกับ &ldquo;{coApproverSearch.trim()}&rdquo;
                            </p>
                          ) : (
                            <ul
                              role="group"
                              aria-label="รายชื่อกรรมการผู้ร่วมอนุมัติที่เลือกได้"
                              className="divide-y divide-slate-100"
                            >
                              {visibleCoApprovers.map((person) => {
                                const checked = selectedCoApproverIds.includes(
                                  person.userId,
                                );
                                const checkboxId = `co-approver-${person.userId}`;
                                return (
                                  <li key={person.userId}>
                                    <label
                                      htmlFor={checkboxId}
                                      className={cn(
                                        "flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 py-2.5 transition-colors hover:bg-slate-50",
                                        checked && "bg-blue-50/50",
                                      )}
                                    >
                                      <span className="flex min-w-0 items-center gap-2.5">
                                        <Checkbox
                                          id={checkboxId}
                                          checked={checked}
                                          onCheckedChange={(nextChecked) => {
                                            toggleCoApprover(
                                              person.userId,
                                              Boolean(nextChecked),
                                            );
                                          }}
                                        />
                                        <span className="truncate font-secondary text-xs font-semibold text-slate-900">
                                          {person.fullName}
                                        </span>
                                      </span>
                                      <span
                                        className={cn(
                                          "shrink-0 rounded-[6px] border px-1.5 py-0.5 font-primary text-xs font-bold",
                                          COMMITTEE_POSITION_BADGE_STYLES[
                                            person.position
                                          ],
                                        )}
                                      >
                                        {person.position}
                                      </span>
                                    </label>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                          {filteredCoApprovers.length > MAX_VISIBLE_CO_APPROVERS ? (
                            <p className="border-t border-slate-100 bg-slate-50/70 px-3 py-2 text-center font-secondary text-xs text-slate-600 tabular-nums">
                              แสดง {MAX_VISIBLE_CO_APPROVERS} จาก{" "}
                              {filteredCoApprovers.length} คน ·
                              พิมพ์ค้นหาเพื่อดูรายชื่อเพิ่มเติม
                            </p>
                          ) : null}
                        </div>
                      </div>
                    )}
                    <p className="font-secondary text-xs text-slate-600">
                      คำขอจะอนุมัติสมบูรณ์เมื่อกรรมการทุกคนที่เลือกเข้ามากดลงนามครบทั้งหมด
                      {request.treasurerCheckedByName
                        ? ` (ไม่รวมตัวประธานเอง และไม่รวม ${request.treasurerCheckedByName} ซึ่งเป็นผู้ตรวจงบรายการนี้)`
                        : ""}
                    </p>
                  </div>
                ) : null}

                {/* Tier 4: Resolution Reference */}
                {tier.requiresResolutionRef ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="resolution-ref-input">
                      เลขอ้างอิงมติคณะกรรมการบริหาร (resolution_ref){" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="resolution-ref-input"
                      type="text"
                      maxLength={120}
                      value={resolutionRef}
                      onChange={(event) => setResolutionRef(event.target.value)}
                      placeholder="เช่น มติ กก. 12/2569 วาระ 4.2"
                      className="h-11 rounded-[6px] border-slate-300 bg-white xl:h-10"
                    />
                  </div>
                ) : null}

                {/* Optional Approval Document */}
                <EvidenceDropzone
                  label="แนบเอกสารประกอบการอนุมัติ / สำเนามติ (ไม่บังคับ)"
                  promptText="อัปโหลดแบบฟอร์มอนุมัติหรือสำเนามติ"
                  compact
                  file={approvalFile}
                  previewUrl={approvalPreviewUrl}
                  error={approvalFileError}
                  errorId="approval-doc-error"
                  onSelectFile={handleSelectApprovalFile}
                  onClearFile={handleClearApprovalFile}
                  onPreviewImage={(url) => setExpandedImageUrl(url)}
                />

                <Button
                  type="button"
                  variant="primary"
                  size="full"
                  disabled={
                    isSubmitting ||
                    isInsufficientBudget ||
                    (tier.requiresCoApprover &&
                      (eligibleCoApprovers.length === 0 ||
                        selectedCoApproverIds.length === 0)) ||
                    (tier.requiresResolutionRef &&
                      resolutionRef.trim().length < 2)
                  }
                  onClick={() => void handlePresidentApprove()}
                  className="h-11 gap-2 rounded-[6px] bg-brand-yellow font-primary text-xs font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 disabled:opacity-50 xl:h-10"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {submitPhase === "uploading"
                      ? "กำลังอัปโหลดเอกสาร..."
                      : isSubmitting
                        ? "กำลังบันทึก..."
                        : tier.requiresCoApprover
                          ? `ลงนามและส่งผู้ร่วมอนุมัติ (${selectedCoApproverIds.length} คน)`
                          : tier.requiresResolutionRef
                            ? "อนุมัติตามมติคณะกรรมการบริหาร"
                            : "อนุมัติงบประมาณ"}
                  </span>
                </Button>

                {!showRejectBox ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="full"
                    disabled={isSubmitting}
                    onClick={() => {
                      setShowRejectBox(true);
                      setFormError(null);
                    }}
                    className="h-10 rounded-[6px] border-red-200 bg-white font-primary text-xs font-semibold text-destructive hover:bg-red-50"
                  >
                    ไม่อนุมัติ / ส่งกลับแก้ไข
                  </Button>
                ) : (
                  <div className="space-y-2.5 rounded-[8px] border border-red-200 bg-white p-3.5">
                    <Label htmlFor="president-reject-reason">
                      เหตุผลที่ไม่อนุมัติ{" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <textarea
                      id="president-reject-reason"
                      rows={3}
                      maxLength={1000}
                      value={rejectionReason}
                      onChange={(event) =>
                        setRejectionReason(event.target.value)
                      }
                      placeholder="ระบุเหตุผลที่ไม่อนุมัติ (อย่างน้อย 5 ตัวอักษร)"
                      className="w-full rounded-[6px] border border-slate-300 bg-white px-3 py-2 font-secondary text-xs text-slate-900 placeholder:text-slate-400 focus-visible:border-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/20"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        size="auto"
                        disabled={isSubmitting}
                        onClick={() => void handleReject()}
                        className="h-10 flex-1 rounded-[6px] font-primary text-xs font-bold"
                      >
                        ยืนยันไม่อนุมัติ
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="auto"
                        disabled={isSubmitting}
                        onClick={() => {
                          setShowRejectBox(false);
                          setRejectionReason("");
                        }}
                        className="h-10 rounded-[6px] px-3 font-primary text-xs font-semibold"
                      >
                        ยกเลิก
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {/* C. Co-Approver Sign-Off (Tier 3, 2/2) */}
            {canCoApproverAct ? (
              <div className="space-y-4">
                <div className="rounded-[8px] border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 font-secondary text-xs text-blue-950">
                  <p className="font-primary font-bold text-brand-blue">
                    มอบหมายให้คุณลงนามอนุมัติร่วม (คนที่ 2/2)
                  </p>
                  <p className="mt-0.5 tabular-nums">
                    ประธาน {request.approvedByName ?? "-"} ลงนามคนที่ 1 เมื่อ{" "}
                    {request.presidentApprovedAt
                      ? formatThaiDateTime(request.presidentApprovedAt)
                      : "-"}
                  </p>
                </div>

                {!request.approvalDocsUrl ? (
                  <EvidenceDropzone
                    label="แนบเอกสารประกอบการลงนาม (ไม่บังคับ)"
                    promptText="อัปโหลดเอกสารลายเซ็นร่วม (ถ้ามี)"
                    compact
                    file={approvalFile}
                    previewUrl={approvalPreviewUrl}
                    error={approvalFileError}
                    errorId="co-approval-doc-error"
                    onSelectFile={handleSelectApprovalFile}
                    onClearFile={handleClearApprovalFile}
                    onPreviewImage={(url) => setExpandedImageUrl(url)}
                  />
                ) : null}

                <Button
                  type="button"
                  variant="primary"
                  size="full"
                  disabled={isSubmitting || isInsufficientBudget}
                  onClick={() => void handleCoApprove()}
                  className="h-11 gap-2 rounded-[6px] bg-brand-yellow font-primary text-xs font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 disabled:opacity-50 xl:h-10"
                >
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {submitPhase === "uploading"
                      ? "กำลังอัปโหลดเอกสาร..."
                      : isSubmitting
                        ? "กำลังบันทึก..."
                        : "ลงนามอนุมัติร่วม (2/2)"}
                  </span>
                </Button>

                {!showRejectBox ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="full"
                    disabled={isSubmitting}
                    onClick={() => {
                      setShowRejectBox(true);
                      setFormError(null);
                    }}
                    className="h-10 rounded-[6px] border-red-200 bg-white font-primary text-xs font-semibold text-destructive hover:bg-red-50"
                  >
                    ไม่อนุมัติ / ส่งกลับแก้ไข
                  </Button>
                ) : (
                  <div className="space-y-2.5 rounded-[8px] border border-red-200 bg-white p-3.5">
                    <Label htmlFor="co-reject-reason">
                      เหตุผลที่ไม่อนุมัติ{" "}
                      <span className="text-destructive">*</span>
                    </Label>
                    <textarea
                      id="co-reject-reason"
                      rows={3}
                      maxLength={1000}
                      value={rejectionReason}
                      onChange={(event) =>
                        setRejectionReason(event.target.value)
                      }
                      placeholder="ระบุเหตุผลที่ไม่อนุมัติ (อย่างน้อย 5 ตัวอักษร)"
                      className="w-full rounded-[6px] border border-slate-300 bg-white px-3 py-2 font-secondary text-xs text-slate-900 placeholder:text-slate-400 focus-visible:border-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/20"
                    />
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        size="auto"
                        disabled={isSubmitting}
                        onClick={() => void handleReject()}
                        className="h-10 flex-1 rounded-[6px] font-primary text-xs font-bold"
                      >
                        ยืนยันไม่อนุมัติ
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="auto"
                        disabled={isSubmitting}
                        onClick={() => {
                          setShowRejectBox(false);
                          setRejectionReason("");
                        }}
                        className="h-10 rounded-[6px] px-3 font-primary text-xs font-semibold"
                      >
                        ยกเลิก
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {/* Co-Approver Signers Status List (when Tier 3 is active) */}
            {request.status === "PENDING_CO_APPROVAL" &&
            request.coApprovers.length > 0 ? (
              <div className="space-y-2 rounded-[8px] border border-slate-200/80 bg-white p-3.5">
                <p className="font-primary text-xs font-bold text-slate-800">
                  สถานะผู้ร่วมอนุมัติ (รอบที่ {request.currentRound})
                </p>
                <ul className="divide-y divide-slate-100 font-secondary text-xs">
                  {request.coApprovers.map((entry) => (
                    <li
                      key={entry.approvalId}
                      className="flex items-center justify-between gap-2 py-2"
                    >
                      <span className="truncate font-medium text-slate-900">
                        {entry.assignedUserName ?? "กรรมการบริหาร"}
                      </span>
                      <StatusBadge
                        variant={
                          entry.decision === "APPROVED"
                            ? "active"
                            : entry.decision === "REJECTED"
                              ? "suspended"
                              : "warning"
                        }
                        label={
                          entry.decision === "APPROVED"
                            ? "ลงนามแล้ว"
                            : entry.decision === "REJECTED"
                              ? "ไม่อนุมัติ"
                              : "รอลงนาม"
                        }
                        surface="pill"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* D. Read-Only Status Summary */}
            {!canTakeAction ? (
              <div className="space-y-2 rounded-[8px] border border-slate-200/80 bg-white p-4 font-secondary text-xs text-slate-700">
                <p className="font-primary font-bold text-slate-900">
                  {request.status === "APPROVED"
                    ? "คำขอนี้ได้รับอนุมัติครบถ้วนแล้ว"
                    : request.status === "REJECTED"
                      ? "คำขอนี้ถูกไม่อนุมัติ / ตีกลับ"
                      : request.status === "PENDING_CO_APPROVAL"
                        ? `รอ ${request.coApproverName ?? "กรรมการที่ได้รับมอบหมาย"} ลงนามคนที่ 2`
                        : request.status === "TREASURER_VERIFIED"
                          ? "รอประธานชมรมพิจารณาอนุมัติ"
                          : "รอเหรัญญิกตรวจงบประมาณ"}
                </p>
                {request.status === "APPROVED" && receiptStatus ? (
                  <p
                    className={cn(
                      "leading-relaxed",
                      receiptStatus.state === "overdue"
                        ? "font-semibold text-destructive"
                        : receiptStatus.state === "due_soon"
                          ? "font-semibold text-gold-900"
                          : "text-slate-600",
                    )}
                  >
                    สถานะหลักฐานใบเสร็จ: {receiptStatus.label}
                  </p>
                ) : (
                  <p className="leading-relaxed text-slate-600">
                    คุณกำลังดูคำขอนี้ในโหมดอ่านอย่างเดียวตามสิทธิ์และขั้นตอนปัจจุบันของระเบียบข้อ 11
                  </p>
                )}
              </div>
            ) : null}
          </section>
        </div>

        {/* Sticky Bottom Return Link */}
        <div className="sticky bottom-0 border-t border-slate-200/80 bg-slate-50 px-6 py-4">
          <Link
            href="/admin/budgets"
            className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-[6px] border border-slate-300 bg-white px-4 font-primary text-xs font-semibold text-slate-800 hover:bg-slate-50 xl:h-10"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>กลับไปหน้าคิวอนุมัติงบประมาณ</span>
          </Link>
        </div>
      </aside>

      {/* Lightbox for Images */}
      {expandedImageUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ภาพเอกสารประกอบ"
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
              alt="ภาพเอกสารประกอบ"
              className="max-h-[84vh] w-auto rounded-[6px] object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
