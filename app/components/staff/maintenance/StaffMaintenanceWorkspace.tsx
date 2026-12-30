"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  HelpCircle,
  Image as ImageIcon,
  LayoutGrid,
  List,
  MapPin,
  Maximize2,
  RefreshCw,
  SlidersHorizontal,
  Wrench,
  X,
} from "lucide-react";

import {
  formatCurrencyTHB,
  formatThaiDateTime,
  getApprovalTierByAmount,
  getEffectiveRepairStatus,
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
  QueueLedgerPagination,
  QueueLedgerSkeleton,
} from "@/app/components/ui/QueueLedger";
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
  StaffRepairItemDTO,
} from "@/types/report";

interface StaffMaintenanceWorkspaceProps {
  readonly initialData: StaffMaintenanceListDTO;
  readonly initialError: string | null;
  readonly isAdmin: boolean;
}

type StatusFilter = "ALL" | RepairStatus;
type SeverityFilter = "ALL" | RepairSeverity;
type SortMode = "URGENCY_DESC" | "NEWEST" | "OLDEST";
type QueueViewMode = "list" | "card";

const STATUS_TABS: readonly {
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

function parsePositiveInt(raw: string | null): number | null {
  if (!raw) return null;
  const parsed = Number.parseInt(raw, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function parseViewParam(raw: string | null): QueueViewMode {
  return raw === "card" ? "card" : "list";
}

function getActionCtaMeta(
  item: Pick<StaffRepairItemDTO, "status" | "budgetRequestStatus">,
  isRejected: boolean,
): { readonly isActionable: boolean; readonly label: string } {
  const effectiveStatus = getEffectiveRepairStatus(item);
  const isActionable =
    effectiveStatus === "REPORTED" ||
    isRejected ||
    effectiveStatus === "IN_PROGRESS";
  const label =
    effectiveStatus === "REPORTED" || isRejected
      ? "ประเมินความเสียหายและขอใช้งบ"
      : effectiveStatus === "IN_PROGRESS"
        ? "บันทึกผลซ่อมและปิดงาน"
        : effectiveStatus === "PENDING_APPROVAL"
          ? "ติดตามสถานะคำขอใช้งบ"
          : "เปิดประวัติงานซ่อมเต็มรูปแบบ";
  return { isActionable, label };
}

export function StaffMaintenanceWorkspace({
  initialData,
  initialError,
  isAdmin,
}: StaffMaintenanceWorkspaceProps) {
  // พื้นที่จัดการคิวงานแจ้งซ่อมแบบ Full-Bleed Hairline Split Workbench (Linear/Stripe pattern)
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [data, setData] = useState<StaffMaintenanceListDTO>(initialData);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [brokenImageUrls, setBrokenImageUrls] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [expandedImage, setExpandedImage] = useState<{
    readonly url: string;
    readonly alt: string;
  } | null>(null);
  const closeModalButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const urlQuery = searchParams.get("q") ?? "";
  const [searchInput, setSearchInput] = useState<string>(urlQuery);
  const statusFilter = parseStatusParam(searchParams.get("status"));
  const onlyRejected = searchParams.get("rejected") === "1";
  const severityFilter = parseSeverityParam(searchParams.get("severity"));
  const sortMode = parseSortParam(searchParams.get("sort"));
  const facilityFilter = searchParams.get("facility") ?? "ALL";
  const viewMode = parseViewParam(searchParams.get("view"));
  const urlSelectedId = parsePositiveInt(searchParams.get("selected"));

  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [showWorkflowGuide, setShowWorkflowGuide] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const selectedRepairId = urlSelectedId;

  const rowRefs = useRef<Map<number, HTMLLIElement>>(new Map());
  const inspectorRef = useRef<HTMLElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const prevUrlQueryRef = useRef<string>(urlQuery);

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

  // ซิงก์ searchInput เฉพาะเมื่อ urlQuery เปลี่ยนแปลงจริงจากภายนอก (Browser Back/Forward)
  useEffect(() => {
    if (urlQuery !== prevUrlQueryRef.current) {
      prevUrlQueryRef.current = urlQuery;
      setSearchInput(urlQuery);
    }
  }, [urlQuery]);

  // Debounce การเขียน ?q= ลง URL เพื่อไม่ให้การพิมพ์ภาษาไทย (IME) สะดุดทุกตัวอักษร
  useEffect(() => {
    if (searchInput === urlQuery) return;
    debounceTimerRef.current = window.setTimeout(() => {
      prevUrlQueryRef.current = searchInput;
      updateUrlParam({ q: searchInput || null });
      debounceTimerRef.current = null;
    }, 250);
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [searchInput, urlQuery, updateUrlParam]);

  const handleSelectRepair = useCallback(
    (repairId: number, focusAndScroll = false) => {
      updateUrlParam({ selected: String(repairId) });
      if (focusAndScroll) {
        const li = rowRefs.current.get(repairId);
        if (li) {
          const prefersReducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
          ).matches;
          li.scrollIntoView({
            block: "nearest",
            behavior: prefersReducedMotion ? "auto" : "smooth",
          });
          const btn = li.querySelector<HTMLButtonElement>(
            'button[data-queue-item-btn="true"]',
          );
          btn?.focus({ preventScroll: true });
        }
      }
    },
    [updateUrlParam],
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
      setBrokenImageUrls(new Set());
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

  // รายการที่ผ่านตัวกรองสนาม/ความเสียหาย/คำค้น (ยังไม่หัก statusFilter) เพื่อใช้นับเลขบน Tab ให้ตรงขอบเขตจริง
  const baseScopedItems = useMemo(() => {
    const keyword = searchInput.trim().toLowerCase();
    return data.items.filter((item) => {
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
      const normalizedIdKeyword = keyword.replace(/^#/, "");
      return (
        item.title.toLowerCase().includes(keyword) ||
        stripHtmlTags(item.description).toLowerCase().includes(keyword) ||
        item.facilityName.toLowerCase().includes(keyword) ||
        (normalizedIdKeyword !== "" &&
          String(item.repairId).includes(normalizedIdKeyword))
      );
    });
  }, [data.items, facilityFilter, isAdmin, searchInput, severityFilter]);

  const rejectedCount = useMemo(
    () =>
      baseScopedItems.filter(
        (i) => i.status !== "COMPLETED" && i.budgetRequestStatus === "REJECTED",
      ).length,
    [baseScopedItems],
  );

  const scopedStatusCounts = useMemo<Readonly<Record<StatusFilter, number>>>(
    () => ({
      ALL: baseScopedItems.length,
      REPORTED: baseScopedItems.filter(
        (i) => getEffectiveRepairStatus(i) === "REPORTED",
      ).length,
      PENDING_APPROVAL: baseScopedItems.filter(
        (i) => getEffectiveRepairStatus(i) === "PENDING_APPROVAL",
      ).length,
      IN_PROGRESS: baseScopedItems.filter(
        (i) => getEffectiveRepairStatus(i) === "IN_PROGRESS",
      ).length,
      COMPLETED: baseScopedItems.filter(
        (i) => getEffectiveRepairStatus(i) === "COMPLETED",
      ).length,
    }),
    [baseScopedItems],
  );

  const filteredItems = useMemo(() => {
    const list = onlyRejected
      ? baseScopedItems.filter(
          (item) =>
            item.status !== "COMPLETED" &&
            item.budgetRequestStatus === "REJECTED",
        )
      : statusFilter === "ALL"
        ? baseScopedItems
        : baseScopedItems.filter(
            (item) => getEffectiveRepairStatus(item) === statusFilter,
          );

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
      // ดันรายการที่งบถูกตีกลับขึ้นก่อนรายการระดับความรุนแรงเท่ากัน
      const aRejected = a.budgetRequestStatus === "REJECTED" ? 1 : 0;
      const bRejected = b.budgetRequestStatus === "REJECTED" ? 1 : 0;
      if (aRejected !== bRejected) return bRejected - aRejected;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [baseScopedItems, onlyRejected, sortMode, statusFilter]);

  // คำนวณยอดงบประมาณตามรายการที่กำลังแสดงอยู่จริง (ไม่นับรวมคำขอที่ถูกตีกลับ)
  const scopedBudgetTotals = useMemo(() => {
    let estimated = 0;
    let actual = 0;
    for (const item of filteredItems) {
      if (
        item.estimatedAmount !== null &&
        item.budgetRequestStatus !== "REJECTED"
      ) {
        estimated += item.estimatedAmount;
      }
      if (item.actualCost > 0) {
        actual += item.actualCost;
      }
    }
    return { estimated, actual };
  }, [filteredItems]);

  const activeInspectorItem = useMemo(() => {
    if (filteredItems.length === 0) return null;
    return (
      filteredItems.find((item) => item.repairId === selectedRepairId) ??
      filteredItems[0]
    );
  }, [filteredItems, selectedRepairId]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, pageSize, safePage]);

  const currentQueryString = searchParams.toString();

  const buildDetailHref = useCallback(
    (repairId: number) =>
      currentQueryString
        ? `/staff/maintenance/${repairId}?back=${encodeURIComponent(currentQueryString)}`
        : `/staff/maintenance/${repairId}`,
    [currentQueryString],
  );

  // รีเซ็ต scroll ของแผง Inspector ด้านขวาทุกครั้งที่เปลี่ยนรายการที่เลือก
  useEffect(() => {
    inspectorRef.current?.scrollTo({ top: 0 });
  }, [activeInspectorItem?.repairId]);

  // จัดการ Escape, Tab focus trap, body scroll lock และคืน focus เมื่อปิด Lightbox ใน Inspector
  useEffect(() => {
    if (!expandedImage) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeModalButtonRef.current?.focus();

    const handleModalKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setExpandedImage(null);
      } else if (event.key === "Tab") {
        event.preventDefault();
        closeModalButtonRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleModalKeyDown);
    return () => {
      window.removeEventListener("keydown", handleModalKeyDown);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [expandedImage]);

  // รองรับคีย์บอร์ดเลื่อนคิวงานเฉพาะ Desktop (xl+) เมื่อโฟกัสอยู่ที่คิวหรือ body (ไม่แย่ง scroll ของ Inspector หรือเมนู/แท็บ)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          'input, textarea, select, [contenteditable="true"], [role="listbox"], [role="menu"], [role="dialog"], [aria-modal="true"], [aria-expanded="true"], [aria-haspopup]',
        )
      ) {
        return;
      }

      if (
        document.querySelector(
          '[role="listbox"], [role="menu"], [role="dialog"][aria-modal="true"]',
        )
      ) {
        return;
      }

      if (event.key === "/") {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (
        event.key === "i" &&
        window.matchMedia("(min-width: 1280px)").matches &&
        inspectorRef.current
      ) {
        event.preventDefault();
        inspectorRef.current.focus();
        return;
      }

      if (filteredItems.length === 0) return;
      if (!window.matchMedia("(min-width: 1280px)").matches) return;

      const isOnQueueBtn = Boolean(
        target?.closest('button[data-queue-item-btn="true"]'),
      );
      const isJkKey = event.key === "j" || event.key === "k";
      // อนุญาตให้ j/k ดึงโฟกัสเข้าคิวได้แม้เพิ่งกดปุ่มแท็บหรือสวิตช์มุมมอง แต่ไม่แย่งปุ่มลูกศรใน Inspector/Header
      if (
        !isOnQueueBtn &&
        !isJkKey &&
        (inspectorRef.current?.contains(target) ||
          target?.closest('header, [role="group"], a, button'))
      ) {
        return;
      }

      const currentIndex = filteredItems.findIndex(
        (item) => item.repairId === activeInspectorItem?.repairId,
      );
      const isCardGrid = viewMode === "card";

      if (event.key === "ArrowDown" || event.key === "j") {
        event.preventDefault();
        const step = isCardGrid && event.key === "ArrowDown" ? 2 : 1;
        const nextIndex = Math.min(
          filteredItems.length - 1,
          Math.max(0, currentIndex) + step,
        );
        const nextItem = filteredItems[nextIndex];
        if (nextItem) handleSelectRepair(nextItem.repairId, true);
      } else if (event.key === "ArrowUp" || event.key === "k") {
        event.preventDefault();
        const step = isCardGrid && event.key === "ArrowUp" ? 2 : 1;
        const prevIndex = Math.max(0, currentIndex - step);
        const prevItem = filteredItems[prevIndex];
        if (prevItem) handleSelectRepair(prevItem.repairId, true);
      } else if (isCardGrid && event.key === "ArrowRight") {
        event.preventDefault();
        const nextIndex = Math.min(filteredItems.length - 1, currentIndex + 1);
        const nextItem = filteredItems[nextIndex];
        if (nextItem) handleSelectRepair(nextItem.repairId, true);
      } else if (isCardGrid && event.key === "ArrowLeft") {
        event.preventDefault();
        const prevIndex = Math.max(0, currentIndex - 1);
        const prevItem = filteredItems[prevIndex];
        if (prevItem) handleSelectRepair(prevItem.repairId, true);
      } else if (event.key === "Enter" && activeInspectorItem) {
        const isOnSelectedQueueBtn = Boolean(
          target?.closest(
            'button[data-queue-item-btn="true"][aria-pressed="true"]',
          ),
        );
        if (isOnSelectedQueueBtn || !isOnQueueBtn) {
          event.preventDefault();
          router.push(buildDetailHref(activeInspectorItem.repairId));
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    activeInspectorItem,
    buildDetailHref,
    filteredItems,
    handleSelectRepair,
    router,
    viewMode,
  ]);

  const searchSuggestions = useMemo<readonly GuidedSearchSuggestion[]>(() => {
    const keyword = searchInput.trim().toLowerCase();
    if (!keyword) return [];
    return filteredItems.slice(0, 5).map((item) => {
      const effectiveStatus = getEffectiveRepairStatus(item);
      const statusMeta = REPAIR_STATUS_META[effectiveStatus];
      const progress = getRepairProgressInfo(item);
      return {
        id: String(item.repairId),
        title: item.title,
        subtitle: item.facilityName,
        meta: `#${item.repairId}`,
        badge: (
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
        ),
      };
    });
  }, [filteredItems, searchInput]);

  const activeSecondaryFilterCount =
    (severityFilter !== "ALL" ? 1 : 0) +
    (sortMode !== "URGENCY_DESC" ? 1 : 0) +
    (isAdmin && facilityFilter !== "ALL" ? 1 : 0);

  const hasActiveFilters =
    searchInput.trim() !== "" ||
    statusFilter !== "ALL" ||
    onlyRejected ||
    severityFilter !== "ALL" ||
    (isAdmin && facilityFilter !== "ALL");

  const resetFilters = () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    prevUrlQueryRef.current = "";
    setSearchInput("");
    updateUrlParam({
      q: null,
      status: null,
      rejected: null,
      severity: null,
      facility: null,
      selected: null,
    });
  };

  const handleMarkImageBroken = (url: string) => {
    setBrokenImageUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-white xl:flex-row">
      {/* Left Main Queue Pane (Pure White, Full Bleed, Hairline Dividers) */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 px-5 py-4 sm:px-8">
          <div className="min-w-0">
            <h1
              id="staff-maintenance-heading"
              className="font-primary text-lg font-bold tracking-tight text-slate-950 sm:text-xl"
            >
              รายการแจ้งซ่อม
            </h1>
            <p className="mt-0.5 font-secondary text-xs text-slate-600">
              {isAdmin
                ? "คิวงานประเมินความเสียหายและขออนุมัติงบประมาณทุกสนาม"
                : data.facilityName
                  ? `สนามที่ดูแล: ${data.facilityName}`
                  : "ยังไม่มีสนามที่ได้รับมอบหมายในความดูแล"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            {/* Inline Scoped Budget Telemetry (Desktop/Tablet) */}
            <dl className="hidden items-center divide-x divide-slate-200/80 text-right sm:flex">
              <div
                className="pr-4"
                title="รวมวงเงินประมาณการของรายการที่แสดง (ไม่นับคำขอที่ถูกตีกลับ)"
              >
                <dt className="font-secondary text-xs text-slate-600">
                  วงเงินประมาณการ{hasActiveFilters ? " (ตามตัวกรอง)" : ""}
                </dt>
                <dd className="font-primary text-sm font-bold text-slate-900 tabular-nums">
                  {formatCurrencyTHB(scopedBudgetTotals.estimated)}
                </dd>
              </div>
              <div className="pl-4">
                <dt className="font-secondary text-xs text-slate-600">
                  จ่ายจริงแล้ว{hasActiveFilters ? " (ตามตัวกรอง)" : ""}
                </dt>
                <dd className="font-primary text-sm font-bold text-brand-blue tabular-nums">
                  {formatCurrencyTHB(scopedBudgetTotals.actual)}
                </dd>
              </div>
            </dl>

            {/* View Switcher: List / Card (Synced to ?view= in URL) */}
            <div
              role="group"
              aria-label="รูปแบบการแสดงผลรายการ"
              className="inline-flex items-center rounded-[6px] border border-slate-200 bg-slate-100/80 p-0.5"
            >
              <button
                type="button"
                aria-pressed={viewMode === "list"}
                onClick={() => updateUrlParam({ view: null })}
                className={cn(
                  "inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-[5px] px-2.5 font-primary text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue xl:h-8",
                  viewMode === "list"
                    ? "bg-white text-slate-950 shadow-xs"
                    : "text-slate-600 hover:text-slate-950",
                )}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                <span>แถว</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "card"}
                onClick={() => updateUrlParam({ view: "card" })}
                className={cn(
                  "inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-[5px] px-2.5 font-primary text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue xl:h-8",
                  viewMode === "card"
                    ? "bg-white text-slate-950 shadow-xs"
                    : "text-slate-600 hover:text-slate-950",
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>การ์ด</span>
              </button>
            </div>

            <button
              type="button"
              aria-expanded={showWorkflowGuide}
              aria-controls="maintenance-workflow-guide"
              onClick={() => setShowWorkflowGuide((prev) => !prev)}
              className={cn(
                "inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-[6px] border px-3 font-primary text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue xl:h-9",
                showWorkflowGuide
                  ? "border-brand-blue bg-blue-50 text-brand-blue"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-950",
              )}
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>คู่มือ</span>
            </button>

            <Button
              type="button"
              variant="outline"
              size="auto"
              disabled={isRefreshing}
              onClick={() => void handleRefresh()}
              className="h-11 gap-1.5 rounded-[6px] border-slate-200 bg-white px-3.5 font-primary text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-950 xl:h-9"
            >
              <RefreshCw
                className={cn(
                  "h-3.5 w-3.5",
                  isRefreshing && "animate-spin motion-reduce:animate-none",
                )}
                aria-hidden="true"
              />
              <span>{isRefreshing ? "กำลังโหลด..." : "รีเฟรช"}</span>
            </Button>
          </div>
        </header>

        {/* Contextual Workflow & Budget Threshold Guide (Plain Thai, Collapsible) */}
        {showWorkflowGuide ? (
          <div
            id="maintenance-workflow-guide"
            className="border-b border-blue-200/80 bg-blue-50/40 px-5 py-3.5 sm:px-8"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="grid flex-1 gap-3 text-xs sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="font-primary font-bold text-navy-surface">
                    ขั้นตอนการดูแลงานซ่อม (5 ขั้น)
                  </p>
                  <p className="font-secondary leading-relaxed text-slate-700">
                    รับแจ้ง → ประเมินและขอใช้งบ → รอเหรัญญิก/ผู้มีอำนาจอนุมัติ → ดำเนินการซ่อม → ปิดงานและแนบภาพ/ใบเสร็จภายใน 7 วัน (หากคำขอใช้งบถูกตีกลับ รายการจะกลับมาอยู่ที่แท็บ &ldquo;รอประเมิน&rdquo; เพื่อปรับยอดและส่งใหม่)
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="font-primary font-bold text-navy-surface">
                    เกณฑ์วงเงินอนุมัติซ่อมบำรุง
                  </p>
                  <p className="font-secondary leading-relaxed text-slate-700 tabular-nums">
                    ≤ 500 บาท: ประธาน (ตรวจ ≤ 24 ชม.) · 501–2,000 บาท: ประธาน · 2,001–5,000 บาท: ประธาน + กรรมการ 2 คน · &gt; 5,000 บาท: มติคณะกรรมการบริหาร
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowWorkflowGuide(false)}
                aria-label="ปิดคู่มือขั้นตอนงานซ่อม"
                className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-slate-600 hover:bg-white hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue xl:size-8"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        {/* Compact Budget Telemetry Strip on Mobile (< sm) */}
        <dl className="grid grid-cols-2 divide-x divide-slate-200/80 border-b border-slate-200/80 bg-slate-50 sm:hidden">
          <div className="px-5 py-2.5">
            <dt className="font-secondary text-xs text-slate-600">
              วงเงินประมาณการ{hasActiveFilters ? " (ตามตัวกรอง)" : ""}
            </dt>
            <dd className="font-primary text-sm font-bold text-slate-900 tabular-nums">
              {formatCurrencyTHB(scopedBudgetTotals.estimated)}
            </dd>
          </div>
          <div className="px-5 py-2.5">
            <dt className="font-secondary text-xs text-slate-600">
              จ่ายจริงแล้ว{hasActiveFilters ? " (ตามตัวกรอง)" : ""}
            </dt>
            <dd className="font-primary text-sm font-bold text-brand-blue tabular-nums">
              {formatCurrencyTHB(scopedBudgetTotals.actual)}
            </dd>
          </div>
        </dl>

        {/* Single-Row Underline Status Filter Group + Merged Count & Rejected Quick-Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 sm:px-8">
          <div
            role="group"
            aria-label="กรองตามสถานะงานซ่อม"
            className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
          >
            {STATUS_TABS.map((tab) => {
              const count = scopedStatusCounts[tab.value];
              const isSelected = !onlyRejected && statusFilter === tab.value;

              return (
                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    updateUrlParam({
                      status: tab.value === "ALL" ? null : tab.value,
                      rejected: null,
                      selected: null,
                    });
                  }}
                  className={cn(
                    "relative inline-flex h-11 cursor-pointer items-center gap-2 border-b-2 px-3 font-secondary text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 focus-visible:ring-inset",
                    isSelected
                      ? "border-brand-blue text-slate-950"
                      : "border-transparent text-slate-600 hover:text-slate-950",
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "rounded-[6px] px-1.5 py-0.5 font-primary text-xs font-bold tabular-nums",
                      isSelected
                        ? "bg-blue-50 text-brand-blue"
                        : "bg-slate-100 text-slate-600",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            {rejectedCount > 0 ? (
              <button
                type="button"
                aria-pressed={onlyRejected}
                onClick={() => {
                  updateUrlParam({
                    rejected: onlyRejected ? null : "1",
                    status: null,
                    selected: null,
                  });
                }}
                className={cn(
                  "relative inline-flex h-11 cursor-pointer items-center gap-1.5 border-b-2 px-3 font-secondary text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/40 focus-visible:ring-inset",
                  onlyRejected
                    ? "border-destructive text-destructive"
                    : "border-transparent text-destructive/85 hover:text-destructive",
                )}
              >
                <span>งบถูกตีกลับ</span>
                <span className="rounded-[6px] border border-red-200 bg-red-50 px-1.5 py-0.5 font-primary text-xs font-bold text-destructive tabular-nums">
                  {rejectedCount}
                </span>
              </button>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-2 py-1">
            <span
              aria-live="polite"
              className="hidden font-secondary text-xs text-slate-600 tabular-nums lg:inline"
            >
              {hasActiveFilters
                ? `แสดง ${filteredItems.length}/${data.items.length}`
                : `${data.items.length} รายการ`}
            </span>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1 rounded-[6px] border border-slate-200 bg-white px-2.5 font-primary text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 xl:h-8"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>ล้างตัวกรอง</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Compact Hairline Search & Filter Bar (Progressive Disclosure on < xl; Inline on xl+) */}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200/80 bg-slate-50/70 px-5 py-2.5 sm:px-8">
          <div className="min-w-[200px] flex-1">
            <GuidedSearchInput
              inputRef={searchInputRef}
              value={searchInput}
              onChange={(nextValue) => setSearchInput(nextValue)}
              placeholder="ค้นหารหัส #ID, หัวข้อปัญหา, รายละเอียด หรือชื่อสนาม..."
              ariaLabel="ค้นหารายการแจ้งซ่อม"
              shortcutHint="/"
              suggestions={searchSuggestions}
              onSubmitQuery={(submitted) => {
                if (debounceTimerRef.current !== null) {
                  window.clearTimeout(debounceTimerRef.current);
                  debounceTimerRef.current = null;
                }
                const nextQuery = submitted.trim();
                prevUrlQueryRef.current = nextQuery;
                setSearchInput(nextQuery);
                updateUrlParam({ q: nextQuery || null });
              }}
              onSelectSuggestion={(suggestion) => {
                const parsedId = Number.parseInt(suggestion.id, 10);
                if (Number.isSafeInteger(parsedId) && parsedId > 0) {
                  if (window.matchMedia("(min-width: 1280px)").matches) {
                    handleSelectRepair(parsedId, true);
                  } else {
                    router.push(buildDetailHref(parsedId));
                  }
                }
              }}
              className="[&>div:first-child]:min-h-11 [&>div:first-child]:rounded-[6px] [&>div:first-child]:border-slate-200 [&>div:first-child]:bg-white xl:[&>div:first-child]:min-h-9"
            />
          </div>

          {/* Mobile/Tablet Secondary Filter Toggle (< xl keeps visible choices <= 4) */}
          <button
            type="button"
            aria-expanded={showMobileFilters}
            aria-controls="maintenance-secondary-filters"
            onClick={() => setShowMobileFilters((prev) => !prev)}
            className={cn(
              "inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-[6px] border px-3 font-primary text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue xl:hidden",
              showMobileFilters || activeSecondaryFilterCount > 0
                ? "border-brand-blue bg-blue-50 text-brand-blue"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              ตัวกรอง
              {activeSecondaryFilterCount > 0
                ? ` (${activeSecondaryFilterCount})`
                : ""}
            </span>
          </button>

          <div
            id="maintenance-secondary-filters"
            className={cn(
              "w-full flex-wrap items-center gap-2 xl:flex xl:w-auto",
              showMobileFilters ? "flex" : "hidden",
            )}
          >
            {isAdmin && (facilityOptions.length > 2 || facilityFilter !== "ALL") ? (
              <Select
                value={facilityFilter}
                items={facilityOptions}
                onValueChange={(nextValue) => {
                  updateUrlParam({
                    facility:
                      !nextValue || nextValue === "ALL" ? null : nextValue,
                    selected: null,
                  });
                }}
              >
                <SelectTrigger
                  aria-label="กรองตามสนามกีฬา"
                  className="h-11 min-w-[140px] flex-1 rounded-[6px] border-slate-200 bg-white px-3 font-secondary text-xs text-slate-800 sm:flex-initial xl:h-9"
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
                      className="py-2 text-xs font-normal"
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
              onValueChange={(nextValue) => {
                updateUrlParam({
                  severity:
                    !nextValue || nextValue === "ALL" ? null : nextValue,
                  selected: null,
                });
              }}
            >
              <SelectTrigger
                aria-label="กรองตามระดับความเสียหาย"
                className="h-11 min-w-[145px] flex-1 rounded-[6px] border-slate-200 bg-white px-3 font-secondary text-xs text-slate-800 sm:flex-initial xl:h-9"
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
                    className="py-2 text-xs font-normal"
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
                    !nextValue || nextValue === "URGENCY_DESC"
                      ? null
                      : nextValue,
                })
              }
            >
              <SelectTrigger
                aria-label="เรียงลำดับรายการแจ้งซ่อม"
                className="h-11 min-w-[155px] flex-1 rounded-[6px] border-slate-200 bg-white px-3 font-secondary text-xs text-slate-800 sm:flex-initial xl:h-9"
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
                    className="py-2 text-xs font-normal"
                  >
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Explicit API Load Error Banner */}
        {loadError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-red-200 bg-red-50/80 px-5 py-3 text-destructive sm:px-8"
          >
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
              disabled={isRefreshing}
              onClick={() => void handleRefresh()}
              className="h-11 rounded-[6px] border-red-300 bg-white px-3.5 font-primary text-xs font-semibold text-destructive hover:bg-red-100/60 xl:h-9"
            >
              ลองโหลดใหม่
            </Button>
          </div>
        ) : null}

        {/* Dense Hairline Queue List */}
        <section
          aria-labelledby="maintenance-queue-heading"
          aria-busy={isRefreshing}
          className="flex flex-1 flex-col"
        >
          <h2 id="maintenance-queue-heading" className="sr-only">
            รายการคิวงานแจ้งซ่อม
          </h2>

          {/* Polite Live Announcement When Desktop Inspector Selection Changes */}
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {activeInspectorItem
              ? `กำลังดูรายละเอียด #${activeInspectorItem.repairId}: ${activeInspectorItem.title}`
              : ""}
          </p>

          {filteredItems.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center sm:px-8">
              <Wrench
                className="h-7 w-7 text-slate-400"
                strokeWidth={1.65}
                aria-hidden="true"
              />
              <p className="mt-3 font-primary text-sm font-bold text-slate-900">
                {loadError
                  ? "ไม่สามารถแสดงรายการได้ในขณะนี้"
                  : (statusFilter !== "ALL" || onlyRejected) &&
                      baseScopedItems.length > 0
                    ? `ไม่พบรายการในสถานะนี้ (พบ ${baseScopedItems.length} รายการในสถานะอื่น)`
                    : hasActiveFilters
                      ? "ไม่พบรายการแจ้งซ่อมที่ตรงกับตัวกรอง"
                      : "ยังไม่มีรายการแจ้งซ่อมในขณะนี้"}
              </p>
              <p className="mt-1 max-w-sm font-secondary text-xs leading-relaxed text-slate-600">
                {loadError
                  ? "กรุณากดลองโหลดใหม่อีกครั้งเพื่อดึงข้อมูลล่าสุด"
                  : (statusFilter !== "ALL" || onlyRejected) &&
                      baseScopedItems.length > 0
                    ? "กดดูในสถานะทั้งหมดเพื่อแสดงรายการที่ตรงกับคำค้นหรือตัวกรองของคุณ"
                    : hasActiveFilters
                      ? "ลองเปลี่ยนคำค้นหาหรือล้างตัวกรองเพื่อดูรายการทั้งหมด"
                      : "เมื่อผู้ใช้งานแจ้งปัญหาของสนามที่ท่านดูแล รายการจะมาแสดงที่นี่ทันที"}
              </p>
              {loadError ? (
                <Button
                  type="button"
                  variant="outline"
                  size="auto"
                  disabled={isRefreshing}
                  onClick={() => void handleRefresh()}
                  className="mt-4 h-11 rounded-[6px] border-red-300 bg-white px-3.5 font-primary text-xs font-semibold text-destructive hover:bg-red-50 xl:h-10"
                >
                  ลองโหลดใหม่
                </Button>
              ) : hasActiveFilters ? (
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {(statusFilter !== "ALL" || onlyRejected) &&
                  baseScopedItems.length > 0 ? (
                    <Button
                      type="button"
                      variant="primary"
                      size="auto"
                      onClick={() => {
                        updateUrlParam({
                          status: null,
                          rejected: null,
                          selected: null,
                        });
                      }}
                      className="h-11 rounded-[6px] bg-brand-yellow px-4 font-primary text-xs font-bold text-slate-950 shadow-none hover:bg-brand-yellow/90 xl:h-10"
                    >
                      ดูในสถานะทั้งหมด ({baseScopedItems.length})
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="auto"
                    onClick={resetFilters}
                    className="h-11 rounded-[6px] border-slate-300 bg-white px-3.5 font-primary text-xs font-semibold text-slate-800 hover:bg-slate-50 xl:h-10"
                  >
                    ล้างตัวกรองทั้งหมด
                  </Button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              {isRefreshing && data.items.length === 0 ? (
                <QueueLedgerSkeleton rows={6} />
              ) : viewMode === "list" ? (
                <ul
                  className={cn(
                    "divide-y divide-slate-100 transition-opacity duration-150",
                    isRefreshing && "opacity-60",
                  )}
                >
                  {paginatedItems.map((item) => {
                    const effectiveStatus = getEffectiveRepairStatus(item);
                    const statusMeta = REPAIR_STATUS_META[effectiveStatus];
                    const severityMeta = REPAIR_SEVERITY_META[item.severityLevel];
                    const progress = getRepairProgressInfo(item);
                    const isSelected =
                      activeInspectorItem?.repairId === item.repairId;
                    const detailHref = buildDetailHref(item.repairId);

                    const rowInnerContent = (
                      <>
                        {/* Signal 1 & 2: ID + Title + Severity Badge + Facility/Date */}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="shrink-0 font-primary text-xs font-bold text-slate-600 tabular-nums">
                              #{item.repairId}
                            </span>
                            <span className="min-w-0 max-w-full truncate font-primary text-sm font-bold text-slate-950">
                              {item.title}
                            </span>
                            <span
                              className={cn(
                                "inline-flex shrink-0 items-center rounded-[6px] border px-1.5 py-0.5 font-secondary text-xs font-semibold",
                                severityMeta.badgeClass,
                              )}
                            >
                              {severityMeta.label}
                            </span>
                          </div>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-secondary text-xs text-slate-600">
                            <span>{item.facilityName}</span>
                            <span
                              className="text-slate-300"
                              aria-hidden="true"
                            >
                              ·
                            </span>
                            <span className="tabular-nums">
                              {formatThaiDateTime(item.createdAt)}
                            </span>
                            <span
                              className="text-slate-300"
                              aria-hidden="true"
                            >
                              ·
                            </span>
                            <span>ขั้น {progress.currentStep}/5</span>
                          </p>
                        </div>

                        {/* Signal 3 & 4: Always-Visible Status Badge + Budget/Actual Cost */}
                        <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-[6px] border px-2 py-0.5 font-secondary text-xs font-semibold whitespace-nowrap",
                              progress.isRejected
                                ? "border-red-200 bg-red-50 text-destructive"
                                : statusMeta.badgeClass,
                            )}
                          >
                            {progress.isRejected
                              ? "งบถูกตีกลับ"
                              : statusMeta.label}
                          </span>

                          <span className="min-w-[72px] text-right font-primary text-xs font-bold text-slate-900 tabular-nums">
                            {item.status === "COMPLETED"
                              ? formatCurrencyTHB(item.actualCost)
                              : item.estimatedAmount !== null
                                ? formatCurrencyTHB(item.estimatedAmount)
                                : "—"}
                          </span>
                        </div>
                      </>
                    );

                    return (
                      <li
                        key={item.repairId}
                        ref={(node) => {
                          if (node) {
                            rowRefs.current.set(item.repairId, node);
                          } else {
                            rowRefs.current.delete(item.repairId);
                          }
                        }}
                        className={cn(
                          "relative transition-colors duration-150",
                          isSelected
                            ? "bg-white xl:bg-blue-50/55"
                            : "bg-white hover:bg-slate-50/80",
                        )}
                      >
                        {/* Active Left Hairline Indicator (Desktop Split View) */}
                        {isSelected ? (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-0 left-0 hidden w-[3px] bg-brand-blue xl:block"
                          />
                        ) : null}

                        {/* Mobile / Tablet (< xl): Single-Tap Direct Navigation to Detail Page */}
                        <Link
                          href={detailHref}
                          className="flex min-h-[64px] w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-slate-50/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-inset sm:px-8 xl:hidden"
                        >
                          {rowInnerContent}
                          <ArrowRight
                            className="h-4 w-4 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        </Link>

                        {/* Desktop (xl+): Semantic Selection Button for Docked Inspector */}
                        <button
                          type="button"
                          data-queue-item-btn="true"
                          aria-pressed={isSelected}
                          onClick={() => handleSelectRepair(item.repairId)}
                          onDoubleClick={() => router.push(detailHref)}
                          className="hidden w-full cursor-pointer items-center justify-between gap-4 px-8 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-inset xl:flex"
                        >
                          {rowInnerContent}
                        </button>
                        {isSelected ? (
                          <button
                            type="button"
                            onClick={() => inspectorRef.current?.focus()}
                            className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:right-2 focus:z-20 focus:rounded-[6px] focus:bg-navy-surface focus:px-2.5 focus:py-1 focus:font-primary focus:text-xs focus:font-semibold focus:text-white xl:block"
                          >
                            ข้ามไปแผงรายละเอียด (i)
                          </button>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                /* Shared Card Component Grid View (Stretched Semantic Link/Button — Zero Card-in-Card) */
                <ul
                  className={cn(
                    "grid grid-cols-1 gap-3.5 p-5 transition-opacity duration-150 sm:grid-cols-2 sm:px-8 sm:py-5",
                    isRefreshing && "opacity-60",
                  )}
                >
                  {paginatedItems.map((item) => {
                    const effectiveStatus = getEffectiveRepairStatus(item);
                    const statusMeta = REPAIR_STATUS_META[effectiveStatus];
                    const severityMeta = REPAIR_SEVERITY_META[item.severityLevel];
                    const progress = getRepairProgressInfo(item);
                    const isSelected =
                      activeInspectorItem?.repairId === item.repairId;
                    const detailHref = buildDetailHref(item.repairId);
                    const isThumbBroken =
                      item.imageUrl !== null &&
                      brokenImageUrls.has(item.imageUrl);

                    return (
                      <li
                        key={item.repairId}
                        ref={(node) => {
                          if (node) {
                            rowRefs.current.set(item.repairId, node);
                          } else {
                            rowRefs.current.delete(item.repairId);
                          }
                        }}
                      >
                        <Card
                          variant="default"
                          size="auto"
                          className={cn(
                            "h-full select-auto rounded-[8px] border p-4 shadow-none transition-all duration-150 sm:p-4",
                            isSelected
                              ? "border-slate-200 bg-white xl:border-brand-blue xl:bg-blue-50/30 xl:ring-1 xl:ring-brand-blue/25"
                              : "border-slate-200 bg-white hover:border-slate-300",
                          )}
                        >
                          {/* Top Meta: ID + Severity + Status */}
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="font-primary text-xs font-bold text-slate-600 tabular-nums">
                                #{item.repairId}
                              </span>
                              <span
                                className={cn(
                                  "inline-flex items-center rounded-[6px] border px-1.5 py-0.5 font-secondary text-xs font-semibold",
                                  severityMeta.badgeClass,
                                )}
                              >
                                {severityMeta.label}
                              </span>
                            </div>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-[6px] border px-2 py-0.5 font-secondary text-xs font-semibold whitespace-nowrap",
                                progress.isRejected
                                  ? "border-red-200 bg-red-50 text-destructive"
                                  : statusMeta.badgeClass,
                              )}
                            >
                              {progress.isRejected
                                ? "งบถูกตีกลับ"
                                : statusMeta.label}
                            </span>
                          </div>

                          {/* Middle: Optional Thumbnail + Title (Stretched Interactive Trigger) + Facility/Date */}
                          <div className="mt-3 flex flex-1 items-start gap-3">
                            {item.imageUrl && !isThumbBroken ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.imageUrl}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                onError={() => {
                                  if (item.imageUrl) {
                                    handleMarkImageBroken(item.imageUrl);
                                  }
                                }}
                                className="size-14 shrink-0 rounded-[6px] border border-slate-200/80 object-cover"
                              />
                            ) : null}
                            <div className="min-w-0 flex-1">
                              {/* Mobile / Tablet (< xl): Stretched Direct Navigation Link */}
                              <Link
                                href={detailHref}
                                className="block font-primary text-sm font-bold leading-snug text-slate-950 after:absolute after:inset-0 after:rounded-[8px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-blue xl:hidden"
                              >
                                <span className="line-clamp-2">
                                  {item.title}
                                </span>
                                <span className="sr-only">
                                  {" "}
                                  — รหัส #{item.repairId}, ความเสียหาย{" "}
                                  {severityMeta.label}, {item.facilityName},{" "}
                                  {progress.isRejected
                                    ? "งบถูกตีกลับ"
                                    : statusMeta.label}
                                  {item.status === "COMPLETED"
                                    ? `, จ่ายจริง ${formatCurrencyTHB(item.actualCost)}`
                                    : item.estimatedAmount !== null
                                      ? `, งบประมาณ ${formatCurrencyTHB(item.estimatedAmount)}`
                                      : ""}
                                </span>
                              </Link>

                              {/* Desktop (xl+): Stretched Semantic Selection Button */}
                              <button
                                type="button"
                                data-queue-item-btn="true"
                                aria-pressed={isSelected}
                                onClick={() => handleSelectRepair(item.repairId)}
                                onDoubleClick={() => router.push(detailHref)}
                                className="hidden w-full cursor-pointer text-left font-primary text-sm font-bold leading-snug text-slate-950 after:absolute after:inset-0 after:rounded-[8px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand-blue focus-visible:after:ring-offset-1 xl:block"
                              >
                                <span className="line-clamp-2">
                                  {item.title}
                                </span>
                                <span className="sr-only">
                                  {" "}
                                  — รหัส #{item.repairId}, ความเสียหาย{" "}
                                  {severityMeta.label}, {item.facilityName},{" "}
                                  {progress.isRejected
                                    ? "งบถูกตีกลับ"
                                    : statusMeta.label}
                                  {item.status === "COMPLETED"
                                    ? `, จ่ายจริง ${formatCurrencyTHB(item.actualCost)}`
                                    : item.estimatedAmount !== null
                                      ? `, งบประมาณ ${formatCurrencyTHB(item.estimatedAmount)}`
                                      : ""}
                                </span>
                              </button>

                              <p className="mt-1 truncate font-secondary text-xs text-slate-600 tabular-nums">
                                {item.facilityName} ·{" "}
                                {formatThaiDateTime(item.createdAt)}
                              </p>
                            </div>
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 font-secondary text-xs">
                            <span className="font-medium text-slate-600 tabular-nums">
                              ขั้น {progress.currentStep}/5
                            </span>
                            <span className="inline-flex items-center gap-1.5 font-primary font-bold text-slate-950 tabular-nums">
                              <span>
                                {item.status === "COMPLETED"
                                  ? formatCurrencyTHB(item.actualCost)
                                  : item.estimatedAmount !== null
                                    ? formatCurrencyTHB(item.estimatedAmount)
                                    : "—"}
                              </span>
                              <ArrowRight
                                className="h-3.5 w-3.5 text-slate-400 xl:hidden"
                                aria-hidden="true"
                              />
                            </span>
                          </div>
                          {isSelected ? (
                            <button
                              type="button"
                              onClick={() => inspectorRef.current?.focus()}
                              className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:right-2 focus:z-20 focus:rounded-[6px] focus:bg-navy-surface focus:px-2.5 focus:py-1 focus:font-primary focus:text-xs focus:font-semibold focus:text-white xl:block"
                            >
                              ข้ามไปแผงรายละเอียด (i)
                            </button>
                          ) : null}
                        </Card>
                      </li>
                    );
                  })}
                </ul>
              )}

              <QueueLedgerPagination
                currentPage={safePage}
                totalItems={filteredItems.length}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={(nextSize) => {
                  setPageSize(nextSize);
                  setCurrentPage(1);
                }}
                isLoading={isRefreshing}
                className="mt-auto"
              />
            </>
          )}
        </section>
      </div>

      {/* Right Docked Hairline Inspector Pane (Desktop xl+ Only — Hidden on Mobile/Tablet) */}
      <aside
        ref={inspectorRef}
        tabIndex={-1}
        aria-label="รายละเอียดงานซ่อมที่เลือก"
        className="hidden shrink-0 border-l border-slate-200/80 bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-inset xl:sticky xl:top-0 xl:block xl:h-dvh xl:w-[440px] xl:overflow-y-auto 2xl:w-[480px]"
      >
        {activeInspectorItem ? (
          (() => {
            const item = activeInspectorItem;
            const effectiveStatus = getEffectiveRepairStatus(item);
            const statusMeta = REPAIR_STATUS_META[effectiveStatus];
            const severityMeta = REPAIR_SEVERITY_META[item.severityLevel];
            const progress = getRepairProgressInfo(item);
            const summaryText = stripHtmlTags(item.description);
            const cta = getActionCtaMeta(item, progress.isRejected);
            const approvalTier =
              item.estimatedAmount !== null
                ? getApprovalTierByAmount(item.estimatedAmount)
                : null;
            const isImageBroken =
              item.imageUrl !== null && brokenImageUrls.has(item.imageUrl);

            return (
              <div className="flex min-h-full flex-col divide-y divide-slate-200/80">
                {/* Inspector Header */}
                <div className="space-y-2.5 px-6 py-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-primary text-xs font-bold text-slate-600 tabular-nums">
                        รหัสแจ้งซ่อม #{item.repairId}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-[6px] border px-2 py-0.5 font-secondary text-xs font-semibold",
                          severityMeta.badgeClass,
                        )}
                      >
                        {severityMeta.label}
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

                  <h2 className="font-primary text-lg font-bold leading-snug text-slate-950">
                    {item.title}
                  </h2>

                  <p className="flex items-center gap-1.5 font-secondary text-xs font-medium text-brand-blue">
                    <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {item.facilityName} ({item.sportType})
                    </span>
                  </p>
                </div>

                {/* Progress Section */}
                <div className="space-y-2 px-6 py-4">
                  <div className="flex items-center justify-between gap-2 font-secondary text-xs">
                    <span
                      className={cn(
                        "font-semibold",
                        progress.isRejected
                          ? "text-destructive"
                          : "text-slate-700",
                      )}
                    >
                      {progress.label}
                    </span>
                    <span className="font-primary font-bold text-slate-900 tabular-nums">
                      {progress.percent}%
                    </span>
                  </div>
                  <Progress
                    value={progress.percent}
                    aria-label={`ความคืบหน้างานซ่อม #${item.repairId}: ${progress.label}`}
                    className="gap-0"
                  >
                    <ProgressTrack className="h-1.5 bg-slate-200/80">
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

                {/* Evidence & Description */}
                <div className="space-y-4 px-6 py-5">
                  {item.imageUrl && !isImageBroken ? (
                    <div className="relative flex justify-center overflow-hidden rounded-[8px] border border-slate-200/80 bg-slate-100/70 p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        loading="lazy"
                        decoding="async"
                        onError={() => {
                          if (item.imageUrl) {
                            handleMarkImageBroken(item.imageUrl);
                          }
                        }}
                        className="max-h-[220px] w-auto max-w-full rounded-[6px] object-contain"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedImage({
                            url: item.imageUrl as string,
                            alt: item.title,
                          })
                        }
                        aria-label="ขยายดูรูปถ่ายความเสียหายแบบเต็มภาพ"
                        className="absolute right-2.5 bottom-2.5 inline-flex h-9 cursor-pointer items-center gap-1 rounded-[6px] border border-slate-200 bg-white/95 px-2.5 font-primary text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
                      >
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>ดูภาพเต็ม</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-[6px] border border-slate-200/80 bg-white px-3 py-2 text-slate-600">
                      <ImageIcon
                        className="h-4 w-4 shrink-0 text-slate-400"
                        aria-hidden="true"
                      />
                      <span className="font-secondary text-xs">
                        {isImageBroken
                          ? "ไม่สามารถโหลดรูปถ่ายความเสียหายได้"
                          : "ผู้แจ้งไม่ได้แนบรูปถ่ายความเสียหาย"}
                      </span>
                    </div>
                  )}

                  <div>
                    <h3 className="font-primary text-xs font-bold text-slate-600">
                      รายละเอียดข้อขัดข้อง
                    </h3>
                    <p className="mt-1.5 max-w-[65ch] whitespace-pre-line font-secondary text-sm leading-relaxed text-slate-800">
                      {summaryText || "ไม่มีรายละเอียดเพิ่มเติม"}
                    </p>
                  </div>
                </div>

                {/* Clean Hairline Key-Value Telemetry */}
                <dl className="divide-y divide-slate-200/70 px-6 py-2 font-secondary text-xs">
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-600">ผู้แจ้งเรื่อง</dt>
                    <dd className="font-medium text-slate-900">
                      {item.reporterName ?? "ไม่ระบุตัวตน"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-600">วันที่รับแจ้ง</dt>
                    <dd className="font-medium text-slate-900 tabular-nums">
                      {formatThaiDateTime(item.createdAt)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-600">วงเงินที่ขออนุมัติ</dt>
                    <dd className="font-primary font-bold text-slate-900 tabular-nums">
                      {item.estimatedAmount !== null
                        ? formatCurrencyTHB(item.estimatedAmount)
                        : "ยังไม่ระบุ"}
                    </dd>
                  </div>
                  {approvalTier ? (
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <dt className="text-slate-600">เกณฑ์วงเงินอนุมัติ</dt>
                      <dd className="font-medium text-navy-surface">
                        {approvalTier.tierLabel} · {approvalTier.approver}
                      </dd>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-600">ค่าใช้จ่ายจริง</dt>
                    <dd className="font-primary font-bold text-slate-900 tabular-nums">
                      {item.status === "COMPLETED" || item.actualCost > 0
                        ? formatCurrencyTHB(item.actualCost)
                        : "—"}
                    </dd>
                  </div>
                  {item.completedAt ? (
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <dt className="text-slate-600">วันที่ปิดงาน</dt>
                      <dd className="font-medium text-slate-900 tabular-nums">
                        {formatThaiDateTime(item.completedAt)}
                      </dd>
                    </div>
                  ) : null}
                </dl>

                {item.completionNote ? (
                  <div className="px-6 py-4">
                    <p className="font-primary text-xs font-bold text-slate-600">
                      หมายเหตุการปิดงาน
                    </p>
                    <p className="mt-1 whitespace-pre-line font-secondary text-xs leading-relaxed text-slate-700">
                      {item.completionNote}
                    </p>
                  </div>
                ) : null}

                {/* Sticky Bottom Primary Navigation Action (Never Scrolls Below Fold) */}
                <div className="sticky bottom-0 mt-auto border-t border-slate-200/80 bg-slate-50 px-6 py-4">
                  <Link
                    href={buildDetailHref(item.repairId)}
                    className={cn(
                      buttonVariants({
                        variant: cta.isActionable ? "primary" : "outline",
                        size: "full",
                      }),
                      "h-10 gap-2 rounded-[6px] px-4 font-primary text-xs font-bold shadow-none",
                      !cta.isActionable &&
                        "border-slate-300 bg-white text-slate-900 hover:bg-slate-50",
                    )}
                  >
                    <span>{cta.label}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            );
          })()
        ) : (
          <div className="flex h-full min-h-[260px] flex-col items-center justify-center px-6 py-12 text-center">
            <p className="font-primary text-sm font-semibold text-slate-700">
              ไม่มีรายการที่เลือก
            </p>
            <p className="mt-1 font-secondary text-xs text-slate-600">
              เลือกรายการจากคิวทางด้านซ้ายเพื่อดูรายละเอียด
            </p>
          </div>
        )}
      </aside>

      {/* Accessible Inspector Image Lightbox */}
      {expandedImage ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={expandedImage.alt}
          onClick={() => setExpandedImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative max-h-[90vh] max-w-4xl overflow-hidden rounded-[8px] bg-white p-2"
          >
            <button
              ref={closeModalButtonRef}
              type="button"
              onClick={() => setExpandedImage(null)}
              aria-label="ปิดหน้าต่างดูภาพเต็ม"
              className="absolute top-3 right-3 inline-flex size-11 cursor-pointer items-center justify-center rounded-[6px] bg-slate-900/85 text-white hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow xl:size-9"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={expandedImage.url}
              alt={expandedImage.alt}
              className="max-h-[84vh] w-auto rounded-[6px] object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
