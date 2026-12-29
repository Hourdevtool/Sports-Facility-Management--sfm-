export type RepairSeverity = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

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