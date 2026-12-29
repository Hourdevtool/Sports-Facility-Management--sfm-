"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  FileText,
  MapPin,
  RefreshCw,
  User,
  Wrench,
  X,
} from "lucide-react";

import {
  formatCurrencyTHB,
  formatThaiDateTime,
  getRepairProgressInfo,
  REPAIR_SEVERITY_META,
  REPAIR_STATUS_META,
  stripHtmlTags,
} from "@/app/components/staff/maintenance/maintenanceLabels";
import { Button, buttonVariants } from "@/app/components/ui/Button";
import { Card } from "@/app/components/ui/Card";
import {
  GuidedSearchInput,
  type GuidedSearchSuggestion,
} from "@/app/components/ui/GuidedSearchInput";
import {
  Progress,
  ProgressIndicator,
  ProgressTrack,
} from "@/app/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type {
  RepairSeverity,
  RepairStatus,
  StaffMaintenanceListDTO,
} from "@/types/report";

interface StaffMaintenanceWorkspaceProps {
  readonly initialData: StaffMaintenanceListDTO;
  readonly initialError: string | null;
  readonly isAdmin: boolean;
}

type StatusFilter = "ALL" | RepairStatus;
type SeverityFilter = "ALL" | RepairSeverity;
type SortMode = "URGENCY_DESC" | "NEWEST" | "OLDEST";

const SEARCH_HINTS: readonly string[] = [
  "ไฟดับ",
  "ตาข่าย",
  "อุปกรณ์ชำรุด",
  "พื้นสนาม",
];

const STATUS_FILTER_OPTIONS: readonly {
  readonly value: StatusFilter;
  readonly label: string;
}[] = [
  { value: "ALL", label: "ทั้งหมด" },
  { value: "REPORTED", label: "รอประเมิน" },
  { value: "PENDING_APPROVAL", label: "รออนุมัติงบ" },
  { value: "IN_PROGRESS", label: "กำลังซ่อม" },
  { value: "COMPLETED", label: "เสร็จสิ้น" },
];

const SEVERITY_FILTER_OPTIONS: readonly {
  readonly value: SeverityFilter;
  readonly label: string;
}[] = [
  { value: "ALL", label: "ความเสียหาย: ทั้งหมด" },
  { value: "URGENT", label: "ด่วนมาก" },
  { value: "HIGH", label: "สูง" },
  { value: "MEDIUM", label: "ปานกลาง" },
  { value: "LOW", label: "ต่ำ" },
];

const SORT_OPTIONS: readonly {
  readonly value: SortMode;
  readonly label: string;
}[] = [
  { value: "URGENCY_DESC", label: "เรียง: เร่งด่วนสุดก่อน" },
  { value: "NEWEST", label: "เรียง: แจ้งล่าสุดก่อน" },
  { value: "OLDEST", label: "เรียง: แจ้งเก่าสุดก่อน" },
];

function parseStatusParam(raw: string | null): StatusFilter {
  if (
    raw === "REPORTED" ||
    raw === "PENDING_APPROVAL" ||
    raw === "IN_PROGRESS" ||
    raw === "COMPLETED"
  ) {
    return raw;
  }
  return "ALL";
}

function parseSeverityParam(raw: string | null): SeverityFilter {
  if (raw === "LOW" || raw === "MEDIUM" || raw === "HIGH" || raw === "URGENT") {
    return raw;
  }
  return "ALL";
}

function parseSortParam(raw: string | null): SortMode {
  if (raw === "NEWEST" || raw === "OLDEST" || raw === "URGENCY_DESC") {
    return raw;
  }
  return "URGENCY_DESC";
}

export function StaffMaintenanceWorkspace({
  initialData,
  initialError,
  isAdmin,
}: StaffMaintenanceWorkspaceProps) {
  // พื้นที่จัดการคิวงานแจ้งซ่อม ใช้ base Card, GuidedSearchInput และ shadcn Progress
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [data, setData] = useState<StaffMaintenanceListDTO>(initialData);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const searchQuery = searchParams.get("q") ?? "";
  const statusFilter = parseStatusParam(searchParams.get("status"));
  const severityFilter = parseSeverityParam(searchParams.get("severity"));
  const sortMode = parseSortParam(searchParams.get("sort"));
  const facilityFilter = searchParams.get("facility") ?? "ALL";

  const updateUrlParam = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      Object.entries(updates).forEach(([key, val]) => {
        if (val === null || val === "" || val === "ALL") {
          next.delete(key);
        } else {
          next.set(key, val);
        }
      });
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const facilityOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of data.items) {
      map.set(String(item.facilityId), item.facilityName);
    }
    return [
      { value: "ALL", label: "สนาม: ทั้งหมด" },
      ...Array.from(map.entries()).map(([value, label]) => ({ value, label })),
    ];
  }, [data.items]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const response = await fetch("/api/staff/maintenance", {
        method: "GET",
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly data?: StaffMaintenanceListDTO;
        readonly message?: string;
      } | null;

      if (!response.ok || !body?.ok || !body.data) {
        const message = body?.message ?? "ไม่สามารถอัปเดตรายการแจ้งซ่อมได้";
        setLoadError(message);
        notify.error(message);
        return;
      }
      setLoadError(null);
      setData(body.data);
      notify.success("อัปเดตรายการแจ้งซ่อมล่าสุดแล้ว");
    } catch {
      const message = "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง";
      setLoadError(message);
      notify.error(message);
    } finally {
      setIsRefreshing(false);
    }
  };

  const filteredItems = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    const list = data.items.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (severityFilter !== "ALL" && item.severityLevel !== severityFilter) {
        return false;
      }
      if (
        isAdmin &&
        facilityFilter !== "ALL" &&
        String(item.facilityId) !== facilityFilter
      ) {
        return false;
      }
      if (!keyword) return true;
      return (
        item.title.toLowerCase().includes(keyword) ||
        stripHtmlTags(item.description).toLowerCase().includes(keyword) ||
        item.facilityName.toLowerCase().includes(keyword) ||
        String(item.repairId).includes(keyword)
      );
    });

    return [...list].sort((a, b) => {
      if (sortMode === "NEWEST") {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortMode === "OLDEST") {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      const aDone = a.status === "COMPLETED" ? 1 : 0;
      const bDone = b.status === "COMPLETED" ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      const weightDiff =
        REPAIR_SEVERITY_META[b.severityLevel].priorityWeight -
        REPAIR_SEVERITY_META[a.severityLevel].priorityWeight;
      if (weightDiff !== 0) return weightDiff;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [
    data.items,
    facilityFilter,
    isAdmin,
    searchQuery,
    severityFilter,
    sortMode,
    statusFilter,
  ]);

  const currentQueryString = searchParams.toString();

  const buildDetailHref = useCallback(
    (repairId: number) =>
      currentQueryString
        ? `/staff/maintenance/${repairId}?back=${encodeURIComponent(currentQueryString)}`
        : `/staff/maintenance/${repairId}`,
    [currentQueryString],
  );

  const searchSuggestions = useMemo<readonly GuidedSearchSuggestion[]>(() => {
    const keyword = searchQuery.trim().toLowerCase();
    if (!keyword) return [];
    return filteredItems.slice(0, 5).map((item) => {
      const statusMeta = REPAIR_STATUS_META[item.status];
      return {
        id: String(item.repairId),
        title: item.title,
        subtitle: item.facilityName,
        meta: `#${item.repairId}`,
        badge: (
          <span
            className={cn(
              "inline-flex items-center rounded-[6px] border px-2 py-0.5 font-secondary text-xs font-semibold",
              statusMeta.badgeClass,
            )}
          >
            {statusMeta.label}
          </span>
        ),
      };
    });
  }, [filteredItems, searchQuery]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    statusFilter !== "ALL" ||
    severityFilter !== "ALL" ||
    (isAdmin && facilityFilter !== "ALL");

  const resetFilters = () => {
    router.replace(pathname, { scroll: false });
  };

  return (
    <section aria-labelledby="staff-maintenance-heading" className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            id="staff-maintenance-heading"
            className="font-primary text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl"
          >
            รายการแจ้งซ่อม
          </h1>
          <p className="mt-1 font-secondary text-sm text-slate-600">
            {isAdmin
              ? "ติดตามขั้นตอนประเมินความเสียหายและขออนุมัติงบประมาณจากทุกสนาม"
              : data.facilityName
                ? `คิวงานซ่อมบำรุงสนาม: ${data.facilityName} · ประเมินความเสียหายและส่งขออนุมัติงบตามระเบียบ`
                : "ยังไม่มีสนามที่ได้รับมอบหมายในความดูแล"}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="auto"
          disabled={isRefreshing}
          onClick={() => void handleRefresh()}
          className="h-10 gap-2 rounded-[6px] border-slate-300 bg-white px-3.5 font-secondary text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          <RefreshCw
            className={cn("h-4 w-4", isRefreshing && "animate-spin")}
            aria-hidden="true"
          />
          <span>{isRefreshing ? "กำลังโหลด..." : "รีเฟรช"}</span>
        </Button>
      </div>

      {/* Explicit API Load Error Banner */}
      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-red-200 bg-red-50 px-4 py-3 text-destructive"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-secondary text-sm font-medium">
              {loadError}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="auto"
            disabled={isRefreshing}
            onClick={() => void handleRefresh()}
            className="h-9 rounded-[6px] border-red-300 bg-white px-3 font-secondary text-xs font-semibold text-destructive hover:bg-red-100/60"
          >
            ลองโหลดใหม่
          </Button>
        </div>
      ) : null}

      {/* Filter & Guided Search Bar */}
      <Card
        variant="default"
        size="full"
        className="z-20 select-auto space-y-3 rounded-[8px] border-slate-200 p-3.5 shadow-none sm:p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="กรองตามขั้นตอนงานซ่อม"
            className="flex flex-wrap items-center gap-1.5"
          >
            {STATUS_FILTER_OPTIONS.map((option) => {
              const count =
                option.value === "ALL"
                  ? data.summary.total
                  : option.value === "REPORTED"
                    ? data.summary.reported
                    : option.value === "PENDING_APPROVAL"
                      ? data.summary.pendingApproval
                      : option.value === "IN_PROGRESS"
                        ? data.summary.inProgress
                        : data.summary.completed;
              const isSelected = statusFilter === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() =>
                    updateUrlParam({
                      status: option.value === "ALL" ? null : option.value,
                    })
                  }
                  className={cn(
                    "inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-[6px] border px-3 py-1.5 font-secondary text-xs font-medium transition-colors",
                    isSelected
                      ? "border-navy-surface bg-navy-surface text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100",
                  )}
                >
                  <span>{option.label}</span>
                  <span
                    className={cn(
                      "rounded-[4px] px-1.5 py-0.5 text-xs font-semibold tabular-nums",
                      isSelected
                        ? "bg-white/15 text-white"
                        : "bg-white text-slate-700",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex cursor-pointer items-center gap-1 rounded-[6px] px-2.5 py-1.5 font-secondary text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ล้างตัวกรอง</span>
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:items-center">
          <div className="flex-1">
            <GuidedSearchInput
              value={searchQuery}
              onChange={(nextValue) =>
                updateUrlParam({ q: nextValue || null })
              }
              placeholder="ค้นหารหัส #ID, หัวข้อ, รายละเอียด หรือชื่อสนาม..."
              ariaLabel="ค้นหารายการแจ้งซ่อม"
              hints={SEARCH_HINTS}
              hintsLabel="คำค้นหายอดนิยม (คลิกเพื่อค้นหา)"
              suggestions={searchSuggestions}
              onSelectSuggestion={(suggestion) => {
                const parsedId = Number.parseInt(suggestion.id, 10);
                if (Number.isSafeInteger(parsedId) && parsedId > 0) {
                  router.push(buildDetailHref(parsedId));
                }
              }}
              className="[&>div:first-child]:min-h-11 [&>div:first-child]:rounded-[6px] [&>div:first-child]:border-slate-300"
            />
          </div>

          {isAdmin && facilityOptions.length > 2 ? (
            <Select
              value={facilityFilter}
              items={facilityOptions}
              onValueChange={(nextValue) =>
                updateUrlParam({
                  facility:
                    !nextValue || nextValue === "ALL" ? null : nextValue,
                })
              }
            >
              <SelectTrigger
                aria-label="กรองตามสนามกีฬา"
                className="h-11 min-w-[170px] rounded-[6px] border-slate-300 bg-white px-3 font-secondary text-sm text-slate-800"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent
                align="end"
                className="w-[var(--anchor-width)] rounded-[8px]"
              >
                {facilityOptions.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    className="py-2 text-sm font-normal"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          <Select
            value={severityFilter}
            items={SEVERITY_FILTER_OPTIONS}
            onValueChange={(nextValue) =>
              updateUrlParam({
                severity: !nextValue || nextValue === "ALL" ? null : nextValue,
              })
            }
          >
            <SelectTrigger
              aria-label="กรองตามระดับความเสียหาย"
              className="h-11 min-w-[175px] rounded-[6px] border-slate-300 bg-white px-3 font-secondary text-sm text-slate-800"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              align="end"
              className="w-[var(--anchor-width)] rounded-[8px]"
            >
              {SEVERITY_FILTER_OPTIONS.map((option) => (
                <SelectItem
                  key={option.value}
                  value={option.value}
                  className="py-2 text-sm font-normal"
                >
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={sortMode}
            items={SORT_OPTIONS}
            onValueChange={(nextValue) =>
              updateUrlParam({
                sort:
                  !nextValue || nextValue === "URGENCY_DESC" ? null : nextValue,
              })
            }
          >
            <SelectTrigger
              aria-label="เรียงลำดับรายการแจ้งซ่อม"
              className="h-11 min-w-[185px] rounded-[6px] border-slate-300 bg-white px-3 font-secondary text-sm text-slate-800"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              align="end"
              className="w-[var(--anchor-width)] rounded-[8px]"
            >
              {SORT_OPTIONS.map((option) => (
                <SelectItem
                  key={option.value}
                  value={option.value}
                  className="py-2 text-sm font-normal"
                >
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* Result Count Bar */}
      {data.items.length > 0 ? (
        <div className="flex items-center justify-between font-secondary text-xs text-slate-600">
          <p className="tabular-nums">
            {hasActiveFilters
              ? `แสดง ${filteredItems.length} จาก ${data.items.length} รายการ`
              : `ทั้งหมด ${data.items.length} รายการ`}
          </p>
        </div>
      ) : null}

      {/* Operate Queue Grid */}
      {filteredItems.length === 0 ? (
        <Card
          variant="default"
          size="full"
          className="select-auto items-center justify-center rounded-[8px] border-dashed border-slate-300 px-6 py-14 text-center shadow-none"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-[8px] bg-slate-100 text-slate-600">
            <Wrench className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-3.5 font-primary text-lg font-bold text-slate-900">
            {loadError
              ? "ไม่สามารถแสดงรายการได้ในขณะนี้"
              : hasActiveFilters
                ? "ไม่พบรายการแจ้งซ่อมที่ตรงกับตัวกรอง"
                : "ยังไม่มีรายการแจ้งซ่อมในขณะนี้"}
          </h2>
          <p className="mt-1 max-w-md font-secondary text-sm text-slate-600">
            {loadError
              ? "กรุณากดลองโหลดใหม่อีกครั้งเพื่อดึงข้อมูลล่าสุดจากระบบ"
              : hasActiveFilters
                ? "ลองปรับคำค้นหาหรือล้างตัวกรองเพื่อดูรายการแจ้งซ่อมทั้งหมด"
                : "เมื่อผู้ใช้งานแจ้งปัญหาของสนามที่ท่านดูแล รายการจะมาแสดงที่นี่"}
          </p>
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="outline"
              size="auto"
              onClick={resetFilters}
              className="mt-4 h-9 rounded-[6px] border-slate-300 px-3.5 font-secondary text-xs font-semibold text-slate-800"
            >
              ล้างตัวกรองทั้งหมด
            </Button>
          ) : null}
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => {
            const statusMeta = REPAIR_STATUS_META[item.status];
            const severityMeta = REPAIR_SEVERITY_META[item.severityLevel];
            const progress = getRepairProgressInfo(item);
            const summaryText = stripHtmlTags(item.description);
            const detailHref = buildDetailHref(item.repairId);

            return (
              <Card
                key={item.repairId}
                variant="default"
                size="auto"
                className="select-auto rounded-[8px] border-slate-200 p-4 shadow-none hover:border-slate-300"
              >
                <div>
                  {/* Top Row: Severity + ID + Status */}
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-[6px] border px-2 py-0.5 font-secondary text-xs font-semibold",
                          severityMeta.badgeClass,
                        )}
                      >
                        {severityMeta.label}
                      </span>
                      <span className="font-secondary text-xs font-medium text-slate-500 tabular-nums">
                        #{item.repairId}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-[6px] border px-2 py-0.5 font-secondary text-xs font-semibold",
                        progress.isRejected
                          ? "border-red-200 bg-red-50 text-destructive"
                          : statusMeta.badgeClass,
                      )}
                    >
                      {progress.isRejected ? "งบถูกตีกลับ" : statusMeta.label}
                    </span>
                  </div>

                  {/* Middle: Compact Info + Optional 72x72 Thumbnail */}
                  <div className="mt-3 flex items-start gap-3">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="size-[72px] shrink-0 rounded-[6px] border border-slate-200 object-cover"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 font-secondary text-xs font-medium text-brand-blue">
                        <MapPin
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.facilityName}</span>
                      </div>
                      <h2 className="mt-1 line-clamp-2 font-primary text-base font-bold leading-snug text-slate-900">
                        {item.title}
                      </h2>
                    </div>
                  </div>

                  {summaryText ? (
                    <p className="mt-2.5 line-clamp-2 font-secondary text-xs leading-relaxed text-slate-600">
                      {summaryText}
                    </p>
                  ) : null}
                </div>

                <div className="pt-3">
                  {/* Compact shadcn Progress Indicator */}
                  <div className="space-y-1.5 border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between gap-2 font-secondary text-xs">
                      <span
                        className={cn(
                          "truncate font-medium",
                          progress.isRejected
                            ? "text-destructive"
                            : "text-slate-700",
                        )}
                      >
                        {progress.label}
                      </span>
                      <span className="shrink-0 font-semibold text-slate-600 tabular-nums">
                        {progress.percent}%
                      </span>
                    </div>
                    <Progress
                      value={progress.percent}
                      aria-label={`ความคืบหน้างานซ่อม #${item.repairId}: ${progress.label}`}
                      className="gap-0"
                    >
                      <ProgressTrack className="h-1.5 bg-slate-100">
                        <ProgressIndicator
                          className={cn(
                            progress.isRejected
                              ? "bg-destructive"
                              : item.status === "COMPLETED"
                                ? "bg-emerald-600"
                                : "bg-brand-blue",
                          )}
                        />
                      </ProgressTrack>
                    </Progress>
                  </div>

                  {/* Operational Metadata Strip */}
                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-secondary text-xs text-slate-600">
                    {item.status === "COMPLETED" ? (
                      <span className="inline-flex items-center gap-1">
                        <FileText
                          className="h-3.5 w-3.5 text-emerald-600"
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-slate-900 tabular-nums">
                          จ่ายจริง {formatCurrencyTHB(item.actualCost)}
                        </span>
                      </span>
                    ) : item.estimatedAmount !== null ? (
                      <span className="inline-flex items-center gap-1">
                        <FileText
                          className="h-3.5 w-3.5 text-slate-500"
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-slate-900 tabular-nums">
                          งบที่ขอ {formatCurrencyTHB(item.estimatedAmount)}
                        </span>
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1">
                      <User
                        className="h-3.5 w-3.5 text-slate-500"
                        aria-hidden="true"
                      />
                      <span className="max-w-[120px] truncate">
                        {item.reporterName ?? "ไม่ระบุตัวตน"}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock
                        className="h-3.5 w-3.5 text-slate-500"
                        aria-hidden="true"
                      />
                      <span>{formatThaiDateTime(item.createdAt)}</span>
                    </span>
                  </div>

                  {/* Bottom CTA: Primary only for actionable states, Outline for waiting/done */}
                  <div className="pt-3.5">
                    {(() => {
                      const isActionable =
                        item.status === "REPORTED" ||
                        progress.isRejected ||
                        item.status === "IN_PROGRESS";
                      const ctaLabel =
                        item.status === "REPORTED" || progress.isRejected
                          ? "ประเมินความเสียหาย / ขอใช้งบ"
                          : item.status === "IN_PROGRESS"
                            ? "บันทึกผลซ่อมและปิดงาน"
                            : item.status === "PENDING_APPROVAL"
                              ? "ติดตามสถานะคำขอ"
                              : "ดูประวัติงานซ่อม";

                      return (
                        <Link
                          href={detailHref}
                          className={cn(
                            buttonVariants({
                              variant: isActionable ? "primary" : "outline",
                              size: "full",
                            }),
                            "min-h-10 gap-1.5 rounded-[6px] px-3 font-primary text-xs font-bold shadow-none",
                            !isActionable &&
                              "border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
                          )}
                        >
                          <span>{ctaLabel}</span>
                          <ArrowRight
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </Link>
                      );
                    })()}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
