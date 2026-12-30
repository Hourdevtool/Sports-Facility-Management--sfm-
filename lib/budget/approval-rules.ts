import type { StatusBadgeVariant } from "@/app/components/ui/StatusBadge";
import type { CommitteePosition } from "@/types/account";
import type {
  ApprovalTierRule,
  ReceiptDeadlineStatus,
  Tier1SlaStatus,
} from "@/types/budget-approval";
import type { BudgetApprovalLogDTO } from "@/types/budget-request";
import type { BudgetRequestStatus } from "@/types/report";

export const TIER1_SLA_HOURS = 24;
export const RECEIPT_DEADLINE_DAYS = 7;

export function getApprovalTierByAmount(amount: number): ApprovalTierRule {
  // เกณฑ์อำนาจอนุมัติ 4 ระดับตามระเบียบชมรม ข้อ 11
  if (amount <= 500) {
    return {
      tier: 1,
      tierLabel: "ระดับที่ 1",
      shortTierLabel: "ระดับ 1",
      rangeLabel: "ไม่เกิน 500 บาท",
      preCheck: "เหรัญญิกตรวจงบและเสนอเรื่อง (เป้า ≤ 24 ชม.)",
      approver: "ประธานชมรม",
      requiredEvidence: "ใบขอเบิก + ภาพ/ใบเสร็จภายใน 7 วัน",
      requiresCoApprover: false,
      requiresResolutionRef: false,
      slaHours: TIER1_SLA_HOURS,
    };
  }
  if (amount <= 2000) {
    return {
      tier: 2,
      tierLabel: "ระดับที่ 2",
      shortTierLabel: "ระดับ 2",
      rangeLabel: "501 – 2,000 บาท",
      preCheck: "เหรัญญิกตรวจงบ",
      approver: "ประธานชมรม",
      requiredEvidence: "ใบขอเบิก + ภาพ/ใบเสร็จภายใน 7 วัน",
      requiresCoApprover: false,
      requiresResolutionRef: false,
      slaHours: null,
    };
  }
  if (amount <= 5000) {
    return {
      tier: 3,
      tierLabel: "ระดับที่ 3",
      shortTierLabel: "ระดับ 3",
      rangeLabel: "2,001 – 5,000 บาท",
      preCheck: "เหรัญญิกตรวจงบ",
      approver: "ประธานชมรม + กรรมการที่ได้รับมอบหมาย (ร่วมกัน 2 คน)",
      requiredEvidence:
        "ใบขอเบิก + ลายเซ็น/บัญชีอนุมัติ 2 คน + หลักฐานภายใน 7 วัน",
      requiresCoApprover: true,
      requiresResolutionRef: false,
      slaHours: null,
    };
  }
  return {
    tier: 4,
    tierLabel: "ระดับที่ 4",
    shortTierLabel: "ระดับ 4",
    rangeLabel: "มากกว่า 5,000 บาท",
    preCheck: "เหรัญญิกตรวจงบ",
    approver: "มติคณะกรรมการบริหาร",
    requiredEvidence: "กรอกเลขอ้างอิงมติ (resolution_ref) + หลักฐานภายใน 7 วัน",
    requiresCoApprover: false,
    requiresResolutionRef: true,
    slaHours: null,
  };
}

export function getTier1SlaStatus(
  createdAtIso: string,
  nowMs: number = Date.now(),
): Tier1SlaStatus {
  // คำนวณเวลาที่ผ่านไปเทียบเป้า ≤ 24 ชม. สำหรับคำขอระดับที่ 1 (≤ 500 บาท)
  const createdMs = Date.parse(createdAtIso);
  if (Number.isNaN(createdMs)) {
    return {
      state: "ok",
      hoursElapsed: 0,
      hoursRemaining: TIER1_SLA_HOURS,
      label: "เป้า ≤ 24 ชม.",
      isUrgent: false,
    };
  }

  const elapsedMs = Math.max(0, nowMs - createdMs);
  const hoursElapsed = Math.floor(elapsedMs / 3_600_000);
  const rawRemaining = TIER1_SLA_HOURS - elapsedMs / 3_600_000;

  if (rawRemaining < 0) {
    const overdueHours = Math.max(1, Math.ceil(Math.abs(rawRemaining)));
    return {
      state: "overdue",
      hoursElapsed,
      hoursRemaining: 0,
      label: `เกินเป้า 24 ชม. (+${overdueHours} ชม.)`,
      isUrgent: true,
    };
  }

  const hoursRemaining = Math.ceil(rawRemaining);
  if (hoursElapsed >= 18) {
    return {
      state: "warning",
      hoursElapsed,
      hoursRemaining,
      label: `เหลือ ${hoursRemaining} ชม. (เป้า ≤ 24 ชม.)`,
      isUrgent: true,
    };
  }

  return {
    state: "ok",
    hoursElapsed,
    hoursRemaining,
    label: `เหลือ ${hoursRemaining} ชม. (เป้า ≤ 24 ชม.)`,
    isUrgent: false,
  };
}

export function getReceiptDeadlineStatus(
  approvedDateIso: string | null,
  hasEvidence: boolean,
  nowMs: number = Date.now(),
): ReceiptDeadlineStatus {
  // คำนวณสถานะกำหนดส่งภาพ/ใบเสร็จภายใน 7 วันหลังอนุมัติ
  if (hasEvidence) {
    return {
      state: "submitted",
      deadlineLabel: null,
      daysRemaining: null,
      label: "แนบหลักฐานแล้ว",
    };
  }

  if (!approvedDateIso) {
    return {
      state: "pending",
      deadlineLabel: null,
      daysRemaining: null,
      label: "รอแนบหลักฐานภายใน 7 วัน",
    };
  }

  const approvedMs = Date.parse(approvedDateIso);
  if (Number.isNaN(approvedMs)) {
    return {
      state: "pending",
      deadlineLabel: null,
      daysRemaining: null,
      label: "รอแนบหลักฐานภายใน 7 วัน",
    };
  }

  const deadlineMs = approvedMs + RECEIPT_DEADLINE_DAYS * 86_400_000;
  const deadlineLabel = new Intl.DateTimeFormat("th-TH", {
    dateStyle: "medium",
    timeZone: "Asia/Bangkok",
  }).format(new Date(deadlineMs));

  const diffDays = Math.ceil((deadlineMs - nowMs) / 86_400_000);

  if (nowMs > deadlineMs) {
    const overdueDays = Math.max(1, Math.floor((nowMs - deadlineMs) / 86_400_000));
    return {
      state: "overdue",
      deadlineLabel,
      daysRemaining: -overdueDays,
      label: `เกินกำหนด 7 วัน (+${overdueDays} วัน)`,
    };
  }

  if (diffDays <= 2) {
    return {
      state: "due_soon",
      deadlineLabel,
      daysRemaining: diffDays,
      label:
        diffDays <= 0
          ? "ครบกำหนดแนบหลักฐานวันนี้"
          : `แนบหลักฐานใน ${diffDays} วัน`,
    };
  }

  return {
    state: "pending",
    deadlineLabel,
    daysRemaining: diffDays,
    label: `แนบหลักฐานภายใน ${deadlineLabel}`,
  };
}

export interface BudgetStatusMeta {
  readonly label: string;
  readonly shortLabel: string;
  readonly variant: StatusBadgeVariant;
}

export const BUDGET_APPROVAL_STATUS_META: Readonly<
  Record<BudgetRequestStatus, BudgetStatusMeta>
> = {
  PENDING: {
    label: "รอเหรัญญิกตรวจงบ",
    shortLabel: "รอเหรัญญิก",
    variant: "warning",
  },
  TREASURER_VERIFIED: {
    label: "รอประธานพิจารณา",
    shortLabel: "รอประธาน",
    variant: "pending",
  },
  PENDING_CO_APPROVAL: {
    label: "รอผู้ร่วมอนุมัติ (1/2)",
    shortLabel: "รอลงนามร่วม",
    variant: "pending",
  },
  APPROVED: {
    label: "อนุมัติแล้ว",
    shortLabel: "อนุมัติแล้ว",
    variant: "active",
  },
  REJECTED: {
    label: "ไม่อนุมัติ",
    shortLabel: "ไม่อนุมัติ",
    variant: "suspended",
  },
};

export function isInProgressBudgetStatus(status: BudgetRequestStatus): boolean {
  return (
    status === "PENDING" ||
    status === "TREASURER_VERIFIED" ||
    status === "PENDING_CO_APPROVAL"
  );
}

export function canRequesterModifyBudgetRequest(
  status: BudgetRequestStatus,
): boolean {
  // ผู้ขอเบิกแก้ไข/ลบได้เฉพาะตอนยังไม่ผ่านเหรัญญิก หรือถูกตีกลับเท่านั้น
  return status === "PENDING" || status === "REJECTED";
}

export const COMMITTEE_POSITION_BADGE_STYLES: Readonly<
  Record<CommitteePosition, string>
> = {
  ประธาน: "border-gold-300 bg-gold-50 text-gold-900",
  รองประธาน: "border-blue-200/90 bg-blue-50/75 text-brand-blue",
  เหรัญญิก: "border-emerald-200/90 bg-emerald-50/75 text-emerald-800",
};

export interface DerivedRoundApprovalSummary {
  readonly coApprovers: readonly BudgetApprovalLogDTO[];
  readonly treasurerCheckedBy: string | null;
  readonly treasurerCheckedByName: string | null;
  readonly treasurerCheckedAt: string | null;
  readonly treasurerNote: string | null;
  readonly presidentApprovedAt: string | null;
  readonly presidentApprovedBy: string | null;
  readonly presidentApprovedByName: string | null;
  readonly coApproverId: string | null;
  readonly coApproverName: string | null;
  readonly coApprovedBy: string | null;
  readonly coApprovedByName: string | null;
  readonly coApprovedAt: string | null;
  readonly rejectedBy: string | null;
  readonly rejectedByName: string | null;
  readonly rejectedAt: string | null;
  readonly rejectionReason: string | null;
}

/**
 * สรุปสถานะการตรวจ/ลงนามของรอบปัจจุบัน (roundNo === currentRound)
 * จากรายการประวัติทั้งหมดในตาราง tb_budget_request_approvals
 */
export function deriveCurrentRoundApprovalSummary(
  logs: readonly BudgetApprovalLogDTO[],
  currentRound: number,
): DerivedRoundApprovalSummary {
  const roundLogs = logs.filter((entry) => entry.roundNo === currentRound);

  const treasurerApproved =
    roundLogs.find(
      (entry) =>
        entry.stepType === "TREASURER_CHECK" && entry.decision === "APPROVED",
    ) ?? null;

  const presidentApproved =
    roundLogs.find(
      (entry) =>
        entry.stepType === "PRESIDENT_APPROVE" && entry.decision === "APPROVED",
    ) ?? null;

  const coApprovers = roundLogs.filter(
    (entry) => entry.stepType === "CO_APPROVER",
  );
  const firstCoPendingOrApproved =
    coApprovers.find((entry) => entry.decision === "PENDING") ??
    coApprovers[0] ??
    null;
  const approvedCoApprovers = coApprovers.filter(
    (entry) => entry.decision === "APPROVED",
  );
  const lastCoApproved =
    approvedCoApprovers.length > 0
      ? approvedCoApprovers[approvedCoApprovers.length - 1]
      : null;

  const rejectedLog =
    [...roundLogs].reverse().find((entry) => entry.decision === "REJECTED") ??
    null;

  return {
    coApprovers,
    treasurerCheckedBy: treasurerApproved?.actedBy ?? null,
    treasurerCheckedByName: treasurerApproved?.actedByName ?? null,
    treasurerCheckedAt: treasurerApproved?.actedAt ?? null,
    treasurerNote: treasurerApproved?.note ?? null,
    presidentApprovedAt: presidentApproved?.actedAt ?? null,
    presidentApprovedBy: presidentApproved?.actedBy ?? null,
    presidentApprovedByName: presidentApproved?.actedByName ?? null,
    coApproverId: firstCoPendingOrApproved?.assignedUserId ?? null,
    coApproverName: firstCoPendingOrApproved?.assignedUserName ?? null,
    coApprovedBy: lastCoApproved?.actedBy ?? null,
    coApprovedByName:
      approvedCoApprovers.length > 0
        ? approvedCoApprovers
            .map((c) => c.actedByName ?? c.assignedUserName ?? "กรรมการบริหาร")
            .join(", ")
        : null,
    coApprovedAt: lastCoApproved?.actedAt ?? null,
    rejectedBy: rejectedLog?.actedBy ?? null,
    rejectedByName: rejectedLog?.actedByName ?? null,
    rejectedAt: rejectedLog?.actedAt ?? null,
    rejectionReason: rejectedLog?.note ?? null,
  };
}

