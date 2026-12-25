"use client";

import * as React from "react";
import { Check } from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { BentoCard } from "@/app/components/dashboard/kit/BentoCard";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/app/components/ui/chart";
import { cn } from "@/lib/utils";
import type { StepTrendChartProps } from "@/types/ui/dashboard-kit";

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

function formatAxisCompact(value: number): string {
  if (!Number.isFinite(value)) {
    return "0";
  }
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (Math.abs(value) >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(value);
}

function isLightColor(hex: string): boolean {
  const normalized = hex.replace("#", "").trim();
  if (normalized.length !== 6) {
    return false;
  }
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) {
    return false;
  }
  // Perceived luminance threshold (keeps dark checkmark on yellow/gold)
  return (r * 299 + g * 587 + b * 114) / 1000 > 165;
}

export function StepTrendChart({
  title,
  subtitle,
  href,
  series,
  data,
  valueUnit,
  formatValue,
  className,
}: StepTrendChartProps) {
  const prefersReducedMotion = React.useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  // เก็บเฉพาะสถานะที่ผู้ใช้กดสลับเอง เพื่อให้ series ใหม่ที่เพิ่มเข้ามาใช้ค่า defaultVisible ของตัวเองทันที
  const [visibilityOverrides, setVisibilityOverrides] = React.useState<
    Readonly<Record<string, boolean>>
  >({});

  const activeSeriesKeys = React.useMemo(() => {
    const visible = series
      .filter(
        (item) => visibilityOverrides[item.key] ?? item.defaultVisible !== false
      )
      .map((item) => item.key);
    if (visible.length > 0) {
      return visible;
    }
    return series.slice(0, 1).map((item) => item.key);
  }, [series, visibilityOverrides]);

  const toggleSeries = (key: string) => {
    setVisibilityOverrides((prev) => {
      const currentVisible = series
        .filter((item) => prev[item.key] ?? item.defaultVisible !== false)
        .map((item) => item.key);
      const effectiveVisible =
        currentVisible.length > 0
          ? currentVisible
          : series.slice(0, 1).map((item) => item.key);

      const isCurrentlyVisible = effectiveVisible.includes(key);
      if (isCurrentlyVisible && effectiveVisible.length <= 1) {
        return prev;
      }

      return {
        ...prev,
        [key]: !isCurrentlyVisible,
      };
    });
  };

  const chartConfig = React.useMemo<ChartConfig>(() => {
    const config: ChartConfig = {};
    for (const item of series) {
      config[item.key] = {
        label: item.label,
        color: item.color,
      };
    }
    return config;
  }, [series]);

  const chartData = React.useMemo(
    () =>
      data.map((point) => ({
        label: point.label,
        ...point.values,
      })),
    [data]
  );

  const seriesByKey = React.useMemo(() => {
    const map = new Map<string, (typeof series)[number]>();
    for (const item of series) {
      map.set(item.key, item);
    }
    return map;
  }, [series]);

  return (
    <BentoCard
      title={title}
      subtitle={subtitle}
      href={href}
      className={className}
    >
      <div className="flex flex-wrap items-center gap-2 pb-3">
        {series.map((item) => {
          const isVisible = activeSeriesKeys.includes(item.key);
          const isLastVisible = isVisible && activeSeriesKeys.length <= 1;

          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={isVisible}
              disabled={isLastVisible}
              onClick={() => toggleSeries(item.key)}
              className={cn(
                "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 font-secondary text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 disabled:cursor-default sm:min-h-8 motion-reduce:transition-none",
                isVisible
                  ? "border-slate-300 bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-slate-50"
                  : "border-slate-200/80 bg-slate-50 text-slate-600 hover:text-slate-900"
              )}
            >
              <span
                aria-hidden="true"
                className="inline-flex size-4 items-center justify-center rounded-[4px] border"
                style={{
                  backgroundColor: isVisible ? item.color : "transparent",
                  borderColor: isVisible ? item.color : "#CBD5E1",
                }}
              >
                {isVisible ? (
                  <Check
                    className={cn(
                      "size-3",
                      isLightColor(item.color) ? "text-gold-900" : "text-white"
                    )}
                    strokeWidth={3}
                  />
                ) : null}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {chartData.length === 0 ? (
        <div className="flex h-[220px] items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 font-secondary text-sm text-slate-500">
          ไม่มีข้อมูลแนวโน้มสำหรับช่วงเวลานี้
        </div>
      ) : (
        <ChartContainer
          config={chartConfig}
          className="h-[220px] w-full aspect-auto"
        >
          <AreaChart
            data={chartData}
            margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
          >
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 3"
              stroke="#E2E8F0"
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval="preserveStartEnd"
              fontSize={11}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={44}
              fontSize={11}
              tickFormatter={(val) =>
                typeof val === "number" ? formatAxisCompact(val) : String(val)
              }
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  indicator="line"
                  formatter={(value, name) => {
                    const key = String(name ?? "");
                    const seriesMeta = seriesByKey.get(key);
                    const numeric =
                      typeof value === "number" ? value : Number(value);
                    const formatted = Number.isFinite(numeric)
                      ? formatValue
                        ? formatValue(numeric)
                        : numeric.toLocaleString("th-TH")
                      : String(value ?? "");
                    const trimmedUnit = valueUnit?.trim();
                    const unitSuffix =
                      trimmedUnit && !formatted.includes(trimmedUnit)
                        ? ` ${trimmedUnit}`
                        : "";

                    return (
                      <div className="flex w-full items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            aria-hidden="true"
                            className="size-2 shrink-0 rounded-[2px]"
                            style={{
                              backgroundColor: seriesMeta?.color ?? "#2563EB",
                            }}
                          />
                          <span className="text-slate-600">
                            {seriesMeta?.label ?? key}
                          </span>
                        </div>
                        <span className="font-secondary font-semibold text-slate-900 tabular-nums">
                          {formatted}
                          {unitSuffix}
                        </span>
                      </div>
                    );
                  }}
                />
              }
            />
            {series
              .filter((item) => activeSeriesKeys.includes(item.key))
              .map((item) => (
                <Area
                  key={item.key}
                  type="monotone"
                  dataKey={item.key}
                  name={item.key}
                  stroke={item.color}
                  fill={item.color}
                  fillOpacity={0.08}
                  strokeWidth={2.5}
                  activeDot={{ r: 4, strokeWidth: 0 }}
                  isAnimationActive={!prefersReducedMotion}
                />
              ))}
          </AreaChart>
        </ChartContainer>
      )}
    </BentoCard>
  );
}
