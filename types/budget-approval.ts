import type { CommitteePosition } from "@/types/account";
import type { BudgetRequestDTO } from "@/types/budget-request";

export type ApprovalTierNumber = 1 | 2 | 3 | 4;

export interface ApprovalTierRule {
  readonly tier: ApprovalTierNumber;
  readonly tierLabel: string;
  readonly shortTierLabel: string;
  readonly rangeLabel: string;
  readonly preCheck: string;
  readonly approver: string;
  readonly requiredEvidence: string;
  readonly requiresCoApprover: boolean;
  readonly requiresResolutionRef: boolean;
  readonly slaHours: number | null;
}

export type Tier1SlaState = "ok" | "warning" | "overdue";

export interface Tier1SlaStatus {
  readonly state: Tier1SlaState;
  readonly hoursElapsed: number;
  readonly hoursRemaining: number;
  readonly label: string;
  readonly isUrgent: boolean;
}

export type ReceiptDeadlineState =
  | "submitted"
  | "pending"
  | "due_soon"
  | "overdue";

export interface ReceiptDeadlineStatus {
  readonly state: ReceiptDeadlineState;
  readonly deadlineLabel: string | null;
  readonly daysRemaining: number | null;
  readonly label: string;
}

export interface CommitteeActorDTO {
  readonly userId: string;
  readonly fullName: string;
  readonly position: CommitteePosition | null;
}

export interface EligibleCoApproverDTO {
  readonly userId: string;
  readonly fullName: string;
  readonly position: CommitteePosition;
}

export interface BudgetApprovalHealthDTO {
  readonly budgetId: number;
  readonly fiscalYear: string;
  readonly allocatedAmount: number;
  readonly remainingAmount: number;
  readonly committedPendingDisbursement: number;
  readonly effectiveAvailableAmount: number;
  readonly usedDisbursedAmount: number;
  readonly trancheCount: number;
}

export interface BudgetApprovalSummaryDTO {
  readonly totalVisible: number;
  readonly pendingTreasurer: number;
  readonly tier1SlaUrgent: number;
  readonly pendingPresident: number;
  readonly pendingCoApproval: number;
  readonly assignedToMeCoApproval: number;
  readonly approved: number;
  readonly rejected: number;
  readonly awaitingReceipt: number;
  readonly overdueReceipt: number;
  readonly approvedTotalAmount: number;
  readonly pendingActionAmount: number;
}

export interface BudgetApprovalItemDTO extends BudgetRequestDTO {
  readonly linkedRepairTitle: string | null;
  readonly linkedFacilityName: string | null;
  readonly linkedRepairCompletionDocsUrl: string | null;
}

export interface BudgetApprovalWorkspaceDTO {
  readonly serverTimeMs: number;
  readonly actor: CommitteeActorDTO;
  readonly budgetHealth: BudgetApprovalHealthDTO | null;
  readonly summary: BudgetApprovalSummaryDTO;
  readonly eligibleCoApprovers: readonly EligibleCoApproverDTO[];
  readonly items: readonly BudgetApprovalItemDTO[];
}

export interface BudgetApprovalDetailDTO {
  readonly serverTimeMs: number;
  readonly actor: CommitteeActorDTO;
  readonly budgetHealth: BudgetApprovalHealthDTO | null;
  readonly otherCommittedAmount: number;
  readonly effectiveAvailableForRequest: number;
  readonly eligibleCoApprovers: readonly EligibleCoApproverDTO[];
  readonly request: BudgetApprovalItemDTO;
}

export type BudgetApprovalActionInput =
  | {
      readonly action: "treasurer_verify";
      readonly treasurerNote?: string | null;
    }
  | {
      readonly action: "president_approve";
      /** รองรับระบุผู้ร่วมอนุมัติหลายคน (1 คนขึ้นไป) สำหรับวงเงินระดับ 3 */
      readonly coApproverIds?: readonly string[] | null;
      /** ฟิลด์เดิมสำหรับความเข้ากันได้ย้อนหลัง (กรณีส่งผู้ร่วมอนุมัติคนเดียว) */
      readonly coApproverId?: string | null;
      readonly resolutionRef?: string | null;
      readonly approvalDocsUrl?: string | null;
    }
  | {
      readonly action: "co_approve";
      readonly approvalDocsUrl?: string | null;
    }
  | {
      readonly action: "reject";
      readonly rejectionReason: string;
    };
