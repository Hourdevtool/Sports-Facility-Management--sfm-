import type { tb_facilities_time, tb_facilties } from "@/db/schema/facilities";

export type FacilityRecord = typeof tb_facilties.$inferSelect;
export type FacilityTimeRecord = typeof tb_facilities_time.$inferSelect;

export type FacilityStatus = "open" | "maintenance";

export type FacilityFilterStatus = "all" | FacilityStatus;

export interface FacilityStaffMemberDTO {
  readonly id: string;
  readonly fullName: string;
  readonly username: string;
  readonly phoneNumber?: string;
}

export interface FacilityTimeSlotDTO {
  readonly id: number;
  readonly openTime: string;
  readonly closeTime: string;
  readonly isActive: boolean;
  readonly hasBookings: boolean;
}

export interface FacilityTimeSlotInput {
  readonly id?: number | null;
  readonly openTime: string;
  readonly closeTime: string;
  readonly isActive: boolean;
}

export interface FacilityItemDTO {
  readonly id: number;
  readonly name: string;
  readonly sportType: string;
  readonly maxPlayers: number;
  readonly timeSlots: readonly FacilityTimeSlotDTO[];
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
  readonly timeSlots: readonly FacilityTimeSlotInput[];
  readonly status: FacilityStatus;
  readonly imageUrl: string | null;
  readonly imageFile?: File | null;
  readonly staffId: string | null;
}

export interface UpsertFacilityInput {
  readonly name: string;
  readonly sportType: string;
  readonly maxPlayers: number;
  readonly timeSlots: readonly FacilityTimeSlotInput[];
  readonly status: FacilityStatus;
  readonly imageUrl: string | null;
  readonly staffId: string | null;
}

export interface FacilityFormPermissions {
  readonly canEditBasicInfo: boolean;
  readonly canEditMaxPlayers: boolean;
  readonly canEditTimeSlots: boolean;
  readonly canToggleSlotStatus: boolean;
  readonly canEditStatus: boolean;
  readonly canEditMedia: boolean;
  readonly canAssignStaff: boolean;
}

export const DEFAULT_ADMIN_FACILITY_PERMISSIONS: FacilityFormPermissions = {
  canEditBasicInfo: true,
  canEditMaxPlayers: true,
  canEditTimeSlots: true,
  canToggleSlotStatus: true,
  canEditStatus: true,
  canEditMedia: true,
  canAssignStaff: true,
} as const;

export const DEFAULT_STAFF_FACILITY_PERMISSIONS: FacilityFormPermissions = {
  canEditBasicInfo: false,
  canEditMaxPlayers: true,
  canEditTimeSlots: true,
  canToggleSlotStatus: true,
  canEditStatus: true,
  canEditMedia: true,
  canAssignStaff: false,
} as const;


export interface PublicFacilityOptionDTO {
  readonly id: number;
  readonly name: string;
  readonly sportType: string;
  readonly status: FacilityStatus;
}