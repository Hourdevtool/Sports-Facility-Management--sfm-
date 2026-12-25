import type { UserRole } from "@/types/auth";
import type {
  GoalFolderItem,
  GoalTargetProgressItem,
  HatchedBreakdownItem,
  HeatmapRatioSegment,
  HeatmapRow,
  HorizontalBarItem,
  InsightTableColumn,
  InsightTableRow,
  KpiStripItem,
  RadialGaugeSubMetric,
  SemanticTone,
  StepTrendPoint,
  StepTrendSeries,
} from "@/types/ui/dashboard-kit";

export type DashboardRole = Exclude<UserRole, "user">;

export type DashboardTimeRange = "7d" | "30d" | "quarter";

export interface DashboardTimeRangeOption {
  readonly value: DashboardTimeRange;
  readonly label: string;
  readonly comparisonLabel: string;
}

export type DashboardBadgeVariant =
  | "default"
  | "primary"
  | "success"
  | "destructive"
  | "warning"
  | "outline";

export type DashboardIconKey =
  | "wallet"
  | "building"
  | "clipboard-check"
  | "megaphone"
  | "qr-code"
  | "wrench"
  | "calendar-clock"
  | "file-text"
  | "users"
  | "activity"
  | "target"
  | "shield-check"
  | "user-check"
  | "settings"
  | "trending-up"
  | "award"
  | "clock"
  | "check-circle"
  | "layers";

export interface DashboardHeaderAction {
  readonly label: string;
  readonly href: string;
  readonly icon: DashboardIconKey;
  readonly variant: "primary" | "secondary" | "outline";
}

export interface SerializableKpiItem extends Omit<KpiStripItem, "icon"> {
  readonly icon?: DashboardIconKey;
}

export interface SerializableHorizontalBarItem
  extends Omit<HorizontalBarItem, "icon"> {
  readonly icon?: DashboardIconKey;
}

export interface SerializableInsightRow
  extends Omit<InsightTableRow, "categoryIcon"> {
  readonly categoryIcon?: DashboardIconKey;
}

export interface SerializableGoalTargetItem
  extends Omit<GoalTargetProgressItem, "icon"> {
  readonly icon?: DashboardIconKey;
}

export interface DashboardInsightTableSection {
  readonly title: string;
  readonly subtitle: string;
  readonly href: string;
  readonly searchPlaceholder: string;
  readonly columns: readonly InsightTableColumn[];
  readonly rows: readonly SerializableInsightRow[];
}

export interface DashboardGoalTrackingSection {
  readonly title: string;
  readonly subtitle: string;
  readonly href: string;
  readonly folders: readonly [GoalFolderItem, GoalFolderItem, GoalFolderItem];
  readonly targets: readonly SerializableGoalTargetItem[];
}

export interface DashboardBaseData {
  readonly role: DashboardRole;
  readonly roleLabel: string;
  readonly pageTitle: string;
  readonly subtitle: string;
  readonly dateLabel: string;
  readonly timeRange: DashboardTimeRange;
  readonly headerActions: readonly DashboardHeaderAction[];
  readonly kpis: readonly SerializableKpiItem[];
  readonly insightTable: DashboardInsightTableSection;
  readonly goalTracking: DashboardGoalTrackingSection;
}

export interface AdminDashboardData extends DashboardBaseData {
  readonly role: "admin";
  readonly budgetBreakdown: {
    readonly title: string;
    readonly subtitle: string;
    readonly href: string;
    readonly items: readonly HatchedBreakdownItem[];
  };
  readonly cashflowTrend: {
    readonly title: string;
    readonly subtitle: string;
    readonly href: string;
    readonly valueUnit: string;
    readonly series: readonly StepTrendSeries[];
    readonly data: readonly StepTrendPoint[];
  };
  readonly facilityUtilization: {
    readonly title: string;
    readonly subtitle: string;
    readonly href: string;
    readonly valueUnit: string;
    readonly items: readonly SerializableHorizontalBarItem[];
  };
}

export interface StaffDashboardData extends DashboardBaseData {
  readonly role: "staff";
  readonly checkinFunnel: {
    readonly title: string;
    readonly subtitle: string;
    readonly href: string;
    readonly items: readonly HatchedBreakdownItem[];
  };
  readonly activityHeatmap: {
    readonly title: string;
    readonly subtitle: string;
    readonly href: string;
    readonly dayLabels: readonly string[];
    readonly rows: readonly HeatmapRow[];
    readonly ratioSegments: readonly HeatmapRatioSegment[];
    readonly legendLabels: readonly [string, string, string];
    readonly insightText: string;
  };
  readonly courtUsage: {
    readonly title: string;
    readonly subtitle: string;
    readonly href: string;
    readonly valueUnit: string;
    readonly items: readonly SerializableHorizontalBarItem[];
  };
}

export interface CoachDashboardData extends DashboardBaseData {
  readonly role: "coach";
  readonly attendanceTrend: {
    readonly title: string;
    readonly subtitle: string;
    readonly href: string;
    readonly valueUnit: string;
    readonly series: readonly StepTrendSeries[];
    readonly data: readonly StepTrendPoint[];
  };
  readonly readinessGauge: {
    readonly title: string;
    readonly subtitle: string;
    readonly href: string;
    readonly score: number;
    readonly maxScore: number;
    readonly scoreLabel: string;
    readonly caption: string;
    readonly tone: SemanticTone;
    readonly subMetrics: readonly RadialGaugeSubMetric[];
    readonly footnote: string;
  };
  readonly squadComparison: {
    readonly title: string;
    readonly subtitle: string;
    readonly href: string;
    readonly valueUnit: string;
    readonly items: readonly SerializableHorizontalBarItem[];
  };
}

export type RoleDashboardData =
  | AdminDashboardData
  | StaffDashboardData
  | CoachDashboardData;

export interface RoleDashboardBundle {
  readonly role: DashboardRole;
  readonly defaultRange: DashboardTimeRange;
  readonly timeRangeOptions: readonly DashboardTimeRangeOption[];
  readonly byRange: Readonly<Record<DashboardTimeRange, RoleDashboardData>>;
}
