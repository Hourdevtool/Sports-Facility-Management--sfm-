import type { tb_facilties } from "@/db/schema/facilities";

export type FacilityRecord = typeof tb_facilties.$inferSelect;

export type FacilityStatus = "open" | "maintenance";

export type FacilityFilterStatus = "all" | FacilityStatus;

export interface FacilityStaffMemberDTO {
  readonly id: string;
  readonly fullName: string;
  readonly username: string;
  readonly phoneNumber?: string;
}

export interface FacilityItemDTO {
  readonly id: number;
  readonly name: string;
  readonly sportType: string;
  readonly maxPlayers: number;
  readonly openTime: string;
  readonly closeTime: string;
  readonly status: FacilityStatus;
  readonly imageUrl: string | null;
  readonly staffId: string | null;
  readonly staffName: string | null;
  readonly staffStatus: "active" | "suspended" | null;
  readonly updatedAt: string | null;
}

export interface FacilityFormValues {
  readonly name: string;
  readonly sportType: string;
  readonly maxPlayers: number;
  readonly openTime: string;
  readonly closeTime: string;
  readonly status: FacilityStatus;
  readonly imageUrl: string | null;
  readonly imageFile?: File | null;
  readonly staffId: string | null;
}

export interface UpsertFacilityInput {
  readonly name: string;
  readonly sportType: string;
  readonly maxPlayers: number;
  readonly openTime: string;
  readonly closeTime: string;
  readonly status: FacilityStatus;
  readonly imageUrl: string | null;
  readonly staffId: string | null;
}
