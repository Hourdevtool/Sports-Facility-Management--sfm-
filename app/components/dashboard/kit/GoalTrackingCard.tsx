"use client";

import { BentoCard } from "@/app/components/dashboard/kit/BentoCard";
import {
  Progress,
  ProgressIndicator,
  ProgressTrack,
} from "@/app/components/ui/progress";
import { Separator } from "@/app/components/ui/separator";
import { cn } from "@/lib/utils";
import type {
  GoalFolderTone,
  GoalTrackingCardProps,
  SemanticTone,
} from "@/types/ui/dashboard-kit";

function getFolderClasses(tone: GoalFolderTone): {
  readonly back: string;
  readonly front: string;
  readonly paperLine: string;
  readonly countText: string;
} {
  switch (tone) {
    case "success":
      return {
        back: "border-blue-700/20 bg-navy-surface",
        front: "border-brand-blue bg-brand-blue text-white",
        paperLine: "bg-brand-yellow",
        countText: "text-blue-100",
      };
    case "warning":
      return {
        back: "border-gold-500/50 bg-gold-500",
        front: "border-gold-400 bg-brand-yellow text-black",
        paperLine: "bg-navy-surface",
        countText: "text-gold-900",
      };
    case "danger":
    default:
      return {
        back: "border-red-950/20 bg-red-950",
        front: "border-destructive bg-destructive text-white",
        paperLine: "bg-gold-300",
        countText: "text-red-100",
      };
  }
}

function getIndicatorClass(tone: SemanticTone | undefined): string {
  switch (tone) {
    case "success":
      return "bg-brand-blue";
    case "warning":
      return "bg-gold-500";
    case "danger":
      return "bg-destructive";
    case "navy":
      return "bg-navy-surface";
    case "neutral":
      return "bg-slate-600";
    case "brand":
    default:
      return "bg-brand-blue";
  }
}

export function GoalTrackingCard({
  title,
  subtitle,
  href,
  folders,
  targets,
  className,
}: GoalTrackingCardProps) {
  return (
    <BentoCard
      title={title}
      subtitle={subtitle}
      href={href}
      className={className}
    >
      <div className="grid grid-cols-3 gap-2.5 pt-1 sm:gap-3">
        {folders.map((folder) => {
          const styles = getFolderClasses(folder.tone);
          const clampedPercent = Math.max(0, Math.min(100, folder.percent));

          return (
            <div
              key={folder.id}
              className="group relative flex min-w-0 flex-col pt-2"
            >
              {/* Folder Back Tab */}
              <div
                aria-hidden="true"
                className={cn(
                  "relative z-0 h-3 w-11 rounded-t-lg border-x border-t transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transition-none",
                  styles.back
                )}
              />

              {/* Back Plate + Peeking Paper Sheet */}
              <div className="relative -mt-1 flex flex-1 flex-col">
                <div
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-0 top-0 bottom-0 rounded-xl rounded-tl-none border",
                    styles.back
                  )}
                />
                <div
                  aria-hidden="true"
                  className="relative z-10 mx-2 -mt-2 h-5 rounded-t-md border border-b-0 border-slate-200 bg-white px-2 pt-1.5 transition-transform duration-200 group-hover:-translate-y-1.5 motion-reduce:transition-none"
                >
                  <div
                    className={cn("h-1 w-8 rounded-full", styles.paperLine)}
                  />
                </div>

                {/* Front Folder Pocket */}
                <div
                  className={cn(
                    "relative z-20 -mt-2 flex flex-1 flex-col justify-between rounded-xl border p-2.5 transition-transform duration-200 group-hover:translate-y-0.5 sm:p-3.5 motion-reduce:transition-none",
                    styles.front
                  )}
                >
                  <span className="truncate font-secondary text-xs font-medium">
                    {folder.label}
                  </span>
                  <div className="mt-2.5 flex flex-col gap-0.5">
                    <span className="font-primary text-xl font-bold tracking-tight tabular-nums sm:text-2xl">
                      {clampedPercent}%
                    </span>
                    {folder.countLabel ? (
                      <span
                        className={cn(
                          "truncate font-secondary text-xs",
                          styles.countText
                        )}
                      >
                        {folder.countLabel}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {targets.length > 0 ? (
        <>
          <Separator className="my-4" />
          <div className="flex flex-col gap-4">
            {targets.map((target) => {
              const clampedPercent = Math.max(
                0,
                Math.min(100, target.percent)
              );

              return (
                <div key={target.id} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      {target.icon ? (
                        <span
                          className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600"
                          aria-hidden="true"
                        >
                          {target.icon}
                        </span>
                      ) : null}
                      <span className="truncate font-primary text-sm font-semibold text-slate-900">
                        {target.title}
                      </span>
                    </div>
                    <span className="shrink-0 font-primary text-xs font-bold text-slate-700 tabular-nums">
                      {clampedPercent}%
                    </span>
                  </div>

                  <Progress value={clampedPercent} aria-label={target.title}>
                    <ProgressTrack className="h-2 bg-slate-100">
                      <ProgressIndicator
                        className={getIndicatorClass(target.tone)}
                      />
                    </ProgressTrack>
                  </Progress>

                  <div className="flex items-center justify-between gap-2 font-secondary text-xs text-slate-500 tabular-nums">
                    <span>{target.currentLabel}</span>
                    <span>{target.targetLabel}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : null}
    </BentoCard>
  );
}
