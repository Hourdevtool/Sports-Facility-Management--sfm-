"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  Lightbulb,
  Search,
  X,
} from "lucide-react";

import { BentoCard } from "@/app/components/dashboard/kit/BentoCard";
import { MiniSparkline } from "@/app/components/dashboard/kit/MiniSparkline";
import { Badge, type BadgeProps } from "@/app/components/ui/badge";
import { Checkbox } from "@/app/components/ui/checkbox";
import {
  Collapsible,
  CollapsibleContent,
} from "@/app/components/ui/collapsible";
import { Input } from "@/app/components/ui/input";
import {
  Table,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";
import { cn } from "@/lib/utils";
import type {
  ExpandableInsightTableProps,
  SemanticTone,
} from "@/types/ui/dashboard-kit";

type SortDirection = "asc" | "desc";

interface SortState {
  readonly key: string;
  readonly direction: SortDirection;
}

function getBadgeVariant(tone: SemanticTone | undefined): BadgeProps["variant"] {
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

function getInsightBannerClasses(tone: SemanticTone | undefined): string {
  switch (tone) {
    case "warning":
      return "border-gold-300 bg-gold-50 text-gold-900";
    case "danger":
      return "border-red-200/80 bg-red-50/70 text-red-900";
    case "success":
      return "border-emerald-200/80 bg-emerald-50/60 text-emerald-900";
    case "brand":
    case "navy":
    case "neutral":
    default:
      return "border-blue-200/80 bg-blue-50/50 text-slate-800";
  }
}

function getInsightIconClass(tone: SemanticTone | undefined): string {
  switch (tone) {
    case "warning":
      return "text-gold-700";
    case "danger":
      return "text-red-700";
    case "success":
      return "text-emerald-700";
    case "brand":
    case "navy":
    case "neutral":
    default:
      return "text-brand-blue";
  }
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  return target.isContentEditable;
}

function hasOpenOverlay(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return Boolean(
    document.querySelector(
      '[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]'
    )
  );
}

function isMissingSortValue(value: number | string | undefined): boolean {
  if (value === undefined || value === null || value === "") {
    return true;
  }
  if (typeof value === "number") {
    return !Number.isFinite(value);
  }
  return false;
}

export function ExpandableInsightTable({
  title,
  subtitle,
  href,
  columns,
  rows,
  searchPlaceholder = "ค้นหารายการ...",
  selectable = true,
  emptyText = "ไม่พบรายการที่ตรงกับคำค้นหา",
  className,
}: ExpandableInsightTableProps) {
  const tableInstanceId = React.useId();
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [sortState, setSortState] = React.useState<SortState | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [expandedIds, setExpandedIds] = React.useState<ReadonlySet<string>>(
    () =>
      new Set(rows.filter((row) => row.defaultExpanded).map((row) => row.id))
  );

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (hasOpenOverlay()) {
        return;
      }

      if (event.key === "Escape") {
        if (searchQuery.trim().length > 0) {
          if (
            !isEditableElement(event.target) ||
            event.target === searchInputRef.current
          ) {
            event.preventDefault();
            setSearchQuery("");
          }
        }
        return;
      }

      if (event.key === "/" && !isEditableElement(event.target)) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [searchQuery]);

  const filteredAndSortedRows = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = query
      ? rows.filter(
          (row) =>
            row.title.toLowerCase().includes(query) ||
            row.categoryLabel.toLowerCase().includes(query) ||
            row.insightText.toLowerCase().includes(query)
        )
      : rows;

    if (!sortState) {
      return filtered;
    }

    const { key, direction } = sortState;
    return [...filtered].sort((a, b) => {
      const aRaw = a.sortValues?.[key] ?? a.cells[key];
      const bRaw = b.sortValues?.[key] ?? b.cells[key];

      const aMissing = isMissingSortValue(aRaw);
      const bMissing = isMissingSortValue(bRaw);
      if (aMissing && bMissing) {
        return 0;
      }
      if (aMissing) {
        return 1;
      }
      if (bMissing) {
        return -1;
      }

      let comparison = 0;
      if (typeof aRaw === "number" && typeof bRaw === "number") {
        comparison = aRaw - bRaw;
      } else {
        comparison = String(aRaw).localeCompare(String(bRaw), "th", {
          numeric: true,
        });
      }

      return direction === "asc" ? comparison : -comparison;
    });
  }, [rows, searchQuery, sortState]);

  const toggleSort = (key: string) => {
    setSortState((prev) => {
      if (!prev || prev.key !== key) {
        return { key, direction: "asc" };
      }
      if (prev.direction === "asc") {
        return { key, direction: "desc" };
      }
      return null;
    });
  };

  const toggleRow = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  const visibleRowIds = filteredAndSortedRows.map((row) => row.id);
  const allVisibleSelected =
    visibleRowIds.length > 0 &&
    visibleRowIds.every((id) => selectedIds.has(id));

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        for (const id of visibleRowIds) {
          next.add(id);
        }
      } else {
        for (const id of visibleRowIds) {
          next.delete(id);
        }
      }
      return next;
    });
  };

  const selectedVisibleCount = visibleRowIds.filter((id) =>
    selectedIds.has(id)
  ).length;
  const totalColumns = 1 + (selectable ? 1 : 0) + columns.length + 1;

  return (
    <BentoCard
      title={title}
      subtitle={subtitle}
      href={href}
      className={className}
      contentClassName="mt-3"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <Input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label="ค้นหารายการในตาราง"
            className="h-11 rounded-[10px] border-slate-200/90 bg-slate-50/80 pr-12 pl-9 text-xs sm:h-9 sm:pr-9"
          />
          {searchQuery.length > 0 ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="ล้างคำค้นหา"
              className="absolute top-1/2 right-0 inline-flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 sm:right-1 sm:size-7"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-secondary text-xs font-medium text-slate-500 sm:inline-block"
            >
              /
            </kbd>
          )}
        </div>

        {selectable && selectedVisibleCount > 0 ? (
          <Badge variant="primary" className="rounded-full px-2.5 py-1">
            เลือกแล้ว {selectedVisibleCount} รายการ
          </Badge>
        ) : null}
      </div>

      {filteredAndSortedRows.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center">
          <p className="font-secondary text-sm text-slate-500">{emptyText}</p>
          {searchQuery.length > 0 ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-3 font-primary text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 sm:min-h-8"
            >
              แสดงทั้งหมด
            </button>
          ) : null}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200/80">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-slate-50/70">
                {selectable ? (
                  <TableHead className="w-10 px-3">
                    <Checkbox
                      checked={allVisibleSelected}
                      onCheckedChange={(checked) =>
                        toggleSelectAll(Boolean(checked))
                      }
                      aria-label="เลือกทุกรายการในหน้านี้"
                    />
                  </TableHead>
                ) : null}

                <TableHead className="min-w-[180px]">รายการ / สถานะ</TableHead>

                {columns.map((column) => {
                  const isSorted = sortState?.key === column.key;
                  const alignClass =
                    column.align === "right"
                      ? "text-right"
                      : column.align === "center"
                        ? "text-center"
                        : "text-left";
                  const ariaSort: React.AriaAttributes["aria-sort"] =
                    column.sortable
                      ? isSorted
                        ? sortState.direction === "asc"
                          ? "ascending"
                          : "descending"
                        : "none"
                      : undefined;

                  return (
                    <TableHead
                      key={column.key}
                      aria-sort={ariaSort}
                      className={cn(
                        alignClass,
                        column.hideOnMobile && "hidden md:table-cell"
                      )}
                    >
                      {column.sortable ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(column.key)}
                          className={cn(
                            "inline-flex min-h-11 cursor-pointer items-center gap-1 font-secondary text-xs font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 sm:min-h-8",
                            column.align === "right" && "ml-auto",
                            column.align === "center" && "mx-auto"
                          )}
                        >
                          <span>{column.label}</span>
                          {isSorted && sortState.direction === "asc" ? (
                            <ArrowUp
                              className="size-3.5 text-brand-blue"
                              aria-hidden="true"
                            />
                          ) : isSorted && sortState.direction === "desc" ? (
                            <ArrowDown
                              className="size-3.5 text-brand-blue"
                              aria-hidden="true"
                            />
                          ) : (
                            <ArrowUpDown
                              className="size-3.5 text-slate-500"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      ) : (
                        column.label
                      )}
                    </TableHead>
                  );
                })}

                <TableHead className="w-[112px] text-right">แนวโน้ม</TableHead>
              </TableRow>
            </TableHeader>

            {filteredAndSortedRows.map((row) => {
              const isOpen = expandedIds.has(row.id);
              const isSelected = selectedIds.has(row.id);
              const panelId = `${tableInstanceId}-panel-${row.id}`;

              return (
                <Collapsible
                  key={row.id}
                  open={isOpen}
                  render={
                    <tbody className="border-b border-slate-200/70 bg-white last:border-b-0" />
                  }
                >
                  <TableRow
                    data-state={isSelected ? "selected" : undefined}
                    className={cn(isOpen && "bg-slate-50/50")}
                  >
                    {selectable ? (
                      <TableCell className="w-10 px-3">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(checked) =>
                            toggleSelectRow(row.id, Boolean(checked))
                          }
                          aria-label={`เลือก ${row.title}`}
                        />
                      </TableCell>
                    ) : null}

                    <TableCell>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleRow(row.id)}
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          aria-label={
                            isOpen
                              ? `ซ่อนคำแนะนำของ ${row.title}`
                              : `ดูคำแนะนำของ ${row.title}`
                          }
                          className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 sm:min-h-8 sm:min-w-8 motion-reduce:transition-none"
                        >
                          {isOpen ? (
                            <ChevronDown
                              className="size-4 text-brand-blue"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronRight
                              className="size-4"
                              aria-hidden="true"
                            />
                          )}
                        </button>

                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="truncate font-primary text-sm font-semibold text-slate-900">
                            {row.title}
                          </span>
                          <Badge
                            variant={getBadgeVariant(row.categoryTone)}
                            className="rounded-full px-2 py-0.5 text-xs"
                          >
                            {row.categoryIcon}
                            <span>{row.categoryLabel}</span>
                          </Badge>
                        </div>
                      </div>
                    </TableCell>

                    {columns.map((column) => (
                      <TableCell
                        key={column.key}
                        className={cn(
                          "font-secondary text-xs font-medium text-slate-700 tabular-nums sm:text-sm",
                          column.align === "right" && "text-right",
                          column.align === "center" && "text-center",
                          column.hideOnMobile && "hidden md:table-cell"
                        )}
                      >
                        {row.cells[column.key] ?? "-"}
                      </TableCell>
                    ))}

                    <TableCell className="text-right">
                      <div className="flex justify-end">
                        <MiniSparkline
                          data={row.sparkline}
                          tone={row.sparklineTone}
                          ariaLabel={`แนวโน้มของ ${row.title}`}
                        />
                      </div>
                    </TableCell>
                  </TableRow>

                  <TableRow className="border-0 hover:bg-transparent">
                    <TableCell colSpan={totalColumns} className="border-0 p-0">
                      <CollapsibleContent id={panelId}>
                        <div className="px-4 pt-0.5 pb-3.5">
                          <div
                            className={cn(
                              "flex flex-col gap-2 rounded-lg border px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between",
                              getInsightBannerClasses(row.insightTone)
                            )}
                          >
                            <div className="flex items-start gap-2 font-secondary text-xs leading-relaxed">
                              <Lightbulb
                                className={cn(
                                  "mt-0.5 size-4 shrink-0",
                                  getInsightIconClass(row.insightTone)
                                )}
                                aria-hidden="true"
                              />
                              <span>{row.insightText}</span>
                            </div>

                            {row.detailHref ? (
                              <Link
                                href={row.detailHref}
                                className="inline-flex min-h-11 shrink-0 items-center gap-1 self-start rounded-md px-2 font-primary text-xs font-semibold text-brand-blue underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 sm:min-h-8 sm:self-center"
                              >
                                <span>
                                  {row.detailLinkLabel ?? "ดูรายละเอียด"}
                                </span>
                                <ArrowRight
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      </CollapsibleContent>
                    </TableCell>
                  </TableRow>
                </Collapsible>
              );
            })}
          </Table>
        </div>
      )}
    </BentoCard>
  );
}
