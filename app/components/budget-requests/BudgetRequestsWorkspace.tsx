"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
  XCircle,
} from "lucide-react";

import { KpiMetricStrip } from "@/app/components/dashboard/kit/KpiMetricStrip";
import { formatCurrencyTHB } from "@/app/components/staff/maintenance/maintenanceLabels";
import { Button, buttonVariants } from "@/app/components/ui/Button";
import {
  GuidedSearchInput,
  type GuidedSearchQuickFilter,
  type GuidedSearchSuggestion,
} from "@/app/components/ui/GuidedSearchInput";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import {
  StatusBadge,
  type StatusBadgeVariant,
} from "@/app/components/ui/StatusBadge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/components/ui/table";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/auth";
import type {
  BudgetRequestDTO,
  BudgetRequestListDTO,
} from "@/types/budget-request";
import type { BudgetRequestStatus } from "@/types/report";
import type { KpiStripItem } from "@/types/ui/dashboard-kit";

interface BudgetRequestsWorkspaceProps {
  readonly initialData: BudgetRequestListDTO;
  readonly initialError: string | null;
  readonly userRole: UserRole;
}

type StatusFilter = "ALL" | BudgetRequestStatus;

const STATUS_META: Readonly<
  Record<
    BudgetRequestStatus,
    { readonly label: string; readonly variant: StatusBadgeVariant }
  >
> = {
  PENDING: { label: "รออนุมัติ", variant: "pending" },
  APPROVED: { label: "อนุมัติแล้ว", variant: "active" },
  REJECTED: { label: "ไม่อนุมัติ", variant: "suspended" },
};

const STATUS_FILTER_OPTIONS: readonly {
  readonly value: StatusFilter;
  readonly label: string;
}[] = [
  { value: "ALL", label: "สถานะ: ทั้งหมด" },
  { value: "PENDING", label: "รออนุมัติ" },
  { value: "APPROVED", label: "อนุมัติแล้ว" },
  { value: "REJECTED", label: "ไม่อนุมัติ" },
];

const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  staff: "เจ้าหน้าที่ดูแลสนาม",
  coach: "โค้ชผู้ฝึกสอน",
  admin: "คณะกรรมการบริหาร",
  user: "ผู้ใช้งานทั่วไป",
};

function formatTwoDigitCount(count: number): string {
  return String(count).padStart(2, "0");
}

function summarizeItemsPreview(request: BudgetRequestDTO): string {
  if (request.items.length === 0) {
    return request.linkedRepairId
      ? `เชื่อมจากงานแจ้งซ่อม #${request.linkedRepairId}`
      : "ไม่มีรายการย่อย";
  }
  const names = request.items
    .slice(0, 2)
    .map((item) => `${item.itemName} ×${item.quantity}`)
    .join(" · ");
  const extra =
    request.items.length > 2 ? ` และอีก ${request.items.length - 2} รายการ` : "";
  return `${names}${extra}`;
}

export function BudgetRequestsWorkspace({
  initialData,
  initialError,
  userRole,
}: BudgetRequestsWorkspaceProps) {
  const router = useRouter();
  const [data, setData] = useState<BudgetRequestListDTO>(initialData);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const isDeletingRef = useRef(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const isAdmin = userRole === "admin";

  const kpiItems = useMemo<readonly KpiStripItem[]>(() => {
    const pendingSum = data.items
      .filter((item) => item.status === "PENDING")
      .reduce((sum, item) => sum + item.totalEstimatedAmount, 0);
    const totalCount = data.summary.total;
    const approvedPercent =
      totalCount > 0
        ? Math.round((data.summary.approved / totalCount) * 100)
        : 0;

    return [
      {
        id: "budget-kpi-pending",
        label: "รออนุมัติ",
        value: formatTwoDigitCount(data.summary.pending),
        unit: "รายการ",
        trend: data.summary.pending > 0 ? "up" : "flat",
        deltaLabel: formatCurrencyTHB(pendingSum),
        comparisonLabel: "ยอดที่รอพิจารณา",
        tone: "brand",
        icon: <Clock className="size-4" aria-hidden="true" />,
        tooltipText: "จำนวนคำขอใช้งบประมาณที่อยู่ระหว่างรอคณะกรรมการพิจารณา",
      },
      {
        id: "budget-kpi-approved",
        label: "อนุมัติแล้ว",
        value: formatTwoDigitCount(data.summary.approved),
        unit: "รายการ",
        trend: data.summary.approved > 0 ? "up" : "flat",
        deltaLabel: `${approvedPercent}%`,
        comparisonLabel: formatCurrencyTHB(data.summary.approvedAmount),
        tone: "success",
        icon: <CheckCircle2 className="size-4" aria-hidden="true" />,
        tooltipText: "คำขอใช้งบประมาณที่ผ่านการอนุมัติแล้วและวงเงินรวมที่อนุมัติ",
      },
      {
        id: "budget-kpi-rejected",
        label: "ไม่อนุมัติ",
        value: formatTwoDigitCount(data.summary.rejected),
        unit: "รายการ",
        trend: data.summary.rejected > 0 ? "down" : "flat",
        deltaLabel:
          data.summary.rejected > 0
            ? `ต้องแก้ไข ${data.summary.rejected}`
            : "ไม่มีคำขอถูกตีกลับ",
        comparisonLabel: "จากทั้งหมดในรายการ",
        tone: data.summary.rejected > 0 ? "danger" : "neutral",
        icon: <XCircle className="size-4" aria-hidden="true" />,
        tooltipText:
          "คำขอที่ไม่ผ่านการอนุมัติ สามารถกดแก้ไขรายการและส่งขออนุมัติใหม่ได้",
      },
    ];
  }, [data.items, data.summary]);

  const filteredItems = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    const normalizedIdKeyword = keyword.replace(/^#/, "");

    return data.items.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) {
        return false;
      }
      if (!keyword) return true;
      return (
        item.title.toLowerCase().includes(keyword) ||
        item.requesterName.toLowerCase().includes(keyword) ||
        (normalizedIdKeyword !== "" &&
          String(item.requestId).includes(normalizedIdKeyword)) ||
        item.items.some((sub) => sub.itemName.toLowerCase().includes(keyword))
      );
    });
  }, [data.items, searchQuery, statusFilter]);

  const searchSuggestions = useMemo<readonly GuidedSearchSuggestion[]>(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return [];

    return filteredItems.slice(0, 5).map((item) => {
      const statusMeta = STATUS_META[item.status];
      return {
        id: String(item.requestId),
        title: item.title,
        subtitle: summarizeItemsPreview(item),
        meta: formatCurrencyTHB(item.totalEstimatedAmount),
        badge: (
          <StatusBadge
            variant={statusMeta.variant}
            label={statusMeta.label}
            surface="pill"
          />
        ),
      };
    });
  }, [filteredItems, searchQuery]);

  const quickFilters = useMemo<readonly GuidedSearchQuickFilter[]>(
    () =>
      STATUS_FILTER_OPTIONS.map((option) => ({
        id: option.value,
        label: option.label.replace("สถานะ: ", ""),
        active: statusFilter === option.value,
        onSelect: () => setStatusFilter(option.value),
      })),
    [statusFilter],
  );

  const handleRefresh = async (silent = false) => {
    setIsRefreshing(true);
    try {
      const response = await fetch("/api/budget-requests", {
        method: "GET",
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly data?: BudgetRequestListDTO;
        readonly message?: string;
      } | null;

      if (!response.ok || !body?.ok || !body.data) {
        const message = body?.message ?? "ไม่สามารถโหลดรายการคำขอเบิกงบประมาณได้";
        setLoadError(message);
        if (!silent) notify.error(message);
        return;
      }

      setLoadError(null);
      setData(body.data);
      if (!silent) notify.success("อัปเดตรายการคำขอเบิกงบประมาณล่าสุดแล้ว");
    } catch {
      const message = "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง";
      setLoadError(message);
      if (!silent) notify.error(message);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDeleteRequest = async (request: BudgetRequestDTO) => {
    if (isDeletingRef.current) return;
    isDeletingRef.current = true;
    try {
      const confirmed = await notify.confirm({
        title: `ยืนยันลบคำขอเบิกงบ #${request.requestId}`,
        description: `ต้องการลบ "${request.title}" (${formatCurrencyTHB(request.totalEstimatedAmount)}) พร้อมรายการย่อยทั้งหมดหรือไม่? การลบไม่สามารถย้อนกลับได้`,
        confirmText: "ลบคำขอนี้",
        cancelText: "ยกเลิก",
        tone: "destructive",
      });
      if (!confirmed) return;

      setDeletingId(request.requestId);
      const response = await fetch(`/api/budget-requests/${request.requestId}`, {
        method: "DELETE",
      });
      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly message?: string;
      } | null;

      if (!response.ok || !body?.ok) {
        notify.error(body?.message ?? "ไม่สามารถลบคำขอเบิกงบประมาณได้");
        return;
      }

      notify.success("ลบคำขอเบิกงบประมาณเรียบร้อยแล้ว");
      await handleRefresh(true);
    } catch {
      notify.error("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      isDeletingRef.current = false;
      setDeletingId(null);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      {/* Grounded Header & Shared 3-KPI Band (Matches Check-In Workspace) */}
      <div className="border-b border-slate-200/80 bg-slate-50/70">
        <header className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8 lg:px-10">
          <div className="min-w-0">
            <h1 className="font-primary text-lg font-bold tracking-tight text-slate-950 sm:text-xl">
              คำขอเบิกงบประมาณ
            </h1>
            <p className="mt-0.5 font-secondary text-xs text-slate-600 tabular-nums">
              {isAdmin
                ? "รายการคำขอใช้งบประมาณทั้งหมดในระบบ"
                : `ยื่นและติดตามคำขอใช้งบประมาณ (${ROLE_LABELS[userRole]})`}
              {data.activeBudget
                ? ` · ปีงบ ${data.activeBudget.year} (คงเหลือ ${formatCurrencyTHB(data.activeBudget.remainingAmount)})`
                : " · ยังไม่มีปีงบประมาณที่เปิดใช้งาน"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="auto"
              disabled={isRefreshing}
              onClick={() => void handleRefresh(false)}
              className="h-11 gap-1.5 rounded-[6px] border-slate-200 bg-white px-3 font-primary text-xs font-semibold text-slate-700 hover:bg-slate-50 xl:h-9"
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  isRefreshing && "animate-spin motion-reduce:animate-none",
                )}
                aria-hidden="true"
              />
              <span>รีเฟรช</span>
            </Button>

            <Link
              href="/budget-requests/new"
              className={cn(
                buttonVariants({ variant: "primary", size: "auto" }),
                "h-11 gap-1.5 rounded-[6px] bg-brand-yellow px-4 font-primary text-xs font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 xl:h-9",
              )}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>เพิ่มรายการ</span>
            </Link>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1440px] px-4 pb-4 sm:px-8 sm:pb-5 lg:px-10">
          <KpiMetricStrip
            items={kpiItems}
            compactMobile
            ariaLabel="สรุปสถานะคำขอเบิกงบประมาณ"
            className="rounded-lg shadow-none"
          />
        </div>
      </div>

      {/* Shared GuidedSearchInput & Status Filter Toolbar */}
      <div className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2.5 px-4 py-3 sm:px-8 lg:px-10">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
            <div className="w-full sm:max-w-md">
              <GuidedSearchInput
                inputRef={searchInputRef}
                value={searchQuery}
                onChange={(nextValue) => setSearchQuery(nextValue)}
                placeholder="ค้นหารหัส #ID, ชื่อคำขอ หรือชื่อสิ่งของที่เบิก..."
                ariaLabel="ค้นหารายการคำขอเบิกงบประมาณ"
                shortcutHint="/"
                quickFilters={quickFilters}
                suggestions={searchSuggestions}
                onSelectSuggestion={(suggestion) => {
                  router.push(`/budget-requests/${suggestion.id}`);
                }}
              />
            </div>

            <Select
              value={statusFilter}
              items={STATUS_FILTER_OPTIONS}
              onValueChange={(nextValue) => {
                if (
                  nextValue === "ALL" ||
                  nextValue === "PENDING" ||
                  nextValue === "APPROVED" ||
                  nextValue === "REJECTED"
                ) {
                  setStatusFilter(nextValue);
                }
              }}
            >
              <SelectTrigger
                aria-label="กรองตามสถานะคำขอเบิกงบประมาณ"
                className="h-11 min-w-[140px] rounded-[6px] border-slate-200 bg-white px-3 font-secondary text-xs text-slate-800 xl:h-9"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent
                align="end"
                className="w-[var(--anchor-width)] rounded-[8px]"
              >
                {STATUS_FILTER_OPTIONS.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    className="py-2 text-xs font-normal"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <span
              aria-live="polite"
              className="font-secondary text-xs text-slate-600 tabular-nums"
            >
              รายการทั้งหมด {filteredItems.length} รายการ
            </span>
            {statusFilter !== "ALL" || searchQuery.trim() !== "" ? (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("ALL");
                  setSearchQuery("");
                }}
                className="inline-flex h-11 cursor-pointer items-center gap-1 rounded-[6px] border border-slate-200 bg-white px-2.5 font-primary text-xs font-semibold text-slate-700 hover:bg-slate-50 xl:h-8"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ล้างตัวกรอง</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Load Error Banner */}
      {loadError ? (
        <div
          role="alert"
          className="border-b border-red-200 bg-red-50/80 text-destructive"
        >
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8 lg:px-10">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="font-secondary text-xs font-medium">
                {loadError}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="auto"
              onClick={() => void handleRefresh(false)}
              className="h-10 rounded-[6px] border-red-300 bg-white px-3 font-primary text-xs font-semibold text-destructive hover:bg-red-100/60"
            >
              ลองโหลดใหม่
            </Button>
          </div>
        </div>
      ) : null}

      {/* Full-Width Ledger Table */}
      <section
        aria-label="ตารางรายการคำขอเบิกงบประมาณ"
        aria-busy={isRefreshing}
        className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-4 sm:px-8 sm:py-6 lg:px-10"
      >
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[10px] border border-slate-200/80 bg-slate-50/40 px-6 py-20 text-center">
            <FileText
              className="h-7 w-7 text-slate-400"
              strokeWidth={1.65}
              aria-hidden="true"
            />
            <p className="mt-3 font-primary text-sm font-bold text-slate-900">
              {statusFilter !== "ALL" || searchQuery.trim() !== ""
                ? "ไม่พบคำขอเบิกงบประมาณที่ตรงกับตัวกรอง"
                : "ยังไม่มีคำขอเบิกงบประมาณ"}
            </p>
            <p className="mt-1 max-w-sm font-secondary text-xs leading-relaxed text-slate-600">
              {statusFilter !== "ALL" || searchQuery.trim() !== ""
                ? "ลองเปลี่ยนคำค้นหาหรือล้างตัวกรองสถานะเพื่อดูรายการทั้งหมด"
                : "กดปุ่ม \"เพิ่มรายการ\" ด้านบนเพื่อระบุรายการสิ่งของและส่งคำขออนุมัติงบประมาณ"}
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-[10px] border border-slate-200/80 bg-white">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="px-5">รายการ</TableHead>
                  <TableHead className="px-3 text-right">ขอใช้งบ</TableHead>
                  <TableHead className="px-3 text-center">สถานะ</TableHead>
                  <TableHead className="px-5 text-right">แก้ไข</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody
                className={cn(
                  "transition-opacity duration-150",
                  isRefreshing && "opacity-60",
                )}
              >
                {filteredItems.map((item) => {
                  const statusMeta = STATUS_META[item.status];
                  const canModify = item.status !== "APPROVED";

                  return (
                    <TableRow
                      key={item.requestId}
                      onClick={() =>
                        router.push(`/budget-requests/${item.requestId}`)
                      }
                      className="cursor-pointer"
                    >
                      <TableCell className="max-w-[460px] px-5">
                        <div className="flex items-center gap-2">
                          <span className="shrink-0 font-primary text-xs font-bold text-slate-500 tabular-nums">
                            #{item.requestId}
                          </span>
                          <span className="truncate font-primary text-sm font-bold text-slate-950">
                            {item.title}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-secondary text-xs text-slate-600">
                          {summarizeItemsPreview(item)}
                        </p>
                      </TableCell>

                      <TableCell className="px-3 text-right font-primary text-sm font-bold text-slate-950 whitespace-nowrap tabular-nums">
                        {formatCurrencyTHB(item.totalEstimatedAmount)}
                      </TableCell>

                      <TableCell className="px-3 text-center whitespace-nowrap">
                        <StatusBadge
                          variant={statusMeta.variant}
                          label={statusMeta.label}
                          surface="pill"
                        />
                      </TableCell>

                      <TableCell
                        className="px-5 text-right whitespace-nowrap"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {canModify ? (
                          <div className="inline-flex items-center gap-1">
                            <Link
                              href={`/budget-requests/${item.requestId}?edit=1`}
                              aria-label={`แก้ไขคำขอเบิกงบ #${item.requestId}`}
                              title="แก้ไขคำขอ"
                              className="inline-flex size-10 items-center justify-center rounded-[6px] text-slate-600 transition-colors hover:bg-blue-50 hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue xl:size-8"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            {!item.linkedRepairId ? (
                              <button
                                type="button"
                                disabled={deletingId === item.requestId}
                                onClick={() => void handleDeleteRequest(item)}
                                aria-label={`ลบคำขอเบิกงบ #${item.requestId}`}
                                title="ลบคำขอ"
                                className="inline-flex size-10 cursor-pointer items-center justify-center rounded-[6px] text-slate-600 transition-colors hover:bg-red-50 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue disabled:opacity-40 xl:size-8"
                              >
                                <Trash2
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                />
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <span className="font-secondary text-xs text-slate-400">
                            —
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
