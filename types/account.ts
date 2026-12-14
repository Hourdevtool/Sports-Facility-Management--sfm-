import type { tb_users } from "@/db/schema/users";

export type AccountUserRecord = typeof tb_users.$inferSelect;

export type ManagedAccountRole = "coach" | "staff" | "admin";

export const COMMITTEE_POSITIONS = [
  "ประธาน",
  "รองประธาน",
  "เหรัญญิก",
] as const;

export type CommitteePosition = (typeof COMMITTEE_POSITIONS)[number];

export type AccountStatus = "active" | "suspended";

export type AccountFilterStatus = "all" | AccountStatus;

export type AccountSortOption = "newest" | "name_asc" | "name_desc";

export interface FacilityOptionDTO {
  readonly id: number;
  readonly name: string;
  readonly sportType: string;
  readonly status: "open" | "maintenance";
  readonly assignedStaffId: string | null;
}

export interface AccountItemDTO {
  readonly id: string;
  readonly username: string;
  readonly fullName: string;
  readonly phoneNumber: string;
  readonly status: AccountStatus;
  readonly role: ManagedAccountRole;
  readonly committeePosition?: CommitteePosition | null;
  readonly createdAt: string;
}

export interface CreateAccountInput {
  readonly fullName: string;
  readonly phoneNumber: string;
  readonly username: string;
  readonly committeePosition?: CommitteePosition;
}

export interface UpdateAccountInput {
  readonly id: string;
  readonly fullName: string;
  readonly phoneNumber: string;
  readonly username: string;
  readonly committeePosition?: CommitteePosition;
  readonly newPassword?: string;
}

export interface CsvImportRowPreview {
  readonly lineNumber: number;
  readonly fullName: string;
  readonly phoneNumber: string;
  readonly username: string;
  readonly committeePosition?: CommitteePosition;
  readonly error: string | null;
}

export interface AccountWorkspaceConfig {
  readonly role: ManagedAccountRole;
  readonly pageTitle: string;
  readonly pageSubtitle: string;
  readonly entitySingular: string;
  readonly listTitle: string;
  readonly searchPlaceholder: string;
  readonly addPanelTitle: string;
  readonly editPanelTitle: string;
  readonly submitCreateLabel: string;
  readonly suspendImpactNote: string;
  readonly csvTemplateFileName: string;
  readonly csvSampleRows: ReadonlyArray<readonly string[]>;
  readonly enableFacilityAssignment?: boolean;
  readonly enableCommitteePosition?: boolean;
}
