"use client";

import { Info, Minus, TrendingDown, TrendingUp } from "lucide-react";

import { Badge, type BadgeProps } from "@/app/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/app/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type {
  KpiMetricStripProps,
  SemanticTone,
  TrendDirection,
} from "@/types/ui/dashboard-kit";

function getBadgeVariant(tone: SemanticTone): BadgeProps["variant"] {
  switch (tone) {
    case "success":
      return "success";
    case "warning":
      return "warning";
    case "danger":
      return "destructive";
    case "brand":
      return "primary";
    case "navy":
      return "outline";
    case "neutral":
    default:
      return "default";
  }
}

function getToneExtraClass(tone: SemanticTone): string {
  if (tone === "navy") {
    return "border-navy-surface/20 bg-slate-100/90 text-navy-surface";
  }
  return "";
}

function TrendIcon({ trend }: { readonly trend: TrendDirection }) {
  if (trend === "up") {
    return <TrendingUp className="size-3 shrink-0" aria-hidden="true" />;
  }
  if (trend === "down") {
    return <TrendingDown className="size-3 shrink-0" aria-hidden="true" />;
  }
  return <Minus className="size-3 shrink-0" aria-hidden="true" />;
}

export function KpiMetricStrip({
  items,
  ariaLabel = "ตัวชี้วัดหลัก",
  compactMobile = false,
  className,
}: KpiMetricStripProps) {
  if (items.length === 0) {
    return null;
  }

  const isCompactThree = compactMobile && items.length === 3;

  return (
    <TooltipProvider delay={150}>
      <section
        aria-label={ariaLabel}
        className={cn(
          "overflow-hidden rounded-[18px] border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]",
          className
        )}
      >
        <div
          className={cn(
            "grid",
            isCompactThree
              ? "grid-cols-3 divide-x divide-slate-200/80 md:grid-cols-3 md:divide-x-0"
              : items.length === 3
                ? "grid-cols-1 md:grid-cols-3"
                : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
          )}
        >
          {items.map((item) => (
            <article
              key={item.id}
              className={cn(
                "flex flex-col justify-between gap-2.5 sm:gap-3",
                isCompactThree
                  ? "border-t-0 p-3 sm:p-5 md:border-l md:first:border-l-0"
                  : cn(
                      "border-t border-slate-200/80 p-4 first:border-t-0 sm:p-5",
                      items.length === 3
                        ? "md:border-t-0 md:border-l md:first:border-l-0"
                        : "sm:[&:nth-child(2)]:border-t-0 sm:[&:nth-child(odd)]:border-r lg:border-t-0 lg:border-l lg:first:border-l-0 lg:[&:nth-child(odd)]:border-r-0"
                    )
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1">
                  <span className="truncate font-secondary text-xs font-medium text-slate-600">
                    {item.label}
                  </span>
                  {item.tooltipText ? (
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <button
                            type="button"
                            title={item.tooltipText}
                            aria-label={`${item.label}: ${item.tooltipText}`}
                            className="-my-1.5 -mr-1.5 flex min-h-8 min-w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 sm:my-0 sm:mr-0 sm:min-h-8 sm:min-w-8 motion-reduce:transition-none"
                          />
                        }
                      >
                        <Info className="size-3.5" aria-hidden="true" />
                      </TooltipTrigger>
                      <TooltipContent>{item.tooltipText}</TooltipContent>
                    </Tooltip>
                  ) : null}
                </div>

                {item.icon ? (
                  <span
                    className={cn(
                      "size-7 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500",
                      isCompactThree ? "hidden sm:inline-flex" : "inline-flex"
                    )}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="font-primary text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
                  {item.value}
                </span>
                {item.unit ? (
                  <span className="font-secondary text-xs font-medium text-slate-600">
                    {item.unit}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={getBadgeVariant(item.tone)}
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
                    getToneExtraClass(item.tone)
                  )}
                >
                  <TrendIcon trend={item.trend} />
                  <span>{item.deltaLabel}</span>
                </Badge>
                <span
                  className={cn(
                    "font-secondary text-xs text-slate-600",
                    isCompactThree && "hidden sm:inline"
                  )}
                >
                  {item.comparisonLabel}
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>
    </TooltipProvider>
  );
}
