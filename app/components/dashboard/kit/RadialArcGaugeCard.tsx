"use client";

import * as React from "react";
import { Info, TriangleAlert } from "lucide-react";
import { Cell, Pie, PieChart } from "recharts";

import { BentoCard } from "@/app/components/dashboard/kit/BentoCard";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/app/components/ui/chart";
import {
  Progress,
  ProgressIndicator,
  ProgressTrack,
} from "@/app/components/ui/progress";
import { cn } from "@/lib/utils";
import type {
  RadialArcGaugeProps,
  SemanticTone,
} from "@/types/ui/dashboard-kit";

const TOTAL_SEGMENTS = 20;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

function getToneHex(tone: SemanticTone): string {
  switch (tone) {
    case "navy":
      return "#262873";
    case "success":
      return "#059669";
    case "warning":
      return "#E5C100";
    case "danger":
      return "#991B1B";
    case "neutral":
      return "#475569";
    case "brand":
    default:
      return "#2563EB";
  }
}

function getProgressIndicatorClass(tone: SemanticTone): string {
  switch (tone) {
    case "success":
      return "bg-emerald-600";
    case "warning":
      return "bg-gold-500";
    case "danger":
      return "bg-red-700";
    case "navy":
      return "bg-navy-surface";
    case "neutral":
      return "bg-slate-600";
    case "brand":
    default:
      return "bg-brand-blue";
  }
}

export function RadialArcGaugeCard({
  title,
  subtitle,
  href,
  score,
  maxScore = 100,
  scoreLabel,
  caption,
  tone = "brand",
  subMetrics,
  footnote,
  className,
}: RadialArcGaugeProps) {
  const prefersReducedMotion = React.useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  const safeMax = Number.isFinite(maxScore) && maxScore > 0 ? maxScore : 100;
  const safeScore = Number.isFinite(score) ? score : 0;
  const clampedScore = Math.max(0, Math.min(safeMax, safeScore));
  const activeSegments = Math.round((clampedScore / safeMax) * TOTAL_SEGMENTS);
  const activeHex = getToneHex(tone);

  const gaugeData = React.useMemo(
    () =>
      Array.from({ length: TOTAL_SEGMENTS }, (_, index) => ({
        id: `seg-${index}`,
        name: caption,
        value: 1,
        active: index < activeSegments,
        fill: index < activeSegments ? activeHex : "#E2E8F0",
      })),
    [activeHex, activeSegments, caption]
  );

  const chartConfig = React.useMemo<ChartConfig>(
    () => ({
      value: {
        label: caption,
        color: activeHex,
      },
    }),
    [activeHex, caption]
  );

  const isWarningTone = tone === "warning" || tone === "danger";

  return (
    <BentoCard
      title={title}
      subtitle={subtitle}
      href={href}
      className={className}
    >
      <div className="flex flex-1 flex-col justify-between gap-4">
        <div className="relative flex items-center justify-center">
          <span className="sr-only">
            {caption}: {scoreLabel}
          </span>

          <ChartContainer
            config={chartConfig}
            className="h-[200px] w-full aspect-auto"
          >
            <PieChart>
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    hideLabel
                    formatter={() => (
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-600">{caption}</span>
                        <span className="font-primary font-bold text-slate-900 tabular-nums">
                          {scoreLabel}
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <Pie
                data={gaugeData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="72%"
                startAngle={195}
                endAngle={-15}
                innerRadius={64}
                outerRadius={84}
                paddingAngle={3}
                cornerRadius={3}
                stroke="none"
                isAnimationActive={!prefersReducedMotion}
              >
                {gaugeData.map((entry) => (
                  <Cell key={entry.id} fill={entry.fill} />
                ))}
              </Pie>
            </PieChart>
          </ChartContainer>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end pb-8 text-center">
            <span className="font-primary text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {scoreLabel}
            </span>
            <span className="mt-0.5 font-secondary text-xs text-slate-500">
              {caption}
            </span>
          </div>
        </div>

        {subMetrics.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {subMetrics.map((metric) => {
              const metricMax =
                Number.isFinite(metric.maxValue) && metric.maxValue > 0
                  ? metric.maxValue
                  : 100;
              const safeValue = Number.isFinite(metric.value)
                ? metric.value
                : 0;
              const pct = Math.max(
                0,
                Math.min(100, (safeValue / metricMax) * 100)
              );

              return (
                <div
                  key={metric.id}
                  className="flex flex-col gap-1.5 rounded-xl border border-slate-200/75 bg-slate-50/50 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-secondary text-xs text-slate-600">
                      {metric.label}
                    </span>
                    <span className="shrink-0 font-primary text-xs font-bold text-slate-900 tabular-nums">
                      {metric.formattedValue}
                    </span>
                  </div>
                  <Progress value={pct} aria-label={metric.label}>
                    <ProgressTrack className="h-1.5 bg-slate-200/80">
                      <ProgressIndicator
                        className={getProgressIndicatorClass(metric.tone)}
                      />
                    </ProgressTrack>
                  </Progress>
                </div>
              );
            })}
          </div>
        ) : null}

        {footnote ? (
          <div
            className={cn(
              "flex items-start gap-2 rounded-lg border px-3 py-2 font-secondary text-xs leading-relaxed",
              isWarningTone
                ? "border-gold-300 bg-gold-50 text-gold-900"
                : "border-gold-300/90 bg-gold-50/90 text-gold-900"
            )}
          >
            {isWarningTone ? (
              <TriangleAlert
                className="mt-0.5 size-3.5 shrink-0 text-gold-700"
                aria-hidden="true"
              />
            ) : (
              <Info
                className="mt-0.5 size-3.5 shrink-0 text-gold-700"
                aria-hidden="true"
              />
            )}
            <span>{footnote}</span>
          </div>
        ) : null}
      </div>
    </BentoCard>
  );
}
