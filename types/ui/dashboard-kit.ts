import type * as React from "react";

export type TrendDirection = "up" | "down" | "flat";

export type SemanticTone =
  | "brand"
  | "navy"
  | "success"
  | "warning"
  | "danger"
  | "neutral";

export interface BentoCardProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly headerAction?: React.ReactNode;
  readonly href?: string;
  readonly linkAriaLabel?: string;
  readonly className?: string;
  readonly contentClassName?: string;
  readonly children: React.ReactNode;
}

export interface KpiStripItem {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly unit?: string;
  readonly trend: TrendDirection;
  readonly deltaLabel: string;
  readonly comparisonLabel: string;
  readonly tone: SemanticTone;
  readonly icon?: React.ReactNode;
  readonly tooltipText?: string;
}

export interface KpiMetricStripProps {
  readonly items: readonly KpiStripItem[];
  readonly ariaLabel?: string;
  readonly compactMobile?: boolean;
  readonly className?: string;
}

export interface HatchedBreakdownItem {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly formattedValue: string;
  readonly sharePercent: number;
  readonly deltaLabel?: string;
  readonly deltaTrend?: TrendDirection;
  readonly tone?: SemanticTone;
  readonly detailText?: string;
}

export interface HatchedBreakdownChartProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly href?: string;
  readonly items: readonly HatchedBreakdownItem[];
  readonly emptyText?: string;
  readonly className?: string;
}

export interface StepTrendSeries {
  readonly key: string;
  readonly label: string;
  readonly color: string;
  readonly defaultVisible?: boolean;
}

export interface StepTrendPoint {
  readonly label: string;
  readonly values: Readonly<Record<string, number>>;
}

export interface StepTrendChartProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly href?: string;
  readonly series: readonly StepTrendSeries[];
  readonly data: readonly StepTrendPoint[];
  readonly valueUnit?: string;
  readonly formatValue?: (value: number) => string;
  readonly className?: string;
}

export interface HorizontalBarItem {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly formattedValue: string;
  readonly maxValue?: number;
  readonly deltaBadge?: string;
  readonly highlighted?: boolean;
  readonly icon?: React.ReactNode;
  readonly detailText?: string;
}

export interface HorizontalHighlightBarChartProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly href?: string;
  readonly items: readonly HorizontalBarItem[];
  readonly valueUnit?: string;
  readonly maxScale?: number;
  readonly className?: string;
}

export interface HeatmapCell {
  readonly dayIndex: number;
  readonly dayLabel: string;
  readonly level: 0 | 1 | 2;
  readonly count: number;
  readonly summaryText?: string;
}

export interface HeatmapRow {
  readonly timeLabel: string;
  readonly cells: readonly HeatmapCell[];
}

export interface HeatmapRatioSegment {
  readonly id: string;
  readonly label: string;
  readonly percent: number;
  readonly tone: "brand" | "navy" | "gold" | "muted";
}

export interface ActivityHeatmapCardProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly href?: string;
  readonly dayLabels: readonly string[];
  readonly rows: readonly HeatmapRow[];
  readonly ratioSegments: readonly HeatmapRatioSegment[];
  readonly legendLabels?: readonly [string, string, string];
  readonly insightText?: string;
  readonly className?: string;
}

export interface RadialGaugeSubMetric {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly maxValue: number;
  readonly formattedValue: string;
  readonly tone: SemanticTone;
}

export interface RadialArcGaugeProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly href?: string;
  readonly score: number;
  readonly maxScore?: number;
  readonly scoreLabel: string;
  readonly caption: string;
  readonly tone?: SemanticTone;
  readonly subMetrics: readonly RadialGaugeSubMetric[];
  readonly footnote?: string;
  readonly className?: string;
}

export type SparklineTone = "success" | "warning" | "danger" | "brand";

export interface MiniSparklineProps {
  readonly data: readonly number[];
  readonly tone?: SparklineTone;
  readonly ariaLabel?: string;
  readonly className?: string;
}

export interface InsightTableColumn {
  readonly key: string;
  readonly label: string;
  readonly align?: "left" | "right" | "center";
  readonly sortable?: boolean;
  readonly hideOnMobile?: boolean;
}

export interface InsightTableRow {
  readonly id: string;
  readonly title: string;
  readonly categoryLabel: string;
  readonly categoryTone?: SemanticTone;
  readonly categoryIcon?: React.ReactNode;
  readonly cells: Readonly<Record<string, string>>;
  readonly sortValues?: Readonly<Record<string, number | string>>;
  readonly sparkline: readonly number[];
  readonly sparklineTone: SparklineTone;
  readonly insightText: string;
  readonly insightTone?: SemanticTone;
  readonly detailHref?: string;
  readonly detailLinkLabel?: string;
  readonly defaultExpanded?: boolean;
}

export interface ExpandableInsightTableProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly href?: string;
  readonly columns: readonly InsightTableColumn[];
  readonly rows: readonly InsightTableRow[];
  readonly searchPlaceholder?: string;
  readonly selectable?: boolean;
  readonly emptyText?: string;
  readonly className?: string;
}

export type GoalFolderTone = "success" | "warning" | "danger";

export interface GoalFolderItem {
  readonly id: string;
  readonly label: string;
  readonly percent: number;
  readonly tone: GoalFolderTone;
  readonly countLabel?: string;
}

export interface GoalTargetProgressItem {
  readonly id: string;
  readonly title: string;
  readonly currentLabel: string;
  readonly targetLabel: string;
  readonly percent: number;
  readonly tone?: SemanticTone;
  readonly icon?: React.ReactNode;
}

export interface GoalTrackingCardProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly href?: string;
  readonly folders: readonly [GoalFolderItem, GoalFolderItem, GoalFolderItem];
  readonly targets: readonly GoalTargetProgressItem[];
  readonly className?: string;
}
