import type { UserRole } from "@/types/auth";
import type { BudgetRequestStatus, RepairSeverity } from "@/types/report";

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
  readonly actualPaidAmount: number | null;
  readonly approvedDate: string | null;
  readonly createdAt: string;
  readonly docsUrl: string | null;
  readonly linkedRepairId: number | null;
  readonly items: readonly BudgetRequestItemDTO[];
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
