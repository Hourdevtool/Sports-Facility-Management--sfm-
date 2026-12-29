"use client";

import * as React from "react";

import { BentoCard } from "@/app/components/dashboard/kit/BentoCard";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/app/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { HorizontalHighlightBarChartProps } from "@/types/ui/dashboard-kit";

export function HorizontalHighlightBarChart({
  title,
  subtitle,
  href,
  items,
  valueUnit,
  maxScale,
  className,
}: HorizontalHighlightBarChartProps) {
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const resolvedMax = React.useMemo(() => {
    if (typeof maxScale === "number" && Number.isFinite(maxScale) && maxScale > 0) {
      return maxScale;
    }
    const maxItem = Math.max(
      ...items.map((item) => {
        const candidate = item.maxValue ?? item.value;
        return Number.isFinite(candidate) ? candidate : 0;
      }),
      1
    );
    return maxItem > 0 ? maxItem : 1;
  }, [items, maxScale]);

  const selectedItem = React.useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId]
  );

  return (
    <BentoCard
      title={title}
      subtitle={subtitle}
      href={href}
      className={className}
    >
      {items.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center font-secondary text-sm text-slate-500">
          ไม่มีข้อมูลจัดอันดับสำหรับช่วงเวลานี้
        </div>
      ) : (
        <TooltipProvider delay={150}>
          <div className="flex flex-1 flex-col justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              {items.map((item) => {
                const safeValue = Number.isFinite(item.value) ? item.value : 0;
                const itemMax =
                  typeof item.maxValue === "number" &&
                  Number.isFinite(item.maxValue) &&
                  item.maxValue > 0
                    ? item.maxValue
                    : resolvedMax;
                const widthPercent = Math.max(
                  4,
                  Math.min(100, (safeValue / itemMax) * 100)
                );
                const isSelected = item.id === selectedId;

                return (
                  <Tooltip key={item.id}>
                    <TooltipTrigger
                      render={
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          aria-label={`${item.label} ${item.formattedValue}${valueUnit ? ` ${valueUnit}` : ""}`}
                          onClick={() =>
                            setSelectedId((prev) =>
                              prev === item.id ? null : item.id
                            )
                          }
                          className={cn(
                            "group flex min-h-10 w-full cursor-pointer flex-col gap-1 rounded-xl px-2 py-1 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 motion-reduce:transition-none",
                            isSelected ? "bg-blue-50/60" : "hover:bg-slate-50"
                          )}
                        />
                      }
                    >
                      <span className="flex w-full items-center justify-between gap-2">
                        <span className="flex min-w-0 flex-1 items-center gap-2">
                          {item.icon ? (
                            <span
                              aria-hidden="true"
                              className={cn(
                                "inline-flex size-6 shrink-0 items-center justify-center rounded-md transition-colors",
                                item.highlighted
                                  ? "bg-blue-50 text-brand-blue"
                                  : "bg-slate-100 text-slate-600"
                              )}
                            >
                              {item.icon}
                            </span>
                          ) : null}
                          <span className="truncate font-secondary text-xs font-medium text-slate-700">
                            {item.label}
                          </span>
                        </span>

                        <span className="flex shrink-0 items-center justify-end gap-1.5">
                          {item.deltaBadge ? (
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 font-primary text-xs font-semibold tabular-nums",
                                item.highlighted
                                  ? "bg-brand-yellow text-black"
                                  : "border border-slate-200 bg-slate-100 text-slate-700"
                              )}
                            >
                              {item.deltaBadge}
                            </span>
                          ) : null}
                          <span className="text-right font-primary text-xs font-semibold text-slate-900 tabular-nums">
                            {item.formattedValue}
                          </span>
                        </span>
                      </span>

                      <span className="relative block h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <span
                          style={{ width: `${widthPercent}%` }}
                          className={cn(
                            "block h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none",
                            item.highlighted
                              ? "bg-brand-blue"
                              : "bg-gold-300/80 group-hover:bg-gold-400"
                          )}
                        />
                      </span>
                    </TooltipTrigger>

                    <TooltipContent>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-primary font-semibold text-slate-900">
                          {item.label}: {item.formattedValue}
                          {item.deltaBadge ? ` (${item.deltaBadge})` : ""}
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

            {selectedItem?.detailText ? (
              <div
                role="status"
                className="rounded-lg border border-blue-200/80 bg-blue-50/50 px-3 py-2 font-secondary text-xs text-slate-700"
              >
                <span className="font-primary font-semibold text-slate-900">
                  {selectedItem.label}:{" "}
                </span>
                <span>{selectedItem.detailText}</span>
              </div>
            ) : null}
          </div>
        </TooltipProvider>
      )}
    </BentoCard>
  );
}
