"use client";

import * as React from "react";
import { Info } from "lucide-react";

import { BentoCard } from "@/app/components/dashboard/kit/BentoCard";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/app/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type {
  ActivityHeatmapCardProps,
  HeatmapRatioSegment,
} from "@/types/ui/dashboard-kit";

const LOW_ACTIVITY_HATCH_STYLE: React.CSSProperties = {
  backgroundColor: "#F1F5F9",
  backgroundImage:
    "repeating-linear-gradient(-45deg, rgba(148,163,184,0.22) 0px, rgba(148,163,184,0.22) 2px, transparent 2px, transparent 6px)",
};

function getRatioToneClass(tone: HeatmapRatioSegment["tone"]): string {
  switch (tone) {
    case "brand":
      return "bg-brand-blue";
    case "navy":
      return "bg-navy-surface";
    case "gold":
      return "bg-gold-500";
    case "muted":
    default:
      return "bg-slate-300";
  }
}

function getRatioDotClass(tone: HeatmapRatioSegment["tone"]): string {
  switch (tone) {
    case "brand":
      return "bg-brand-blue";
    case "navy":
      return "bg-navy-surface";
    case "gold":
      return "bg-gold-500";
    case "muted":
    default:
      return "bg-slate-300";
  }
}

export function ActivityHeatmapCard({
  title,
  subtitle,
  href,
  dayLabels,
  rows,
  ratioSegments,
  legendLabels = ["น้อย", "ปานกลาง", "หนาแน่น"],
  insightText,
  className,
}: ActivityHeatmapCardProps) {
  const [selectedCoord, setSelectedCoord] = React.useState<{
    readonly timeLabel: string;
    readonly dayIndex: number;
  } | null>(null);

  const selectedEntry = React.useMemo(() => {
    if (!selectedCoord) {
      return null;
    }
    const matchingRow = rows.find(
      (row) => row.timeLabel === selectedCoord.timeLabel
    );
    const matchingCell = matchingRow?.cells.find(
      (cell) => cell.dayIndex === selectedCoord.dayIndex
    );
    if (!matchingRow || !matchingCell) {
      return null;
    }
    return {
      timeLabel: matchingRow.timeLabel,
      cell: matchingCell,
    };
  }, [rows, selectedCoord]);

  const totalRatioPercent = React.useMemo(
    () =>
      ratioSegments.reduce((sum, segment) => {
        const value = Number.isFinite(segment.percent)
          ? Math.max(0, segment.percent)
          : 0;
        return sum + value;
      }, 0),
    [ratioSegments]
  );

  return (
    <BentoCard
      title={title}
      subtitle={subtitle}
      href={href}
      className={className}
    >
      {rows.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center font-secondary text-sm text-slate-500">
          ไม่มีข้อมูลความหนาแน่นสำหรับช่วงเวลานี้
        </div>
      ) : (
        <TooltipProvider delay={150}>
          <div className="flex flex-1 flex-col justify-between gap-3">
            <div className="flex flex-wrap items-center justify-end gap-3 font-secondary text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  style={LOW_ACTIVITY_HATCH_STYLE}
                  className="size-3 rounded-[4px] border border-slate-200"
                />
                <span>{legendLabels[0]}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-3 rounded-[4px] border border-gold-400/70 bg-gold-300/85"
                />
                <span>{legendLabels[1]}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-3 rounded-[4px] bg-brand-blue"
                />
                <span>{legendLabels[2]}</span>
              </span>
            </div>

            <div className="flex flex-col gap-1">
              {rows.map((row) => (
                <div
                  key={row.timeLabel}
                  className="grid grid-cols-[44px_repeat(7,minmax(0,1fr))] items-center gap-1"
                >
                  <span className="font-secondary text-xs font-medium text-slate-500 tabular-nums">
                    {row.timeLabel}
                  </span>

                  {row.cells.map((cell) => {
                    const isSelected =
                      selectedEntry?.timeLabel === row.timeLabel &&
                      selectedEntry.cell.dayIndex === cell.dayIndex;

                    return (
                      <Tooltip key={`${row.timeLabel}-${cell.dayIndex}`}>
                        <TooltipTrigger
                          render={
                            <button
                              type="button"
                              aria-pressed={isSelected}
                              aria-label={`${cell.dayLabel} ${row.timeLabel}: ${cell.count} รายการ`}
                              onClick={() =>
                                setSelectedCoord((prev) =>
                                  prev?.timeLabel === row.timeLabel &&
                                  prev.dayIndex === cell.dayIndex
                                    ? null
                                    : {
                                        timeLabel: row.timeLabel,
                                        dayIndex: cell.dayIndex,
                                      }
                                )
                              }
                              style={
                                cell.level === 0
                                  ? LOW_ACTIVITY_HATCH_STYLE
                                  : undefined
                              }
                              className={cn(
                                "h-7 w-full cursor-pointer rounded-[6px] border transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/50 active:scale-95 sm:h-8 motion-reduce:transition-none",
                                cell.level === 0 && "border-slate-200/80",
                                cell.level === 1 &&
                                  "border-gold-400/70 bg-gold-300/85 hover:bg-gold-300",
                                cell.level === 2 &&
                                  "border-brand-blue bg-brand-blue hover:brightness-95",
                                isSelected &&
                                  "ring-2 ring-navy-surface ring-offset-1"
                              )}
                            />
                          }
                        />

                        <TooltipContent>
                          <div className="flex flex-col gap-0.5">
                            <span className="font-primary font-semibold text-slate-900">
                              วัน{cell.dayLabel} {row.timeLabel} · {cell.count}{" "}
                              รายการ
                            </span>
                            {cell.summaryText ? (
                              <span className="text-slate-600">
                                {cell.summaryText}
                              </span>
                            ) : null}
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </div>
              ))}

              <div className="mt-0.5 grid grid-cols-[44px_repeat(7,minmax(0,1fr))] items-center gap-1">
                <span aria-hidden="true" />
                {dayLabels.map((day) => (
                  <span
                    key={day}
                    className="text-center font-secondary text-xs font-medium text-slate-500"
                  >
                    {day}
                  </span>
                ))}
              </div>
            </div>

            {selectedEntry ? (
              <div
                role="status"
                className="rounded-lg border border-blue-200/80 bg-blue-50/50 px-3 py-2 font-secondary text-xs text-slate-700"
              >
                <span className="font-primary font-semibold text-slate-900">
                  วัน{selectedEntry.cell.dayLabel} {selectedEntry.timeLabel} (
                  {selectedEntry.cell.count} รายการ):{" "}
                </span>
                <span>
                  {selectedEntry.cell.summaryText ??
                    "คลิกช่องเดิมเพื่อปิดรายละเอียด"}
                </span>
              </div>
            ) : null}

            {ratioSegments.length > 0 ? (
              <div className="flex flex-col gap-2.5 pt-1">
                <div
                  className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-slate-100"
                  role="img"
                  aria-label="สัดส่วนการใช้งานแยกตามช่วงเวลา"
                >
                  {ratioSegments.map((segment) => {
                    const safePercent = Number.isFinite(segment.percent)
                      ? Math.max(0, segment.percent)
                      : 0;
                    const normalizedWidth =
                      totalRatioPercent > 0
                        ? (safePercent / totalRatioPercent) * 100
                        : 0;

                    return (
                      <div
                        key={segment.id}
                        style={{ width: `${normalizedWidth}%` }}
                        className={cn(
                          "h-full",
                          getRatioToneClass(segment.tone)
                        )}
                      />
                    );
                  })}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {ratioSegments.map((segment) => {
                    const safePercent = Number.isFinite(segment.percent)
                      ? Math.max(0, segment.percent)
                      : 0;

                    return (
                      <div key={segment.id} className="flex flex-col">
                        <span className="font-primary text-base font-bold tracking-tight text-slate-900 tabular-nums">
                          {safePercent}%
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-secondary text-xs text-slate-500">
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-2 shrink-0 rounded-full",
                              getRatioDotClass(segment.tone)
                            )}
                          />
                          <span className="truncate">{segment.label}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {insightText ? (
              <div className="flex items-start gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 font-secondary text-xs leading-relaxed text-slate-700">
                <Info
                  className="mt-0.5 size-3.5 shrink-0 text-brand-blue"
                  aria-hidden="true"
                />
                <span>{insightText}</span>
              </div>
            ) : null}
          </div>
        </TooltipProvider>
      )}
    </BentoCard>
  );
}
