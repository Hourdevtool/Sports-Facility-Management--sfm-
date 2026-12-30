"use client";

import { Check, XCircle } from "lucide-react";

import { cn } from "@/lib/utils";

export interface WorkflowChevronStep {
  readonly step: number;
  readonly shortLabel: string;
  readonly detailLabel: string;
}

export interface WorkflowChevronStepperProps {
  readonly title: string;
  readonly subtitle: string;
  readonly steps: readonly WorkflowChevronStep[];
  readonly currentStep: number;
  readonly percent: number;
  readonly isRejected?: boolean;
  readonly ariaLabel?: string;
  readonly className?: string;
}

function getChevronClipPath(index: number, total: number): string {
  if (index === 0) {
    return "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)";
  }
  if (index === total - 1) {
    return "polygon(0 0, 100% 0, 100% 100%, 0 100%, 14px 50%)";
  }
  return "polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%, 14px 50%)";
}

export function WorkflowChevronStepper({
  title,
  subtitle,
  steps,
  currentStep,
  percent,
  isRejected = false,
  ariaLabel,
  className,
}: WorkflowChevronStepperProps) {
  const activeStepDef =
    steps.find((item) => item.step === currentStep) ?? steps[0];
  const gridColsClass =
    steps.length === 4
      ? "grid-cols-4"
      : steps.length === 3
        ? "grid-cols-3"
        : "grid-cols-5";

  return (
    <section
      aria-label={ariaLabel ?? title}
      className={cn(
        "space-y-3 border-b border-slate-200/80 px-5 py-5 sm:px-8",
        className,
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="font-primary text-sm font-bold text-slate-950">
            {title}
          </h2>
          <p
            className={cn(
              "mt-0.5 font-secondary text-xs font-medium",
              isRejected ? "text-destructive" : "text-slate-600",
            )}
          >
            {subtitle}
          </p>
        </div>
        <span className="font-primary text-sm font-bold text-navy-surface tabular-nums">
          ขั้น {currentStep}/{steps.length} · {percent}%
        </span>
      </div>

      <div
        role="progressbar"
        aria-label={`${title}: ${subtitle}`}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="sr-only"
      />

      {/* Desktop Interlocking Chevron Stepper (lg+) */}
      <div className="hidden lg:block">
        <ol
          aria-label={ariaLabel ?? title}
          className="flex w-full items-stretch overflow-hidden rounded-[8px] bg-white"
        >
          {steps.map((item, index) => {
            const isCompleted = !isRejected && currentStep > item.step;
            const isCurrent = currentStep === item.step;
            const isStepRejected = isRejected && isCurrent;
            const total = steps.length;

            return (
              <li
                key={item.step}
                aria-current={isCurrent ? "step" : undefined}
                style={{
                  clipPath: getChevronClipPath(index, total),
                  zIndex: total - index,
                }}
                className={cn(
                  "relative flex min-h-[46px] flex-1 items-center justify-center px-2.5 py-2 text-center transition-colors duration-200 2xl:px-3",
                  index > 0 && "-ml-[11px]",
                  isCompleted
                    ? "bg-navy-surface text-white"
                    : isStepRejected
                      ? "bg-destructive text-white"
                      : isCurrent
                        ? "bg-brand-blue text-white"
                        : "bg-slate-100 text-slate-700",
                )}
              >
                <div
                  className={cn(
                    "flex items-center justify-center gap-1.5",
                    index > 0 && "pl-2",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full font-primary text-xs font-bold tabular-nums",
                      isCompleted
                        ? "bg-white/20 text-white"
                        : isCurrent
                          ? "bg-white text-slate-900"
                          : "bg-slate-200 text-slate-700",
                    )}
                  >
                    {isCompleted ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    ) : isStepRejected ? (
                      <XCircle className="h-3 w-3 text-destructive" aria-hidden="true" />
                    ) : (
                      item.step
                    )}
                  </span>
                  <span className="font-primary text-xs font-bold leading-tight">
                    {item.shortLabel}
                  </span>
                  <span className="sr-only"> — {item.detailLabel}</span>
                </div>
              </li>
            );
          })}
        </ol>

        <div
          aria-hidden="true"
          className={cn("mt-2 grid gap-3 px-1", gridColsClass)}
        >
          {steps.map((item) => {
            const isCurrent = currentStep === item.step;
            return (
              <p
                key={item.step}
                className={cn(
                  "font-secondary text-xs leading-snug",
                  isCurrent
                    ? "font-semibold text-slate-900"
                    : "text-slate-600",
                )}
              >
                {item.detailLabel}
              </p>
            );
          })}
        </div>
      </div>

      {/* Compact Non-Clipped Horizontal Stepper (md only: 768px-1023px) */}
      <div className="hidden space-y-2 md:block lg:hidden">
        <ol
          aria-label={ariaLabel ?? title}
          className={cn("grid gap-1.5", gridColsClass)}
        >
          {steps.map((item) => {
            const isCompleted = !isRejected && currentStep > item.step;
            const isCurrent = currentStep === item.step;
            const isStepRejected = isRejected && isCurrent;
            return (
              <li
                key={item.step}
                aria-current={isCurrent ? "step" : undefined}
                className={cn(
                  "flex flex-col gap-1.5 rounded-[6px] border px-2.5 py-2",
                  isCompleted
                    ? "border-navy-surface/20 bg-navy-surface/5"
                    : isStepRejected
                      ? "border-destructive/40 bg-red-50/70"
                      : isCurrent
                        ? "border-brand-blue/40 bg-blue-50/60"
                        : "border-slate-200/80 bg-slate-50/50",
                )}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-full font-primary text-xs font-bold tabular-nums",
                      isCompleted
                        ? "bg-navy-surface text-white"
                        : isStepRejected
                          ? "bg-destructive text-white"
                          : isCurrent
                            ? "bg-brand-blue text-white"
                            : "bg-slate-200 text-slate-700",
                    )}
                  >
                    {isCompleted ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    ) : isStepRejected ? (
                      <XCircle className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      item.step
                    )}
                  </span>
                  <span className="font-primary text-xs font-bold leading-tight text-slate-900">
                    {item.shortLabel}
                  </span>
                  <span className="sr-only"> — {item.detailLabel}</span>
                </div>
              </li>
            );
          })}
        </ol>
        {activeStepDef ? (
          <p className="font-secondary text-xs text-slate-600">
            <span className="font-semibold text-slate-800">
              ขั้นตอนปัจจุบัน ({activeStepDef.shortLabel}):
            </span>{" "}
            {activeStepDef.detailLabel}
          </p>
        ) : null}
      </div>

      {/* Mobile Step List (< md) */}
      <ol
        aria-label={ariaLabel ?? title}
        className="divide-y divide-slate-100 rounded-[8px] border border-slate-200/80 md:hidden"
      >
        {steps.map((item) => {
          const isCompleted = !isRejected && currentStep > item.step;
          const isCurrent = currentStep === item.step;
          const isStepRejected = isRejected && isCurrent;
          return (
            <li
              key={item.step}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "flex items-center gap-3 px-3.5 py-2.5",
                isStepRejected
                  ? "bg-red-50/70"
                  : isCurrent
                    ? "bg-blue-50/60"
                    : "bg-white",
              )}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full font-primary text-xs font-bold tabular-nums",
                  isCompleted
                    ? "bg-navy-surface text-white"
                    : isStepRejected
                      ? "bg-destructive text-white"
                      : isCurrent
                        ? "bg-brand-blue text-white"
                        : "bg-slate-200 text-slate-700",
                )}
              >
                {isCompleted ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : isStepRejected ? (
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  item.step
                )}
              </span>
              <div className="min-w-0">
                <p className="font-primary text-xs font-bold text-slate-900">
                  {item.shortLabel}
                </p>
                <p className="font-secondary text-xs text-slate-600">
                  {item.detailLabel}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
