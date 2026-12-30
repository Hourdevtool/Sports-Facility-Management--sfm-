export type RepairSeverity = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type RepairStatus =
  | "REPORTED"
  | "PENDING_APPROVAL"
  | "IN_PROGRESS"
  | "COMPLETED";

export type BudgetRequestStatus =
  | "PENDING"
  | "TREASURER_VERIFIED"
  | "PENDING_CO_APPROVAL"
  | "APPROVED"
  | "REJECTED";

export interface CreateRepairInput {
  readonly facilityId: number;
  readonly title: string;
  readonly description: string;
  readonly severityLevel?: RepairSeverity;
  readonly imageUrl?: string | null;
  readonly confirmAnonymous?: boolean;
}

export interface CreatedRepairDTO {
  readonly repair_id: number;
  readonly facility_id: number;
  readonly title: string;
  readonly status: string;
  readonly is_anonymous: boolean;
  readonly created_at: Date;
}

export interface StaffRepairItemDTO {
  readonly repairId: number;
  readonly facilityId: number;
  readonly facilityName: string;
  readonly sportType: string;
  readonly title: string;
  readonly description: string;
  readonly severityLevel: RepairSeverity;
  readonly status: RepairStatus;
  readonly actualCost: number;
  readonly imageUrl: string | null;
  readonly completionDocsUrl: string | null;
  readonly completionNote: string | null;
  readonly reporterName: string | null;
  readonly budgetRequestId: number | null;
  readonly budgetRequestStatus: BudgetRequestStatus | null;
  readonly estimatedAmount: number | null;
  readonly budgetApprovedDate: string | null;
  readonly createdAt: string;
  readonly completedAt: string | null;
}

export interface StaffMaintenanceSummaryDTO {
  readonly total: number;
  readonly reported: number;
  readonly pendingApproval: number;
  readonly inProgress: number;
  readonly completed: number;
}

export interface StaffMaintenanceListDTO {
  readonly facilityName: string | null;
  readonly summary: StaffMaintenanceSummaryDTO;
  readonly items: readonly StaffRepairItemDTO[];
}

export interface AssessStaffRepairInput {
  readonly action: "assess_and_request_budget";
  readonly severityLevel: RepairSeverity;
  readonly estimatedAmount: number;
}

export interface CompleteStaffRepairInput {
  readonly action: "complete_repair";
  readonly actualCost: number;
  readonly completionDocsUrl?: string | null;
  readonly completionNote?: string | null;
}