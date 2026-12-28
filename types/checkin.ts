import type { StatusBadgeVariant } from "@/app/components/ui/StatusBadge";
import type { FacilityStatus } from "@/types/facility";

export type StaffBookingStatus =
  | "pending"
  | "checked_in"
  | "cancelled";

export type StaffBookingFilterStatus = "all" | StaffBookingStatus;

export type BookingSourceType = "advance" | "onsite";

export type BookingUsageType = "individual" | "group";

export interface FacilityTimeSlotOption {
  readonly timeSlotId: number;
  readonly openTime: string;
  readonly closeTime: string;
  readonly label: string;
  readonly isActive: boolean;
}

export interface StaffAssignedFacility {
  readonly facilityId: number;
  readonly facilityCode: string;
  readonly facilityName: string;
  readonly sportType: string;
  readonly maxPlayers: number;
  readonly facilityStatus: FacilityStatus;
  readonly checkinGraceMinutes: number;
  readonly timeSlots: readonly FacilityTimeSlotOption[];
}

export interface StaffOperatorInfo {
  readonly staffId: string;
  readonly fullName: string;
  readonly username: string;
}

export interface StaffBookingItem {
  readonly bookingId: number;
  readonly facilityId: number;
  readonly timeSlotId: number;
  readonly bookingCode: string;
  readonly bookerName: string;
  readonly bookerPhone: string;
  readonly usageType: BookingUsageType;
  readonly playerCount: number;
  readonly slotLabel: string;
  readonly openTime: string;
  readonly closeTime: string;
  readonly status: StaffBookingStatus;
  readonly sourceType: BookingSourceType;
  readonly bookedAt: string;
  readonly checkedInAt: string | null;
  readonly note: string | null;
}

export type StaffCheckinVerificationResult =
  | {
      readonly kind: "matched";
      readonly query: string;
      readonly booking: StaffBookingItem;
    }
  | {
      readonly kind: "other_facility";
      readonly query: string;
      readonly otherFacilityName: string;
    }
  | {
      readonly kind: "not_found";
      readonly query: string;
    };

export type BookableUserRole = "user" | "coach";

export interface BookableUserOptionDTO {
  readonly userId: string;
  readonly fullName: string;
  readonly username: string;
  readonly phoneNumber: string;
  readonly role: BookableUserRole;
}

export interface OnsiteRegistrationInput {
  readonly timeSlotId: number;
  readonly userId: string;
  readonly usageType: BookingUsageType;
  readonly playerCount: number;
  readonly checkinTime: string;
}

export interface OnsiteFormDraft {
  readonly facilityId: number;
  readonly timeSlotId: number;
  readonly selectedUser: BookableUserOptionDTO | null;
  readonly usageType: BookingUsageType;
  readonly playerCount: string;
  readonly checkinTime: string;
}

export interface SlotCapacitySummary {
  readonly timeSlotId: number;
  readonly activeBookingsCount: number;
  readonly usedPlayers: number;
  readonly remainingPlayers: number;
  readonly maxPlayers: number;
  readonly occupancyPercent: number;
}

export interface StaffBookingStatusMeta {
  readonly label: string;
  readonly badgeVariant: StatusBadgeVariant;
}

export interface StaffCheckinKpiSummary {
  readonly totalBookings: number;
  readonly checkedInCount: number;
  readonly checkedInPercent: number;
  readonly onsiteCount: number;
  readonly cancelledCount: number;
  readonly pendingCount: number;
}

export interface StaffCheckinDashboardDTO {
  readonly staff: StaffOperatorInfo;
  readonly facility: StaffAssignedFacility;
  readonly bookings: readonly StaffBookingItem[];
}

export interface UpdateBookingStatusInput {
  readonly status: StaffBookingStatus;
}

export interface UpdateBookingStatusResultDTO {
  readonly bookingId: number;
  readonly status: StaffBookingStatus;
}