import type { StaffBookingStatus } from "@/types/checkin";
import type { FacilityItemDTO } from "@/types/facility";

export type DayOccupancyTone = "closed" | "full" | "booked" | "available";

export interface StaffFacilityBookingSummaryDTO {
  readonly bookingId: number;
  readonly bookingCode: string;
  readonly timeId: number;
  readonly openTime: string;
  readonly closeTime: string;
  readonly userName: string;
  readonly userPhone: string;
  readonly headcount: number;
  readonly bookingType: "individual" | "group";
  readonly status: StaffBookingStatus;
  readonly bookingDateIso: string;
  readonly checkinTimeIso: string | null;
}

export interface StaffCalendarSlotStatDTO {
  readonly timeId: number;
  readonly openTime: string;
  readonly closeTime: string;
  readonly isActive: boolean;
  readonly activeBookingCount: number;
  readonly activeHeadcount: number;
  readonly checkedInCount: number;
  readonly pendingCount: number;
}

export interface StaffCalendarDaySummaryDTO {
  readonly dateKey: string;
  readonly totalBookings: number;
  readonly activeBookings: number;
  readonly totalHeadcount: number;
  readonly slotStats: readonly StaffCalendarSlotStatDTO[];
  readonly bookings: readonly StaffFacilityBookingSummaryDTO[];
}

export interface StaffFacilityActiveImpactDTO {
  readonly todayBookings: number;
  readonly todayHeadcount: number;
  readonly upcomingBookings: number;
}

export interface StaffFacilityMonthScheduleDTO {
  readonly month: string;
  readonly facility: FacilityItemDTO;
  readonly days: Readonly<Record<string, StaffCalendarDaySummaryDTO>>;
  readonly activeImpact: StaffFacilityActiveImpactDTO;
}

export interface StaffFacilityBootstrapDTO {
  readonly facilities: readonly FacilityItemDTO[];
  readonly selectedFacilityId: number;
  readonly monthSchedule: StaffFacilityMonthScheduleDTO;
  readonly existingSportTypes: readonly string[];
  readonly canSwitchFacility: boolean;
}
