"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
} from "lucide-react";

import { Button } from "@/app/components/ui/Button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { Skeleton } from "@/app/components/ui/skeleton";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* 1. Root Container                                                          */
/* -------------------------------------------------------------------------- */

export interface QueueLedgerProps extends React.HTMLAttributes<HTMLDivElement> {
  readonly children: React.ReactNode;
}

export function QueueLedger({
  children,
  className,
  ...props
}: QueueLedgerProps) {
  return (
    <div
      data-slot="queue-ledger"
      className={cn("flex flex-col bg-white", className)}
      {...props}
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Underline Status Tabs Bar                                               */
/* -------------------------------------------------------------------------- */

export interface QueueLedgerTabItem<T extends string = string> {
  readonly value: T;
  readonly label: string;
  readonly count?: number;
  readonly badgeText?: string;
  readonly badgeTone?: "neutral" | "danger";
}

export interface QueueLedgerTabsProps<T extends string = string> {
  readonly tabs: readonly QueueLedgerTabItem<T>[];
  readonly value: T;
  readonly onValueChange: (value: T) => void;
  readonly ariaLabel?: string;
  readonly countText?: string;
  readonly showReset?: boolean;
  readonly onReset?: () => void;
  readonly resetLabel?: string;
  readonly rightSlot?: React.ReactNode;
  readonly className?: string;
}

export function QueueLedgerTabs<T extends string = string>({
  tabs,
  value,
  onValueChange,
  ariaLabel = "ตัวกรองสถานะ",
  countText,
  showReset = false,
  onReset,
  resetLabel = "ล้างตัวกรอง",
  rightSlot,
  className,
}: QueueLedgerTabsProps<T>) {
  return (
    <div
      data-slot="queue-ledger-tabs"
      className={cn(
        "flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-5 sm:px-8",
        className,
      )}
    >
      <div
        role="group"
        aria-label={ariaLabel}
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
      >
        {tabs.map((tab) => {
          const isSelected = value === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onValueChange(tab.value)}
              className={cn(
                "relative inline-flex h-11 cursor-pointer items-center gap-2 border-b-2 px-3 font-secondary text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 focus-visible:ring-inset",
                isSelected
                  ? "border-brand-blue text-slate-950"
                  : "border-transparent text-slate-600 hover:text-slate-950",
              )}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined ? (
                <span
                  className={cn(
                    "rounded-[6px] px-1.5 py-0.5 font-primary text-xs font-bold tabular-nums",
                    isSelected
                      ? "bg-blue-50 text-brand-blue"
                      : "bg-slate-100 text-slate-600",
                  )}
                >
                  {tab.count}
                </span>
              ) : null}
              {tab.badgeText ? (
                <span
                  className={cn(
                    "rounded-[6px] border px-1.5 py-0.5 font-primary text-xs font-semibold tabular-nums",
                    tab.badgeTone === "danger"
                      ? "border-red-200 bg-red-50 text-destructive"
                      : "border-slate-200 bg-slate-50 text-slate-700",
                  )}
                >
                  {tab.badgeText}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="flex shrink-0 items-center gap-2 py-1">
        {rightSlot}
        {countText ? (
          <span
            aria-live="polite"
            className="hidden font-secondary text-xs text-slate-600 tabular-nums lg:inline"
          >
            {countText}
          </span>
        ) : null}
        {showReset && onReset ? (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1 rounded-[6px] border border-slate-200 bg-white px-2.5 font-primary text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 xl:h-8"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{resetLabel}</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Search & Filter Toolbar                                                 */
/* -------------------------------------------------------------------------- */

export interface QueueLedgerToolbarProps
  extends React.HTMLAttributes<HTMLDivElement> {
  readonly children: React.ReactNode;
}

export function QueueLedgerToolbar({
  children,
  className,
  ...props
}: QueueLedgerToolbarProps) {
  return (
    <div
      data-slot="queue-ledger-toolbar"
      className={cn(
        "flex flex-wrap items-center gap-2.5 border-b border-slate-200/80 bg-slate-50/70 px-5 py-2.5 sm:px-8",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Hairline Stacked List & Skeleton                                        */
/* -------------------------------------------------------------------------- */

export interface QueueLedgerSkeletonProps {
  readonly rows?: number;
  readonly className?: string;
}

export function QueueLedgerSkeleton({
  rows = 6,
  className,
}: QueueLedgerSkeletonProps) {
  return (
    <ul
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดรายการข้อมูล"
      className={cn("divide-y divide-slate-100 bg-white", className)}
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <li
          key={idx}
          className="flex items-center justify-between gap-4 px-5 py-3.5 sm:px-8"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-4 w-10 rounded-[6px]" />
              <Skeleton className="h-4 w-48 max-w-[60%] rounded-[6px]" />
              <Skeleton className="h-5 w-14 rounded-[6px]" />
            </div>
            <Skeleton className="h-3.5 w-64 max-w-[80%] rounded-[6px]" />
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Skeleton className="h-6 w-20 rounded-[6px]" />
            <Skeleton className="h-4 w-14 rounded-[6px]" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export interface QueueLedgerListProps
  extends React.HTMLAttributes<HTMLUListElement> {
  readonly isLoading?: boolean;
  readonly skeletonRows?: number;
  readonly isRefreshing?: boolean;
  readonly children: React.ReactNode;
}

export function QueueLedgerList({
  isLoading = false,
  skeletonRows = 6,
  isRefreshing = false,
  children,
  className,
  ...props
}: QueueLedgerListProps) {
  if (isLoading) {
    return <QueueLedgerSkeleton rows={skeletonRows} className={className} />;
  }

  return (
    <ul
      data-slot="queue-ledger-list"
      aria-busy={isRefreshing}
      className={cn(
        "divide-y divide-slate-100 bg-white transition-opacity duration-150",
        isRefreshing && "opacity-60",
        className,
      )}
      {...props}
    >
      {children}
    </ul>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Hairline List Row                                                       */
/* -------------------------------------------------------------------------- */

export interface QueueLedgerRowProps {
  readonly selected?: boolean;
  readonly onClick?: () => void;
  readonly children: React.ReactNode;
  readonly className?: string;
}

export function QueueLedgerRow({
  selected = false,
  onClick,
  children,
  className,
}: QueueLedgerRowProps) {
  return (
    <li
      data-slot="queue-ledger-row"
      data-selected={selected || undefined}
      onClick={onClick}
      className={cn(
        "relative flex flex-col justify-between gap-2 px-5 py-3.5 transition-colors duration-150 sm:flex-row sm:items-center sm:gap-4 sm:px-8",
        onClick && "cursor-pointer",
        selected
          ? "bg-blue-50/55"
          : "bg-white hover:bg-slate-50/80",
        className,
      )}
    >
      {selected ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-[3px] bg-brand-blue"
        />
      ) : null}
      {children}
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Pagination Footer with Loading Support                                  */
/* -------------------------------------------------------------------------- */

export interface QueueLedgerPaginationProps {
  readonly currentPage: number;
  readonly totalItems: number;
  readonly pageSize: number;
  readonly pageSizeOptions?: readonly number[];
  readonly onPageChange: (page: number) => void;
  readonly onPageSizeChange?: (pageSize: number) => void;
  readonly isLoading?: boolean;
  readonly itemUnit?: string;
  readonly className?: string;
}

function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number,
): readonly (number | "ellipsis-left" | "ellipsis-right")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | "ellipsis-left" | "ellipsis-right")[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push("ellipsis-left");
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }
  if (end < totalPages - 1) pages.push("ellipsis-right");
  pages.push(totalPages);
  return pages;
}

export function QueueLedgerPagination({
  currentPage,
  totalItems,
  pageSize,
  pageSizeOptions = [10, 20, 50],
  onPageChange,
  onPageSizeChange,
  isLoading = false,
  itemUnit = "รายการ",
  className,
}: QueueLedgerPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(totalItems, safePage * pageSize);

  const visiblePages = getVisiblePageNumbers(safePage, totalPages);

  return (
    <nav
      aria-label="การแบ่งหน้าข้อมูล"
      data-slot="queue-ledger-pagination"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-slate-50/50 px-5 py-3 sm:px-8",
        className,
      )}
    >
      {/* Left: Range Telemetry & Page Size Selector */}
      <div className="flex flex-wrap items-center gap-3 font-secondary text-xs text-slate-600">
        {isLoading ? (
          <Skeleton className="h-4 w-44 rounded-[6px]" />
        ) : (
          <span className="tabular-nums">
            แสดง{" "}
            <strong className="font-semibold text-slate-900">
              {startIndex.toLocaleString("th-TH")}–
              {endIndex.toLocaleString("th-TH")}
            </strong>{" "}
            จาก{" "}
            <strong className="font-semibold text-slate-900">
              {totalItems.toLocaleString("th-TH")}
            </strong>{" "}
            {itemUnit}
          </span>
        )}

        {onPageSizeChange ? (
          <div className="flex items-center gap-1.5">
            <span>ต่อหน้า</span>
            <Select
              value={String(pageSize)}
              onValueChange={(val) => {
                const parsed = Number.parseInt(val ?? "", 10);
                if (Number.isSafeInteger(parsed) && parsed > 0) {
                  onPageSizeChange(parsed);
                }
              }}
            >
              <SelectTrigger
                aria-label="จำนวนรายการต่อหน้า"
                className="h-9 min-w-[72px] rounded-[6px] border-slate-200 bg-white px-2.5 font-primary text-xs font-semibold text-slate-800 xl:h-8"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="start" className="min-w-[84px] rounded-[8px]">
                {pageSizeOptions.map((opt) => (
                  <SelectItem
                    key={opt}
                    value={String(opt)}
                    className="py-1.5 text-xs font-medium"
                  >
                    {opt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}
      </div>

      {/* Right: Page Buttons */}
      {totalPages > 1 ? (
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="auto"
            disabled={isLoading || safePage <= 1}
            onClick={() => onPageChange(1)}
            aria-label="หน้าแรก"
            className="hidden h-9 w-9 rounded-[6px] border-slate-200 bg-white p-0 text-slate-700 hover:bg-slate-50 sm:inline-flex xl:h-8 xl:w-8"
          >
            <ChevronsLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="auto"
            disabled={isLoading || safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            aria-label="หน้าก่อนหน้า"
            className="h-9 gap-1 rounded-[6px] border-slate-200 bg-white px-2.5 font-primary text-xs font-semibold text-slate-700 hover:bg-slate-50 xl:h-8"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">ก่อนหน้า</span>
          </Button>

          <div className="flex items-center gap-1">
            {visiblePages.map((entry) =>
              typeof entry === "number" ? (
                <button
                  key={entry}
                  type="button"
                  disabled={isLoading}
                  aria-current={entry === safePage ? "page" : undefined}
                  onClick={() => onPageChange(entry)}
                  className={cn(
                    "inline-flex h-9 min-w-9 cursor-pointer items-center justify-center rounded-[6px] border px-2 font-primary text-xs font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue disabled:opacity-50 xl:h-8 xl:min-w-8",
                    entry === safePage
                      ? "border-navy-surface bg-navy-surface text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                  )}
                >
                  {entry}
                </button>
              ) : (
                <span
                  key={entry}
                  aria-hidden="true"
                  className="px-1 font-primary text-xs text-slate-400"
                >
                  …
                </span>
              ),
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="auto"
            disabled={isLoading || safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            aria-label="หน้าถัดไป"
            className="h-9 gap-1 rounded-[6px] border-slate-200 bg-white px-2.5 font-primary text-xs font-semibold text-slate-700 hover:bg-slate-50 xl:h-8"
          >
            <span className="hidden sm:inline">ถัดไป</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="auto"
            disabled={isLoading || safePage >= totalPages}
            onClick={() => onPageChange(totalPages)}
            aria-label="หน้าสุดท้าย"
            className="hidden h-9 w-9 rounded-[6px] border-slate-200 bg-white p-0 text-slate-700 hover:bg-slate-50 sm:inline-flex xl:h-8 xl:w-8"
          >
            <ChevronsRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </nav>
  );
}
