"use client";

import * as React from "react";
import { AlertCircle, CalendarDays } from "lucide-react";

import { DashboardHelpSheet } from "@/app/components/dashboard/DashboardHelpSheet";
import { Badge } from "@/app/components/ui/badge";
import { Button } from "@/app/components/ui/Button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import type {
  DashboardRole,
  DashboardTimeRange,
  DashboardTimeRangeOption,
} from "@/types/dashboard";

export interface DashboardHeaderProps {
  readonly role: DashboardRole;
  readonly roleLabel: string;
  readonly pageTitle: string;
  readonly subtitle: string;
  readonly dateLabel: string;
  readonly userFullName?: string;
  readonly timeRange: DashboardTimeRange;
  readonly timeRangeOptions: readonly DashboardTimeRangeOption[];
  readonly onTimeRangeChange: (next: DashboardTimeRange) => void;
  readonly errorMessage?: string;
  readonly onRetry?: () => void;
}

const ROLE_BADGE_VARIANT: Readonly<
  Record<DashboardRole, "primary" | "warning" | "success">
> = {
  admin: "primary",
  staff: "warning",
  coach: "success",
};

function isDashboardTimeRange(value: unknown): value is DashboardTimeRange {
  return value === "7d" || value === "30d" || value === "quarter";
}

export function DashboardHeader({
  role,
  roleLabel,
  pageTitle,
  subtitle,
  dateLabel,
  userFullName,
  timeRange,
  timeRangeOptions,
  onTimeRangeChange,
  errorMessage,
  onRetry,
}: DashboardHeaderProps) {
  // ส่วนหัวหน้า Dashboard แสดงชื่อหน้า บทบาท ตัวเลือกช่วงเวลาย้อนหลัง และคู่มือใช้งาน
  const selectItems = React.useMemo(
    () =>
      timeRangeOptions.map((option) => ({
        value: option.value,
        label: option.label,
      })),
    [timeRangeOptions]
  );

  return (
    <header className="space-y-4 border-b border-slate-200/80 pb-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-primary text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {pageTitle} 
            </h1>
            <Badge variant={ROLE_BADGE_VARIANT[role]}>{roleLabel}</Badge>
          </div>

          <p className="max-w-[68ch] font-secondary text-sm leading-relaxed text-slate-600">
            {subtitle}
          </p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-0.5 font-secondary text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays
                className="size-3.5 text-slate-500"
                aria-hidden="true"
              />
              {dateLabel}
            </span>

            {userFullName ? (
              <span className="hidden text-slate-600 lg:inline">
                ผู้ใช้งาน:{" "}
                <strong className="font-medium text-slate-900">
                  {userFullName}
                </strong>
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 xl:shrink-0">
          <Select
            value={timeRange}
            items={selectItems}
            onValueChange={(nextValue) => {
              if (isDashboardTimeRange(nextValue)) {
                onTimeRangeChange(nextValue);
              }
            }}
          >
            <SelectTrigger
              aria-label="เลือกช่วงเวลาดูย้อนหลัง"
              className="min-h-11 min-w-[144px] rounded-lg border-slate-200 bg-white px-3 text-slate-800 sm:min-h-10"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {timeRangeOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <DashboardHelpSheet role={role} roleLabel={roleLabel} />
        </div>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50/70 px-4 py-3 text-red-900"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <p className="font-secondary text-xs font-medium leading-relaxed">
              {errorMessage}
            </p>
          </div>
          {onRetry ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="min-h-11 rounded-md border-red-200 bg-white text-red-900 hover:bg-red-50 sm:min-h-9"
            >
              ลองโหลดใหม่
            </Button>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
