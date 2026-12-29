"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";

import { BentoCard } from "@/app/components/dashboard/kit/BentoCard";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/app/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type {
  HatchedBreakdownChartProps,
  SemanticTone,
  TrendDirection,
} from "@/types/ui/dashboard-kit";

const HATCHED_BG_STYLE: React.CSSProperties = {
  backgroundImage:
    "repeating-linear-gradient(-45deg, rgba(148,163,184,0.14) 0px, rgba(148,163,184,0.14) 2px, transparent 2px, transparent 8px)",
};

function clampSharePercent(value: number): number {
  const safe = Number.isFinite(value) ? value : 0;
  return Math.max(0, Math.min(100, safe));
}

function getBarToneClasses(
  tone: SemanticTone | undefined,
  index: number
): string {
  const resolved = tone ?? (index === 0 ? "brand" : "neutral");
  switch (resolved) {
    case "brand":
      return "bg-brand-blue text-white";
    case "navy":
      return "bg-navy-surface text-white";
    case "success":
      return "bg-emerald-700 text-white";
    case "warning":
      return "border-t border-gold-300 bg-gold-100 text-gold-900";
    case "danger":
      return "bg-red-800 text-white";
    case "neutral":
    default:
      return "border-t border-blue-200/80 bg-blue-50 text-slate-900";
  }
}

function getDeltaToneClasses(trend: TrendDirection | undefined): string {
  if (trend === "up") {
    return "border-emerald-200 bg-white text-emerald-800";
  }
  if (trend === "down") {
    return "border-red-200 bg-white text-red-900";
  }
  return "border-slate-200 bg-white text-slate-700";
}

function getGridColsClass(count: number): string {
  if (count <= 2) {
    return "grid-cols-2";
  }
  if (count === 3) {
    return "grid-cols-3";
  }
  if (count === 4) {
    return "grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4";
  }
  return "grid-cols-2 sm:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-5";
}

export function HatchedBreakdownChart({
  title,
  subtitle,
  href,
  items,
  emptyText = "ไม่มีข้อมูลสัดส่วนสำหรับช่วงเวลานี้",
  className,
}: HatchedBreakdownChartProps) {
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const selectedItem = React.useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId]
  );

  const selectedShare = selectedItem
    ? clampSharePercent(selectedItem.sharePercent)
    : 0;

  return (
    <BentoCard
      title={title}
      subtitle={subtitle}
      href={href}
      className={className}
    >
      {items.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center font-secondary text-sm text-slate-500">
          {emptyText}
        </div>
      ) : (
        <TooltipProvider delay={150}>
          <div className="flex flex-1 flex-col justify-between gap-3">
            <div
              className={cn(
                "grid gap-2.5 sm:gap-3",
                getGridColsClass(items.length)
              )}
            >
              {items.map((item, index) => {
                const isSelected = item.id === selectedId;
                const clampedShare = clampSharePercent(item.sharePercent);
                const visualHeight = Math.max(24, clampedShare);
                const hasTightHeadroom = visualHeight >= 76;

                return (
                  <Tooltip key={item.id}>
                    <TooltipTrigger
                      render={
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          aria-label={`${item.label} ${item.formattedValue} (${clampedShare}%)`}
                          onClick={() =>
                            setSelectedId((prev) =>
                              prev === item.id ? null : item.id
                            )
                          }
                          className={cn(
                            "group flex w-full cursor-pointer flex-col items-center gap-2 rounded-xl p-1 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 motion-reduce:transition-none",
                            isSelected ? "bg-blue-50/50" : "hover:bg-slate-50/80"
                          )}
                        />
                      }
                    >
                      <span
                        style={HATCHED_BG_STYLE}
                        className={cn(
                          "relative flex w-full flex-col justify-end overflow-hidden rounded-xl border bg-slate-50/40 transition-colors duration-150 motion-reduce:transition-none",
                          items.length >= 4
                            ? "h-[148px] xl:h-[144px] 2xl:h-[176px]"
                            : "h-[184px]",
                          isSelected
                            ? "border-brand-blue ring-2 ring-brand-blue/20"
                            : "border-slate-200/80 group-hover:border-slate-300"
                        )}
                      >
                        {item.deltaLabel && !hasTightHeadroom ? (
                          <span className="z-10 mb-1.5 flex w-full shrink-0 justify-center px-1">
                            <span
                              className={cn(
                                "inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 font-secondary text-xs font-medium tabular-nums shadow-[0_1px_2px_rgba(15,23,42,0.04)]",
                                getDeltaToneClasses(item.deltaTrend)
                              )}
                            >
                              {item.deltaTrend === "up" ? (
                                <ArrowUp className="size-3" aria-hidden="true" />
                              ) : item.deltaTrend === "down" ? (
                                <ArrowDown
                                  className="size-3"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Minus className="size-3" aria-hidden="true" />
                              )}
                              <span>{item.deltaLabel}</span>
                            </span>
                          </span>
                        ) : null}

                        <span
                          style={{ height: `${visualHeight}%` }}
                          className={cn(
                            "relative flex w-full shrink-0 flex-col items-center justify-end rounded-t-[10px] px-1.5 pb-2.5 transition-[height] duration-300 motion-reduce:transition-none",
                            hasTightHeadroom && item.deltaLabel ? "pt-8" : "pt-2",
                            getBarToneClasses(item.tone, index)
                          )}
                        >
                          {item.deltaLabel && hasTightHeadroom ? (
                            <span className="absolute inset-x-0 top-1.5 z-10 flex justify-center px-1">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 font-secondary text-xs font-medium tabular-nums shadow-[0_1px_2px_rgba(15,23,42,0.04)]",
                                  getDeltaToneClasses(item.deltaTrend)
                                )}
                              >
                                {item.deltaTrend === "up" ? (
                                  <ArrowUp
                                    className="size-3"
                                    aria-hidden="true"
                                  />
                                ) : item.deltaTrend === "down" ? (
                                  <ArrowDown
                                    className="size-3"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Minus
                                    className="size-3"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>{item.deltaLabel}</span>
                              </span>
                            </span>
                          ) : null}

                          <span className="max-w-full truncate font-primary text-xs font-bold tracking-tight tabular-nums sm:text-sm">
                            {item.formattedValue}
                          </span>
                        </span>
                      </span>

                      <span className="flex w-full flex-col items-center px-0.5 text-center">
                        <span className="w-full truncate font-secondary text-xs font-medium text-slate-700">
                          {item.label}
                        </span>
                        <span className="font-secondary text-xs text-slate-500 tabular-nums">
                          {clampedShare}%
                        </span>
                      </span>
                    </TooltipTrigger>

                    <TooltipContent>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-primary font-semibold text-slate-900">
                          {item.label}: {item.formattedValue} ({clampedShare}%)
                        </span>
                        {item.detailText ? (
                          <span className="text-slate-600">{item.detailText}</span>
                        ) : null}
                      </div>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>

            {selectedItem ? (
              <div
                role="status"
                className="rounded-lg border border-blue-200/80 bg-blue-50/50 px-3 py-2 font-secondary text-xs text-slate-700"
              >
                <span className="font-primary font-semibold text-slate-900">
                  {selectedItem.label} ({selectedItem.formattedValue} ·{" "}
                  {selectedShare}%):{" "}
                </span>
                <span>
                  {selectedItem.detailText ??
                    "คลิกซ้ำอีกครั้งเพื่อยกเลิกการเลือก"}
                </span>
              </div>
            ) : null}
          </div>
        </TooltipProvider>
      )}
    </BentoCard>
  );
}
