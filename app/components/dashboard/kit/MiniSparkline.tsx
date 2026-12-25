"use client";

import * as React from "react";
import { Bar, BarChart } from "recharts";

import { ChartContainer, type ChartConfig } from "@/app/components/ui/chart";
import { cn } from "@/lib/utils";
import type { MiniSparklineProps, SparklineTone } from "@/types/ui/dashboard-kit";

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

function getSparklineColor(tone: SparklineTone): string {
  switch (tone) {
    case "success":
      return "#059669";
    case "warning":
      return "#E5C100";
    case "danger":
      return "#991B1B";
    case "brand":
    default:
      return "#2563EB";
  }
}

export function MiniSparkline({
  data,
  tone = "brand",
  ariaLabel = "แนวโน้มย้อนหลัง",
  className,
}: MiniSparklineProps) {
  const prefersReducedMotion = React.useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  const color = getSparklineColor(tone);
  const chartData = React.useMemo(
    () =>
      data.map((value, index) => ({
        index: String(index + 1),
        value,
      })),
    [data]
  );

  const chartConfig = React.useMemo<ChartConfig>(
    () => ({
      value: {
        label: ariaLabel,
        color,
      },
    }),
    [ariaLabel, color]
  );

  if (chartData.length === 0) {
    return (
      <div
        className={cn("h-7 w-[88px] rounded bg-slate-100", className)}
        aria-label={ariaLabel}
        role="img"
      />
    );
  }

  return (
    <div role="img" aria-label={ariaLabel} className="inline-flex items-center">
      <ChartContainer
        config={chartConfig}
        initialDimension={{ width: 88, height: 28 }}
        className={cn("h-7 w-[88px] aspect-auto min-h-0", className)}
      >
        <BarChart
          data={chartData}
          margin={{ top: 2, right: 0, bottom: 0, left: 0 }}
          barCategoryGap={2}
        >
          <Bar
            dataKey="value"
            fill={color}
            radius={[2, 2, 0, 0]}
            isAnimationActive={!prefersReducedMotion}
          />
        </BarChart>
      </ChartContainer>
    </div>
  );
}
