import type { CommitteePosition } from "@/types/account";
import type { UserRole } from "@/types/auth";
import type { BudgetRequestStatus, RepairSeverity } from "@/types/report";

/** ขั้นตอนการอนุมัติที่บันทึกในตาราง tb_budget_request_approvals */
export type BudgetApprovalStepType =
  | "TREASURER_CHECK"
  | "PRESIDENT_APPROVE"
  | "CO_APPROVER";

/** ผลการพิจารณาในแต่ละขั้นตอนของตาราง tb_budget_request_approvals */
export type BudgetApprovalDecision = "PENDING" | "APPROVED" | "REJECTED";

/** ข้อมูลประวัติการตรวจงบ/ลงนามอนุมัติแต่ละรายการ (รองรับหลายคนและหลายรอบ) */
export interface BudgetApprovalLogDTO {
  readonly approvalId: number;
  readonly requestId: number;
  readonly roundNo: number;
  readonly stepType: BudgetApprovalStepType;
  readonly stepOrder: number;
  readonly assignedUserId: string | null;
  readonly assignedUserName: string | null;
  readonly assignedUserPosition: CommitteePosition | null;
  readonly actedBy: string | null;
  readonly actedByName: string | null;
  readonly actedByPosition: CommitteePosition | null;
  readonly decision: BudgetApprovalDecision;
  readonly note: string | null;
  readonly actedAt: string | null;
  readonly createdAt: string;
}

export interface BudgetRequestItemDTO {
  readonly itemId: number;
  readonly requestId: number;
  readonly itemName: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly totalPrice: number;
}

export interface BudgetRequestDTO {
  readonly requestId: number;
  readonly budgetId: number;
  readonly fiscalYear: string;
  readonly requesterId: string;
  readonly requesterName: string;
  readonly requesterRole: UserRole;
  readonly title: string;
  readonly totalEstimatedAmount: number;
  readonly status: BudgetRequestStatus;
  /** รอบการพิจารณาปัจจุบัน (เพิ่มขึ้นเมื่อถูกตีกลับแล้วแก้ไขส่งใหม่) */
  readonly currentRound: number;
  readonly actualPaidAmount: number | null;
  readonly approvedDate: string | null;
  readonly createdAt: string;
  readonly docsUrl: string | null;
  readonly linkedRepairId: number | null;
  readonly items: readonly BudgetRequestItemDTO[];
  /** ประวัติการตรวจงบและลงนามอนุมัติทั้งหมด (ครบทุกรอบ เรียงตามลำดับ) */
  readonly approvalLogs: readonly BudgetApprovalLogDTO[];
  /** รายชื่อผู้ร่วมอนุมัติในรอบปัจจุบัน (รองรับกี่คนก็ได้) */
  readonly coApprovers: readonly BudgetApprovalLogDTO[];
  /** ฟิลด์สรุปจากรอบปัจจุบัน (คำนวณจาก approvalLogs เพื่อความสะดวกในการแสดงผล) */
  readonly treasurerCheckedBy: string | null;
  readonly treasurerCheckedByName: string | null;
  readonly treasurerCheckedAt: string | null;
  readonly treasurerNote: string | null;
  readonly approvedBy: string | null;
  readonly approvedByName: string | null;
  readonly presidentApprovedAt: string | null;
  readonly coApproverId: string | null;
  readonly coApproverName: string | null;
  readonly coApprovedBy: string | null;
  readonly coApprovedByName: string | null;
  readonly coApprovedAt: string | null;
  readonly resolutionRef: string | null;
  readonly approvalDocsUrl: string | null;
  readonly rejectedBy: string | null;
  readonly rejectedByName: string | null;
  readonly rejectedAt: string | null;
  readonly rejectionReason: string | null;
}

export interface ActiveBudgetSummaryDTO {
  readonly budgetId: number;
  readonly year: string;
  readonly allocatedAmount: number;
  readonly remainingAmount: number;
}

export interface BudgetRequestSummaryDTO {
  readonly total: number;
  readonly pending: number;
  readonly approved: number;
  readonly rejected: number;
  readonly totalEstimatedAmount: number;
  readonly approvedAmount: number;
}

export interface BudgetRequestListDTO {
  readonly activeBudget: ActiveBudgetSummaryDTO | null;
  readonly summary: BudgetRequestSummaryDTO;
  readonly items: readonly BudgetRequestDTO[];
}

export interface BudgetRequestItemInput {
  readonly itemName: string;
  readonly quantity: number;
  readonly unitPrice: number;
}

export interface SaveBudgetRequestInput {
  readonly title: string;
  readonly repairId?: number | null;
  readonly severityLevel?: RepairSeverity | null;
  readonly items: readonly BudgetRequestItemInput[];
}
