"use client";

import * as React from "react";

import { DashboardHeader } from "@/app/components/dashboard/DashboardHeader";
import { DashboardIcon } from "@/app/components/dashboard/DashboardIcon";
import {
  ActivityHeatmapCard,
  ExpandableInsightTable,
  GoalTrackingCard,
  HorizontalHighlightBarChart,
  KpiMetricStrip,
  RadialArcGaugeCard,
  StepTrendChart,
} from "@/app/components/dashboard/kit";
import { TooltipProvider } from "@/app/components/ui/tooltip";
import { formatThaiCurrency } from "@/lib/dashboard/formatters";
import type {
  DashboardTimeRange,
  RoleDashboardBundle,
  RoleDashboardData,
} from "@/types/dashboard";
import type {
  GoalTargetProgressItem,
  HorizontalBarItem,
  InsightTableRow,
  KpiStripItem,
} from "@/types/ui/dashboard-kit";

export interface DashboardAnalyticsWorkspaceProps {
  readonly bundle: RoleDashboardBundle;
  readonly userFullName?: string;
  readonly initialError?: string | null;
}

function mapKpiItems(data: RoleDashboardData): readonly KpiStripItem[] {
  return data.kpis.map((item) => ({
    ...item,
    icon: item.icon ? (
      <DashboardIcon name={item.icon} className="size-4" />
    ) : undefined,
  }));
}

function mapHorizontalBarItems(
  items: readonly (Omit<HorizontalBarItem, "icon"> & {
    readonly icon?: RoleDashboardData["kpis"][number]["icon"];
  })[]
): readonly HorizontalBarItem[] {
  return items.map((item) => ({
    ...item,
    icon: item.icon ? (
      <DashboardIcon name={item.icon} className="size-4" />
    ) : undefined,
  }));
}

function mapInsightRows(
  rows: RoleDashboardData["insightTable"]["rows"]
): readonly InsightTableRow[] {
  return rows.map((row) => ({
    ...row,
    categoryIcon: row.categoryIcon ? (
      <DashboardIcon name={row.categoryIcon} className="size-3.5" />
    ) : undefined,
  }));
}

function mapGoalTargets(
  targets: RoleDashboardData["goalTracking"]["targets"]
): readonly GoalTargetProgressItem[] {
  return targets.map((target) => ({
    ...target,
    icon: target.icon ? (
      <DashboardIcon name={target.icon} className="size-4" />
    ) : undefined,
  }));
}

function renderRoleChartsRow(currentData: RoleDashboardData) {
  switch (currentData.role) {
    case "admin": {
      const utilizationItems = mapHorizontalBarItems(
        currentData.facilityUtilization.items
      );

      return (
        <section
          aria-label="กราฟวิเคราะห์งบประมาณและการใช้งานสนาม"
          className="grid grid-cols-1 gap-5 xl:grid-cols-[7fr_3fr]"
        >
          <StepTrendChart
            title={currentData.cashflowTrend.title}
            subtitle={currentData.cashflowTrend.subtitle}
            href={currentData.cashflowTrend.href}
            series={currentData.cashflowTrend.series}
            data={currentData.cashflowTrend.data}
            valueUnit={currentData.cashflowTrend.valueUnit}
            formatValue={formatThaiCurrency}
          />

          <HorizontalHighlightBarChart
            title={currentData.facilityUtilization.title}
            subtitle={currentData.facilityUtilization.subtitle}
            href={currentData.facilityUtilization.href}
            items={utilizationItems}
            valueUnit={currentData.facilityUtilization.valueUnit}
            maxScale={100}
          />
        </section>
      );
    }

    case "staff": {
      const courtItems = mapHorizontalBarItems(currentData.courtUsage.items);

      return (
        <section
          aria-label="กราฟวิเคราะห์การเช็กอินและความหนาแน่นสนาม"
          className="grid grid-cols-1 gap-5 xl:grid-cols-[7fr_3fr]"
        >
          <ActivityHeatmapCard
            title={currentData.activityHeatmap.title}
            subtitle={currentData.activityHeatmap.subtitle}
            href={currentData.activityHeatmap.href}
            dayLabels={currentData.activityHeatmap.dayLabels}
            rows={currentData.activityHeatmap.rows}
            ratioSegments={currentData.activityHeatmap.ratioSegments}
            legendLabels={currentData.activityHeatmap.legendLabels}
            insightText={currentData.activityHeatmap.insightText}
          />

          <HorizontalHighlightBarChart
            title={currentData.courtUsage.title}
            subtitle={currentData.courtUsage.subtitle}
            href={currentData.courtUsage.href}
            items={courtItems}
            valueUnit={currentData.courtUsage.valueUnit}
          />
        </section>
      );
    }

    case "coach": {
      const squadItems = mapHorizontalBarItems(
        currentData.squadComparison.items
      );

      return (
        <section
          aria-label="กราฟวิเคราะห์การฝึกซ้อมและความพร้อมทีม"
          className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-12"
        >
          <StepTrendChart
            title={currentData.attendanceTrend.title}
            subtitle={currentData.attendanceTrend.subtitle}
            href={currentData.attendanceTrend.href}
            series={currentData.attendanceTrend.series}
            data={currentData.attendanceTrend.data}
            valueUnit={currentData.attendanceTrend.valueUnit}
            className="xl:col-span-4"
          />

          <RadialArcGaugeCard
            title={currentData.readinessGauge.title}
            subtitle={currentData.readinessGauge.subtitle}
            href={currentData.readinessGauge.href}
            score={currentData.readinessGauge.score}
            maxScore={currentData.readinessGauge.maxScore}
            scoreLabel={currentData.readinessGauge.scoreLabel}
            caption={currentData.readinessGauge.caption}
            tone={currentData.readinessGauge.tone}
            subMetrics={currentData.readinessGauge.subMetrics}
            footnote={currentData.readinessGauge.footnote}
            className="xl:col-span-4"
          />

          <HorizontalHighlightBarChart
            title={currentData.squadComparison.title}
            subtitle={currentData.squadComparison.subtitle}
            href={currentData.squadComparison.href}
            items={squadItems}
            valueUnit={currentData.squadComparison.valueUnit}
            maxScale={100}
            className="lg:col-span-2 xl:col-span-4"
          />
        </section>
      );
    }
  }
}

export function DashboardAnalyticsWorkspace({
  bundle,
  userFullName,
  initialError,
}: DashboardAnalyticsWorkspaceProps) {
  // พื้นที่ทำงานหลักสำหรับแดชบอร์ดวิเคราะห์ข้อมูลแบบ 3 แถว รองรับการสลับช่วงเวลาแยกตามบทบาท
  const [selectedRange, setSelectedRange] = React.useState<DashboardTimeRange>(
    bundle.defaultRange
  );

  const currentData = bundle.byRange[selectedRange];

  const kpiItems = React.useMemo(
    () => mapKpiItems(currentData),
    [currentData]
  );

  const insightRows = React.useMemo(
    () => mapInsightRows(currentData.insightTable.rows),
    [currentData.insightTable.rows]
  );

  const goalTargets = React.useMemo(
    () => mapGoalTargets(currentData.goalTracking.targets),
    [currentData.goalTracking.targets]
  );

  return (
    <TooltipProvider delay={150}>
      <main
        id="dashboard-main"
        tabIndex={-1}
        className="min-h-full bg-slate-50/50 focus:outline-none"
      >
        <div className="mx-auto w-full max-w-[1440px] space-y-5 px-4 py-6 sm:px-8 sm:py-8 lg:px-10">
          <DashboardHeader
            role={currentData.role}
            roleLabel={currentData.roleLabel}
            pageTitle={currentData.pageTitle}
            subtitle={currentData.subtitle}
            dateLabel={currentData.dateLabel}
            userFullName={userFullName}
            timeRange={selectedRange}
            timeRangeOptions={bundle.timeRangeOptions}
            onTimeRangeChange={setSelectedRange}
            errorMessage={initialError ?? undefined}
          />

          {/* Row 1: Unified 4-metric KPI strip */}
          <KpiMetricStrip items={kpiItems} />

          {/* Row 2: Role-specific analytical visualizations (70/30 for admin & staff, 3-col for coach) */}
          {renderRoleChartsRow(currentData)}

          {/* Row 3: Expandable insight table (70%) + 3-folder goal tracking (30%) */}
          <section
            aria-label="ตารางวิเคราะห์เชิงลึกและติดตามเป้าหมาย"
            className="grid grid-cols-1 gap-5 xl:grid-cols-[7fr_3fr]"
          >
            <ExpandableInsightTable
              title={currentData.insightTable.title}
              subtitle={currentData.insightTable.subtitle}
              href={currentData.insightTable.href}
              searchPlaceholder={currentData.insightTable.searchPlaceholder}
              columns={currentData.insightTable.columns}
              rows={insightRows}
            />

            <GoalTrackingCard
              title={currentData.goalTracking.title}
              subtitle={currentData.goalTracking.subtitle}
              href={currentData.goalTracking.href}
              folders={currentData.goalTracking.folders}
              targets={goalTargets}
            />
          </section>
        </div>
      </main>
    </TooltipProvider>
  );
}
