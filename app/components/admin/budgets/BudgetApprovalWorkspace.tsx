"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileCheck2,
  FileText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wrench,
} from "lucide-react";

import { KpiMetricStrip } from "@/app/components/dashboard/kit/KpiMetricStrip";
import {
  formatCurrencyTHB,
  formatThaiDateTime,
} from "@/app/components/staff/maintenance/maintenanceLabels";
import { Button } from "@/app/components/ui/Button";
import {
  GuidedSearchInput,
  type GuidedSearchQuickFilter,
  type GuidedSearchSuggestion,
} from "@/app/components/ui/GuidedSearchInput";
import {
  QueueLedger,
  QueueLedgerList,
  QueueLedgerPagination,
  QueueLedgerRow,
  QueueLedgerTabs,
  QueueLedgerToolbar,
  type QueueLedgerTabItem,
} from "@/app/components/ui/QueueLedger";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/app/components/ui/select";
import { StatusBadge } from "@/app/components/ui/StatusBadge";
import {
  BUDGET_APPROVAL_STATUS_META,
  COMMITTEE_POSITION_BADGE_STYLES,
  getApprovalTierByAmount,
  getReceiptDeadlineStatus,
  getTier1SlaStatus,
} from "@/lib/budget/approval-rules";
import { formatBaht } from "@/lib/budget/format";
import { notifySidebarBadgesChanged } from "@/lib/navigation/sidebar-events";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types/auth";
import type {
  ApprovalTierNumber,
  BudgetApprovalItemDTO,
  BudgetApprovalWorkspaceDTO,
} from "@/types/budget-approval";
import type { KpiStripItem } from "@/types/ui/dashboard-kit";

interface BudgetApprovalWorkspaceProps {
  readonly initialData: BudgetApprovalWorkspaceDTO;
  readonly initialError: string | null;
  readonly initialNowMs: number;
}

type ApprovalTab =
  | "PENDING_TREASURER"
  | "FORWARDED"
  | "PENDING_PRESIDENT"
  | "MY_CO_APPROVAL"
  | "PENDING_CO_APPROVAL"
  | "AWAITING_RECEIPT"
  | "APPROVED"
  | "REJECTED"
  | "ALL";

type TierFilter = "ALL" | "1" | "2" | "3" | "4";

const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  staff: "เจ้าหน้าที่สนาม",
  coach: "โค้ชผู้ฝึกสอน",
  admin: "คณะกรรมการบริหาร",
  user: "ผู้ใช้งานทั่วไป",
};

function getDefaultTab(
  position: BudgetApprovalWorkspaceDTO["actor"]["position"],
): ApprovalTab {
  if (position === "เหรัญญิก") return "PENDING_TREASURER";
  if (position === "ประธาน") return "PENDING_PRESIDENT";
  if (position === "รองประธาน") return "MY_CO_APPROVAL";
  return "ALL";
}

function formatTwoDigitCount(count: number): string {
  return String(count).padStart(2, "0");
}

function getTierBadgeStyle(tier: ApprovalTierNumber): string {
  switch (tier) {
    case 1:
      return "border-sky-200 bg-sky-50 text-sky-900";
    case 2:
      return "border-blue-200 bg-blue-50 text-brand-blue";
    case 3:
      return "border-gold-300 bg-gold-50 text-gold-900";
    case 4:
    default:
      return "border-navy-surface/25 bg-slate-100 text-navy-surface";
  }
}

function getEmptyStateCopy(
  tab: ApprovalTab,
  position: BudgetApprovalWorkspaceDTO["actor"]["position"],
  hasFilters: boolean,
): { readonly title: string; readonly description: string } {
  if (hasFilters) {
    return {
      title: "ไม่พบคำขอที่ตรงกับคำค้นหาหรือตัวกรอง",
      description: "ลองเปลี่ยนคำค้นหา ล้างตัวกรองระดับวงเงิน หรือสลับแท็บสถานะ",
    };
  }
  switch (tab) {
    case "PENDING_TREASURER":
      return {
        title: "ไม่มีคำขอรอตรวจงบประมาณในขณะนี้",
        description:
          "เมื่อเจ้าหน้าที่หรือโค้ชยื่นคำขอใหม่ รายการจะปรากฏที่นี่เพื่อให้เหรัญญิกตรวจงบก่อนเสนอประธาน",
      };
    case "PENDING_PRESIDENT":
      return {
        title: "ไม่มีรายการที่ผ่านการตรวจงบจากเหรัญญิกและรอพิจารณา",
        description:
          "ตามระเบียบชมรม รายการที่ยังอยู่ระหว่างรอเหรัญญิกตรวจงบจะไม่แสดงจนกว่าจะได้รับการเสนอเรื่องแล้ว",
      };
    case "MY_CO_APPROVAL":
      return {
        title: "ไม่มีรายการที่มอบหมายให้คุณลงนามร่วมในขณะนี้",
        description:
          "สำหรับคำขอระดับที่ 3 (2,001 – 5,000 บาท) เมื่อประธานลงนามคนที่ 1 และมอบหมายชื่อคุณ รายการจะมาปรากฏที่นี่",
      };
    case "PENDING_CO_APPROVAL":
      return {
        title: "ไม่มีรายการรอผู้ร่วมอนุมัติ (1/2)",
        description:
          "รายการระดับที่ 3 ที่ประธานลงนามแล้วและรอลงนามคนที่ 2 จะแสดงที่นี่",
      };
    case "AWAITING_RECEIPT":
      return {
        title: "ไม่มีรายการที่ค้างแนบใบเสร็จภายใน 7 วัน",
        description: "คำขอที่ได้รับอนุมัติแล้วทั้งหมดแนบหลักฐานครบถ้วนเรียบร้อย",
      };
    case "FORWARDED":
      return {
        title: "ไม่มีรายการที่อยู่ระหว่างรออนุมัติหลังตรวจงบ",
        description:
          "รายการที่คุณตรวจงบผ่านและเสนอประธานแล้วแต่ยังไม่สิ้นสุดจะติดตามได้ที่นี่",
      };
    case "APPROVED":
      return {
        title: "ยังไม่มีรายการที่ได้รับอนุมัติ",
        description: "คำขอที่ผ่านการอนุมัติครบตามเกณฑ์ข้อ 11 จะแสดงอยู่ที่นี่",
      };
    case "REJECTED":
      return {
        title: "ไม่มีรายการที่ไม่อนุมัติหรือถูกตีกลับ",
        description:
          position === "เหรัญญิก"
            ? "รายการที่คุณตีกลับหรือถูกไม่อนุมัติจะบันทึกประวัติไว้ที่นี่"
            : "รายการที่ผ่านเหรัญญิกแล้วแต่ไม่ได้รับอนุมัติจะแสดงอยู่ที่นี่",
      };
    case "ALL":
    default:
      return {
        title: "ยังไม่มีรายการอนุมัติงบประมาณที่เปิดให้ดูได้",
        description:
          position === "เหรัญญิก"
            ? "เมื่อมีคำขอเบิกงบเข้ามาในระบบ รายการจะแสดงทั้งหมดที่นี่"
            : "ตามระเบียบชมรม ประธานและกรรมการจะเห็นเฉพาะรายการที่ผ่านการตรวจงบจากเหรัญญิกแล้วเท่านั้น",
      };
  }
}

export function BudgetApprovalWorkspace({
  initialData,
  initialError,
  initialNowMs,
}: BudgetApprovalWorkspaceProps) {
  const router = useRouter();
  const [data, setData] = useState<BudgetApprovalWorkspaceDTO>(initialData);
  const [nowMs, setNowMs] = useState<number>(initialNowMs);
  const [loadError, setLoadError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [activeTab, setActiveTab] = useState<ApprovalTab>(() =>
    getDefaultTab(initialData.actor.position),
  );
  const [tierFilter, setTierFilter] = useState<TierFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const { actor, budgetHealth, summary } = data;
  const isTreasurer = actor.position === "เหรัญญิก";
  const isPresident = actor.position === "ประธาน";
  const isVicePresident = actor.position === "รองประธาน";

  const statusTabs = useMemo<readonly QueueLedgerTabItem<ApprovalTab>[]>(() => {
    const receiptTab: QueueLedgerTabItem<ApprovalTab> = {
      value: "AWAITING_RECEIPT",
      label: "ติดตามหลักฐาน 7 วัน",
      count: summary.awaitingReceipt,
      badgeText:
        summary.overdueReceipt > 0
          ? `เกิน ${summary.overdueReceipt}`
          : undefined,
      badgeTone: summary.overdueReceipt > 0 ? "danger" : undefined,
    };

    if (isTreasurer) {
      return [
        {
          value: "PENDING_TREASURER",
          label: "รอตรวจงบ",
          count: summary.pendingTreasurer,
          badgeText:
            summary.tier1SlaUrgent > 0
              ? `เร่งด่วน ${summary.tier1SlaUrgent}`
              : undefined,
          badgeTone: summary.tier1SlaUrgent > 0 ? "danger" : undefined,
        },
        {
          value: "FORWARDED",
          label: "ส่งต่อรออนุมัติ",
          count: summary.pendingPresident + summary.pendingCoApproval,
        },
        {
          value: "APPROVED",
          label: "อนุมัติแล้ว",
          count: summary.approved,
        },
        receiptTab,
        {
          value: "REJECTED",
          label: "ไม่อนุมัติ / ตีกลับ",
          count: summary.rejected,
        },
        {
          value: "ALL",
          label: "ทั้งหมด",
          count: summary.totalVisible,
        },
      ];
    }

    if (isPresident) {
      return [
        {
          value: "PENDING_PRESIDENT",
          label: "รอประธานพิจารณา",
          count: summary.pendingPresident,
        },
        {
          value: "PENDING_CO_APPROVAL",
          label: "รอผู้ร่วมลงนาม (1/2)",
          count: summary.pendingCoApproval,
        },
        {
          value: "APPROVED",
          label: "อนุมัติแล้ว",
          count: summary.approved,
        },
        receiptTab,
        {
          value: "REJECTED",
          label: "ไม่อนุมัติ",
          count: summary.rejected,
        },
        {
          value: "ALL",
          label: "ทั้งหมด",
          count: summary.totalVisible,
        },
      ];
    }

    if (isVicePresident) {
      return [
        {
          value: "MY_CO_APPROVAL",
          label: "รอฉันลงนามร่วม",
          count: summary.assignedToMeCoApproval,
          badgeText:
            summary.assignedToMeCoApproval > 0 ? "ต้องลงนาม" : undefined,
          badgeTone: summary.assignedToMeCoApproval > 0 ? "danger" : undefined,
        },
        {
          value: "PENDING_PRESIDENT",
          label: "รอประธานพิจารณา",
          count: summary.pendingPresident,
        },
        {
          value: "PENDING_CO_APPROVAL",
          label: "รอผู้ร่วมลงนามทั้งหมด",
          count: summary.pendingCoApproval,
        },
        {
          value: "APPROVED",
          label: "อนุมัติแล้ว",
          count: summary.approved,
        },
        receiptTab,
        {
          value: "REJECTED",
          label: "ไม่อนุมัติ",
          count: summary.rejected,
        },
        {
          value: "ALL",
          label: "ทั้งหมด",
          count: summary.totalVisible,
        },
      ];
    }

    return [
      {
        value: "ALL",
        label: "ทั้งหมด",
        count: summary.totalVisible,
      },
      {
        value: "PENDING_PRESIDENT",
        label: "รอประธานพิจารณา",
        count: summary.pendingPresident,
      },
      {
        value: "PENDING_CO_APPROVAL",
        label: "รอผู้ร่วมลงนาม (1/2)",
        count: summary.pendingCoApproval,
      },
      {
        value: "APPROVED",
        label: "อนุมัติแล้ว",
        count: summary.approved,
      },
      receiptTab,
      {
        value: "REJECTED",
        label: "ไม่อนุมัติ",
        count: summary.rejected,
      },
    ];
  }, [isPresident, isTreasurer, isVicePresident, summary]);

  const kpiItems = useMemo<readonly KpiStripItem[]>(() => {
    const receiptKpi: KpiStripItem = {
      id: "approval-kpi-receipts",
      label: "ติดตามหลักฐาน 7 วัน",
      value: formatTwoDigitCount(summary.awaitingReceipt),
      unit: "รายการ",
      trend: summary.overdueReceipt > 0 ? "down" : "flat",
      deltaLabel:
        summary.overdueReceipt > 0
          ? `เกินกำหนด ${summary.overdueReceipt}`
          : "อยู่ในกำหนด",
      comparisonLabel: "รายการที่อนุมัติแล้วรอใบเสร็จ",
      tone: summary.overdueReceipt > 0 ? "danger" : "warning",
      icon: <FileCheck2 className="size-4" aria-hidden="true" />,
      tooltipText:
        "ติดตามคำขอที่ได้รับอนุมัติแล้วแต่ยังไม่แนบภาพหรือใบเสร็จภายใน 7 วันตามระเบียบข้อ 11",
    };

    const approvedKpi: KpiStripItem = {
      id: "approval-kpi-approved",
      label: "อนุมัติแล้ว",
      value: formatTwoDigitCount(summary.approved),
      unit: "รายการ",
      trend: summary.approved > 0 ? "up" : "flat",
      deltaLabel: formatCurrencyTHB(summary.approvedTotalAmount),
      comparisonLabel: "วงเงินอนุมัติรวม (ที่แสดงได้)",
      tone: "success",
      icon: <CheckCircle2 className="size-4" aria-hidden="true" />,
      tooltipText: "คำขอที่ผ่านการลงนามครบถ้วนตามเกณฑ์วงเงินข้อ 11",
    };

    if (isTreasurer) {
      return [
        {
          id: "approval-kpi-treasurer-queue",
          label: "รอเหรัญญิกตรวจงบ",
          value: formatTwoDigitCount(summary.pendingTreasurer),
          unit: "รายการ",
          trend: summary.tier1SlaUrgent > 0 ? "down" : "flat",
          deltaLabel:
            summary.tier1SlaUrgent > 0
              ? `≤500 บ. เร่งด่วน ${summary.tier1SlaUrgent}`
              : "เป้า ≤ 24 ชม.",
          comparisonLabel: formatCurrencyTHB(summary.pendingActionAmount),
          tone: summary.tier1SlaUrgent > 0 ? "danger" : "brand",
          icon: <Clock className="size-4" aria-hidden="true" />,
          tooltipText:
            "รายการรอตรวจงบก่อนเสนอประธาน (วงเงินไม่เกิน 500 บาท มีเป้าตรวจภายใน 24 ชม.)",
        },
        {
          id: "approval-kpi-forwarded",
          label: "ส่งต่อรออนุมัติ",
          value: formatTwoDigitCount(
            summary.pendingPresident + summary.pendingCoApproval,
          ),
          unit: "รายการ",
          trend: "flat",
          deltaLabel: `รอร่วมลงนาม ${summary.pendingCoApproval}`,
          comparisonLabel: "ผ่านการตรวจงบแล้ว",
          tone: "navy",
          icon: <ShieldCheck className="size-4" aria-hidden="true" />,
          tooltipText: "คำขอที่เหรัญญิกตรวจงบผ่านและเสนอไปยังประธานแล้ว",
        },
        approvedKpi,
        receiptKpi,
      ];
    }

    if (isPresident) {
      return [
        {
          id: "approval-kpi-president-queue",
          label: "รอประธานพิจารณา",
          value: formatTwoDigitCount(summary.pendingPresident),
          unit: "รายการ",
          trend: summary.pendingPresident > 0 ? "up" : "flat",
          deltaLabel: formatCurrencyTHB(summary.pendingActionAmount),
          comparisonLabel: "ผ่านเหรัญญิกแล้ว",
          tone: "brand",
          icon: <ShieldCheck className="size-4" aria-hidden="true" />,
          tooltipText: "คำขอที่เหรัญญิกตรวจงบและเสนอเรื่องให้ประธานพิจารณาแล้ว",
        },
        {
          id: "approval-kpi-co-pending",
          label: "รอผู้ร่วมลงนาม (1/2)",
          value: formatTwoDigitCount(summary.pendingCoApproval),
          unit: "รายการ",
          trend: "flat",
          deltaLabel: "ระดับที่ 3",
          comparisonLabel: "2,001 – 5,000 บาท",
          tone: "navy",
          icon: <UserCheck className="size-4" aria-hidden="true" />,
          tooltipText:
            "คำขอที่ประธานลงนามคนที่ 1 แล้วและรอให้กรรมการที่ได้รับมอบหมายลงนามคนที่ 2",
        },
        approvedKpi,
        receiptKpi,
      ];
    }

    if (isVicePresident) {
      return [
        {
          id: "approval-kpi-my-co",
          label: "รอฉันลงนามร่วม",
          value: formatTwoDigitCount(summary.assignedToMeCoApproval),
          unit: "รายการ",
          trend: summary.assignedToMeCoApproval > 0 ? "up" : "flat",
          deltaLabel: formatCurrencyTHB(summary.pendingActionAmount),
          comparisonLabel: "ระดับที่ 3 ที่มอบหมาย",
          tone: summary.assignedToMeCoApproval > 0 ? "danger" : "brand",
          icon: <UserCheck className="size-4" aria-hidden="true" />,
          tooltipText:
            "คำขอระดับที่ 3 (2,001 – 5,000 บาท) ที่ประธานมอบหมายให้คุณลงนามร่วมเป็นคนที่ 2",
        },
        {
          id: "approval-kpi-president-wait",
          label: "รอประธานพิจารณา",
          value: formatTwoDigitCount(summary.pendingPresident),
          unit: "รายการ",
          trend: "flat",
          deltaLabel: "ผ่านเหรัญญิกแล้ว",
          comparisonLabel: "ดูได้อย่างเดียว",
          tone: "navy",
          icon: <Clock className="size-4" aria-hidden="true" />,
          tooltipText: "รายการที่ผ่านเหรัญญิกแล้วและอยู่ระหว่างรอประธานพิจารณา",
        },
        approvedKpi,
        receiptKpi,
      ];
    }

    return [
      {
        id: "approval-kpi-post-treasurer",
        label: "รอพิจารณา (หลังตรวจงบ)",
        value: formatTwoDigitCount(summary.pendingPresident),
        unit: "รายการ",
        trend: "flat",
        deltaLabel: "ผ่านเหรัญญิกแล้ว",
        comparisonLabel: "โหมดอ่านอย่างเดียว",
        tone: "neutral",
        icon: <Clock className="size-4" aria-hidden="true" />,
      },
      {
        id: "approval-kpi-co-wait",
        label: "รอผู้ร่วมลงนาม (1/2)",
        value: formatTwoDigitCount(summary.pendingCoApproval),
        unit: "รายการ",
        trend: "flat",
        deltaLabel: "ระดับที่ 3",
        comparisonLabel: "โหมดอ่านอย่างเดียว",
        tone: "navy",
        icon: <UserCheck className="size-4" aria-hidden="true" />,
      },
      approvedKpi,
      receiptKpi,
    ];
  }, [isPresident, isTreasurer, isVicePresident, summary]);

  const filteredItems = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    const normalizedId = keyword.replace(/^#/, "");

    const matched = data.items.filter((item) => {
      if (activeTab === "PENDING_TREASURER" && item.status !== "PENDING") {
        return false;
      }
      if (
        activeTab === "FORWARDED" &&
        item.status !== "TREASURER_VERIFIED" &&
        item.status !== "PENDING_CO_APPROVAL"
      ) {
        return false;
      }
      if (
        activeTab === "PENDING_PRESIDENT" &&
        item.status !== "TREASURER_VERIFIED"
      ) {
        return false;
      }
      if (
        activeTab === "MY_CO_APPROVAL" &&
        !(
          item.status === "PENDING_CO_APPROVAL" &&
          item.coApprovers.some(
            (c) => c.decision === "PENDING" && c.assignedUserId === actor.userId,
          )
        )
      ) {
        return false;
      }
      if (
        activeTab === "PENDING_CO_APPROVAL" &&
        item.status !== "PENDING_CO_APPROVAL"
      ) {
        return false;
      }
      if (activeTab === "APPROVED" && item.status !== "APPROVED") {
        return false;
      }
      if (activeTab === "REJECTED" && item.status !== "REJECTED") {
        return false;
      }
      if (activeTab === "AWAITING_RECEIPT") {
        const hasEvidence = Boolean(
          item.docsUrl || item.linkedRepairCompletionDocsUrl,
        );
        if (item.status !== "APPROVED" || hasEvidence) return false;
      }

      const tier = getApprovalTierByAmount(item.totalEstimatedAmount);
      if (tierFilter !== "ALL" && String(tier.tier) !== tierFilter) {
        return false;
      }

      if (!keyword) return true;
      return (
        item.title.toLowerCase().includes(keyword) ||
        item.requesterName.toLowerCase().includes(keyword) ||
        (normalizedId !== "" && String(item.requestId).includes(normalizedId)) ||
        (item.resolutionRef?.toLowerCase().includes(keyword) ?? false) ||
        item.items.some((sub) => sub.itemName.toLowerCase().includes(keyword))
      );
    });

    // เรียงลำดับตามความเร่งด่วนของแต่ละแท็บ
    return [...matched].sort((a, b) => {
      if (activeTab === "PENDING_TREASURER") {
        const tierA = getApprovalTierByAmount(a.totalEstimatedAmount).tier;
        const tierB = getApprovalTierByAmount(b.totalEstimatedAmount).tier;
        const slaA = tierA === 1 ? getTier1SlaStatus(a.createdAt, nowMs) : null;
        const slaB = tierB === 1 ? getTier1SlaStatus(b.createdAt, nowMs) : null;

        const scoreA =
          slaA?.state === "overdue"
            ? 3
            : slaA?.state === "warning"
              ? 2
              : tierA === 1
                ? 1
                : 0;
        const scoreB =
          slaB?.state === "overdue"
            ? 3
            : slaB?.state === "warning"
              ? 2
              : tierB === 1
                ? 1
                : 0;
        if (scoreA !== scoreB) return scoreB - scoreA;
        return Date.parse(a.createdAt) - Date.parse(b.createdAt);
      }

      if (activeTab === "AWAITING_RECEIPT") {
        const aTime = a.approvedDate ? Date.parse(a.approvedDate) : 0;
        const bTime = b.approvedDate ? Date.parse(b.approvedDate) : 0;
        return aTime - bTime;
      }

      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [activeTab, actor.userId, data.items, nowMs, searchQuery, tierFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, pageSize, safePage]);

  const searchSuggestions = useMemo<readonly GuidedSearchSuggestion[]>(() => {
    if (!searchQuery.trim()) return [];
    return filteredItems.slice(0, 5).map((item) => {
      const statusMeta = BUDGET_APPROVAL_STATUS_META[item.status];
      const tier = getApprovalTierByAmount(item.totalEstimatedAmount);
      return {
        id: String(item.requestId),
        title: item.title,
        subtitle: `${tier.shortTierLabel} · ${item.requesterName}`,
        meta: formatCurrencyTHB(item.totalEstimatedAmount),
        badge: (
          <StatusBadge
            variant={statusMeta.variant}
            label={statusMeta.shortLabel}
            surface="pill"
          />
        ),
      };
    });
  }, [filteredItems, searchQuery]);

  const quickFilters = useMemo<readonly GuidedSearchQuickFilter[]>(
    () =>
      (
        [
          { id: "ALL", label: "ทุกระดับ" },
          { id: "1", label: "≤500 บ." },
          { id: "2", label: "501–2,000" },
          { id: "3", label: "2,001–5,000" },
          { id: "4", label: ">5,000 บ." },
        ] as const
      ).map((item) => ({
        id: item.id,
        label: item.label,
        active: tierFilter === item.id,
        onSelect: () => {
          setTierFilter(item.id);
          setCurrentPage(1);
        },
      })),
    [tierFilter],
  );

  const hasActiveFilters = searchQuery.trim() !== "" || tierFilter !== "ALL";

  const handleRefresh = async (silent = false) => {
    setIsRefreshing(true);
    try {
      const response = await fetch("/api/admin/budget-approvals", {
        method: "GET",
        cache: "no-store",
      });
      const body = (await response.json().catch(() => null)) as {
        readonly ok?: boolean;
        readonly data?: BudgetApprovalWorkspaceDTO;
        readonly message?: string;
      } | null;

      if (!response.ok || !body?.ok || !body.data) {
        const message =
          body?.message ?? "ไม่สามารถโหลดรายการอนุมัติงบประมาณได้";
        setLoadError(message);
        if (!silent) notify.error(message);
        return;
      }

      setLoadError(null);
      setData(body.data);
      setNowMs(Date.now());
      notifySidebarBadgesChanged();
      router.refresh();
      if (!silent) notify.success("อัปเดตคิวอนุมัติงบประมาณล่าสุดแล้ว");
    } catch {
      const message = "เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง";
      setLoadError(message);
      if (!silent) notify.error(message);
    } finally {
      setIsRefreshing(false);
    }
  };

  const utilizationPercent =
    budgetHealth && budgetHealth.allocatedAmount > 0
      ? Math.min(
          100,
          Math.round(
            (budgetHealth.usedDisbursedAmount / budgetHealth.allocatedAmount) *
              100,
          ),
        )
      : 0;
  const committedPercent =
    budgetHealth && budgetHealth.allocatedAmount > 0
      ? Math.min(
          100 - utilizationPercent,
          Math.round(
            (budgetHealth.committedPendingDisbursement /
              budgetHealth.allocatedAmount) *
              100,
          ),
        )
      : 0;

  const emptyCopy = getEmptyStateCopy(
    activeTab,
    actor.position,
    hasActiveFilters,
  );

  const nowMsForRender = nowMs;

  return (
    <QueueLedger className="min-h-dvh">
      {/* Unassigned Committee Position Banner */}
      {!actor.position ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-gold-300 bg-gold-50 px-5 py-3 text-gold-900 sm:px-8"
        >
          <div className="flex items-start gap-2">
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-gold-700"
              aria-hidden="true"
            />
            <p className="font-secondary text-xs leading-relaxed">
              บัญชีของคุณยังไม่ได้ระบุตำแหน่งคณะกรรมการ จึงดูได้เฉพาะรายการที่ผ่านการตรวจงบจากเหรัญญิกแล้วแบบอ่านอย่างเดียว
              (ไม่สามารถกดตรวจงบหรืออนุมัติแทนได้)
            </p>
          </div>
          <Link
            href="/admin/committee"
            className="inline-flex h-10 shrink-0 items-center rounded-[6px] border border-gold-400 bg-gold-400 px-3 font-primary text-xs font-bold text-slate-950 transition-colors hover:bg-gold-500 xl:h-8"
          >
            ตั้งตำแหน่งคณะกรรมการ
          </Link>
        </div>
      ) : null}

      {/* Grounded Header + Budget Health Strip + Role KPI Strip */}
      <div className="border-b border-slate-200/80 bg-slate-50/70">
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <div className="min-w-0">
            <h1 className="font-primary text-lg font-bold tracking-tight text-slate-950 sm:text-xl">
              อนุมัติงบประมาณ
            </h1>
            <p className="mt-0.5 font-secondary text-xs text-slate-600 tabular-nums">
              {isTreasurer
                ? "ขั้นที่ 1 เหรัญญิกตรวจงบและเสนอเรื่องตามระเบียบข้อ 11"
                : isPresident
                  ? "พิจารณาอนุมัติเฉพาะรายการที่ผ่านการตรวจงบจากเหรัญญิกแล้ว"
                  : isVicePresident
                    ? "ลงนามร่วมอนุมัติระดับ 3 และติดตามรายการหลังผ่านเหรัญญิก"
                    : "ติดตามรายการหลังผ่านการตรวจงบจากเหรัญญิก (อ่านอย่างเดียว)"}
              {budgetHealth
                ? ` · ปีงบประมาณ ${budgetHealth.fiscalYear}`
                : " · ยังไม่มีปีงบประมาณที่เปิดใช้งาน"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {actor.position ? (
              <span
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-[6px] border px-2.5 font-primary text-xs font-bold",
                  COMMITTEE_POSITION_BADGE_STYLES[actor.position],
                )}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{actor.position}</span>
              </span>
            ) : (
              <span className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-slate-300 bg-white px-2.5 font-primary text-xs font-semibold text-slate-700">
                <span>ยังไม่ระบุตำแหน่ง</span>
              </span>
            )}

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
          </div>
        </header>

        {/* Budget Health Strip (Reuses BudgetHealthStrip layout rhythm with net effective balance) */}
        {budgetHealth ? (
          <section
            aria-label={`สรุปยอดงบประมาณปีงบประมาณ ${budgetHealth.fiscalYear}`}
            className="border-t border-slate-200/70 px-5 py-5 sm:px-8"
          >
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] lg:items-end lg:gap-8">
              <div>
                <p className="font-secondary text-xs font-medium text-slate-600">
                  งบใช้ได้สุทธิ (หลังหักยอดผูกพัน)
                </p>
                <p
                  className={cn(
                    "mt-1 font-primary text-3xl font-bold tracking-tight tabular-nums sm:text-4xl",
                    budgetHealth.effectiveAvailableAmount < 0
                      ? "text-destructive"
                      : "text-slate-950",
                  )}
                >
                  {formatBaht(budgetHealth.effectiveAvailableAmount)}
                </p>
              </div>

              <div className="lg:border-l lg:border-slate-200/80 lg:pl-6">
                <p className="font-secondary text-xs font-medium text-slate-600">
                  งบคงเหลือในบัญชี
                </p>
                <p className="mt-1 font-primary text-xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
                  {formatBaht(budgetHealth.remainingAmount)}
                </p>
                <p className="mt-0.5 font-secondary text-xs text-slate-500">
                  หักจริงเมื่อบันทึกยอดจ่ายจริง
                </p>
              </div>

              <div className="lg:border-l lg:border-slate-200/80 lg:pl-6">
                <p className="font-secondary text-xs font-medium text-slate-600">
                  ยอดผูกพันรอเบิกจ่าย
                </p>
                <p className="mt-1 font-primary text-xl font-bold tracking-tight text-gold-900 tabular-nums sm:text-2xl">
                  {formatBaht(budgetHealth.committedPendingDisbursement)}
                </p>
                <p className="mt-0.5 font-secondary text-xs text-slate-500">
                  อนุมัติ/รอลงนามร่วม ยังไม่จ่ายจริง
                </p>
              </div>

              <div className="lg:border-l lg:border-slate-200/80 lg:pl-6">
                <p className="font-secondary text-xs font-medium text-slate-600">
                  งบประมาณรวมที่ได้รับ
                </p>
                <p className="mt-1 font-primary text-xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
                  {formatBaht(budgetHealth.allocatedAmount)}
                </p>
                <p className="mt-0.5 font-secondary text-xs text-slate-500 tabular-nums">
                  {budgetHealth.trancheCount} ก้อนงบ · จ่ายจริงแล้ว{" "}
                  {utilizationPercent}%
                </p>
              </div>
            </div>

            {/* Dual utilization track: disbursed (brand-blue) + committed pending (gold-400) */}
            <div
              role="progressbar"
              aria-label={`เบิกจ่ายแล้ว ${utilizationPercent}% และผูกพันรอจ่าย ${committedPercent}%`}
              aria-valuenow={utilizationPercent + committedPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-5 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80"
            >
              <div
                className="h-full bg-brand-blue transition-[width] duration-300 ease-out"
                style={{ width: `${utilizationPercent}%` }}
              />
              <div
                className="h-full bg-gold-400 transition-[width] duration-300 ease-out"
                style={{ width: `${committedPercent}%` }}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 font-secondary text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-brand-blue"
                />
                เบิกจ่ายจริงแล้ว ({formatBaht(budgetHealth.usedDisbursedAmount)})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-gold-400"
                />
                ยอดผูกพันรอจ่าย (
                {formatBaht(budgetHealth.committedPendingDisbursement)})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-slate-300"
                />
                งบใช้ได้สุทธิ ({formatBaht(budgetHealth.effectiveAvailableAmount)})
              </span>
            </div>
          </section>
        ) : null}

        {/* Role-Tailored KPI Strip */}
        <div className="px-5 pb-4 sm:px-8 sm:pb-5">
          <KpiMetricStrip
            items={kpiItems}
            ariaLabel="สรุปคิวอนุมัติงบประมาณตามตำแหน่ง"
            className="rounded-[8px] shadow-none"
          />
        </div>
      </div>

      {/* QueueLedger Tabs */}
      <QueueLedgerTabs
        tabs={statusTabs}
        value={activeTab}
        onValueChange={(nextTab) => {
          setActiveTab(nextTab);
          setCurrentPage(1);
        }}
        ariaLabel="กรองคิวอนุมัติงบประมาณตามขั้นตอน"
        countText={
          hasActiveFilters
            ? `แสดง ${filteredItems.length}/${data.items.length}`
            : `${filteredItems.length} รายการ`
        }
        showReset={hasActiveFilters}
        onReset={() => {
          setSearchQuery("");
          setTierFilter("ALL");
          setCurrentPage(1);
        }}
      />

      {/* Toolbar: Search + Clause 11 Tier Select */}
      <QueueLedgerToolbar>
        <div className="min-w-[220px] flex-1 sm:max-w-lg">
          <GuidedSearchInput
            inputRef={searchInputRef}
            value={searchQuery}
            onChange={(nextValue) => {
              setSearchQuery(nextValue);
              setCurrentPage(1);
            }}
            placeholder="ค้นหา #ID, ชื่อคำขอ, ผู้ขอ, รายการ หรือเลขที่มติ..."
            ariaLabel="ค้นหารายการอนุมัติงบประมาณ"
            shortcutHint="/"
            quickFilters={quickFilters}
            suggestions={searchSuggestions}
            onSelectSuggestion={(suggestion) => {
              router.push(`/admin/budgets/${suggestion.id}`);
            }}
            className="[&>div:first-child]:min-h-11 [&>div:first-child]:rounded-[6px] [&>div:first-child]:border-slate-200 [&>div:first-child]:bg-white xl:[&>div:first-child]:min-h-9"
          />
        </div>

        <Select
          value={tierFilter}
          onValueChange={(val) => {
            if (
              val === "ALL" ||
              val === "1" ||
              val === "2" ||
              val === "3" ||
              val === "4"
            ) {
              setTierFilter(val);
              setCurrentPage(1);
            }
          }}
        >
          <SelectTrigger
            aria-label="กรองตามระดับวงเงินข้อ 11"
            className="h-11 w-full rounded-[6px] border-slate-200 bg-white px-3 font-primary text-xs font-semibold text-slate-800 sm:w-[210px] xl:h-9"
          >
            <SelectValue placeholder="ทุกระดับวงเงินข้อ 11" />
          </SelectTrigger>
          <SelectContent align="end" className="min-w-[220px] rounded-[8px]">
            <SelectItem value="ALL" className="text-xs font-medium">
              ทุกระดับวงเงิน (ข้อ 11)
            </SelectItem>
            <SelectItem value="1" className="text-xs font-medium">
              ระดับ 1 · ไม่เกิน 500 บาท
            </SelectItem>
            <SelectItem value="2" className="text-xs font-medium">
              ระดับ 2 · 501 – 2,000 บาท
            </SelectItem>
            <SelectItem value="3" className="text-xs font-medium">
              ระดับ 3 · 2,001 – 5,000 บาท
            </SelectItem>
            <SelectItem value="4" className="text-xs font-medium">
              ระดับ 4 · มากกว่า 5,000 บาท
            </SelectItem>
          </SelectContent>
        </Select>
      </QueueLedgerToolbar>

      {/* Load Error Banner */}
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
            onClick={() => void handleRefresh(false)}
            className="h-10 rounded-[6px] border-red-300 bg-white px-3 font-primary text-xs font-semibold text-destructive hover:bg-red-100/60"
          >
            ลองโหลดใหม่
          </Button>
        </div>
      ) : null}

      {/* Queue List */}
      <section aria-label="รายการคำขออนุมัติงบประมาณ" className="flex flex-1 flex-col">
        {!isRefreshing && filteredItems.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
            <FileText
              className="h-7 w-7 text-slate-400"
              strokeWidth={1.65}
              aria-hidden="true"
            />
            <p className="mt-3 font-primary text-sm font-bold text-slate-900">
              {emptyCopy.title}
            </p>
            <p className="mt-1 max-w-md font-secondary text-xs leading-relaxed text-slate-600">
              {emptyCopy.description}
            </p>
          </div>
        ) : (
          <QueueLedgerList
            isLoading={isRefreshing && data.items.length === 0}
            isRefreshing={isRefreshing}
            className="flex-1"
          >
            {paginatedItems.map((item: BudgetApprovalItemDTO) => {
              const statusMeta = BUDGET_APPROVAL_STATUS_META[item.status];
              const tier = getApprovalTierByAmount(item.totalEstimatedAmount);
              const showTier1Sla =
                item.status === "PENDING" && tier.tier === 1;
              const sla = showTier1Sla
                ? getTier1SlaStatus(item.createdAt, nowMsForRender)
                : null;
              const hasEvidence = Boolean(
                item.docsUrl || item.linkedRepairCompletionDocsUrl,
              );
              const receiptStatus =
                item.status === "APPROVED"
                  ? getReceiptDeadlineStatus(
                      item.approvedDate,
                      hasEvidence,
                      nowMsForRender,
                    )
                  : null;
              const isAssignedToMe =
                item.status === "PENDING_CO_APPROVAL" &&
                item.coApprovers.some(
                  (c) =>
                    c.decision === "PENDING" &&
                    c.assignedUserId === actor.userId,
                );
              const totalCoSigners = item.coApprovers.length;
              const approvedCoSigners = item.coApprovers.filter(
                (c) => c.decision === "APPROVED",
              ).length;
              const pendingCoNames = item.coApprovers
                .filter((c) => c.decision === "PENDING")
                .map((c) => c.assignedUserName ?? "กรรมการบริหาร");

              return (
                <QueueLedgerRow
                  key={item.requestId}
                  selected={isAssignedToMe}
                  onClick={() => router.push(`/admin/budgets/${item.requestId}`)}
                >
                  {/* Left: ID + Title + Clause 11 Tier + SLA / Repair Badges */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="shrink-0 font-primary text-xs font-bold text-slate-500 tabular-nums">
                        #{item.requestId}
                      </span>
                      <span className="min-w-0 max-w-full truncate font-primary text-sm font-bold text-slate-950">
                        {item.title}
                      </span>
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center rounded-[6px] border px-1.5 py-0.5 font-primary text-xs font-bold",
                          getTierBadgeStyle(tier.tier),
                        )}
                      >
                        {tier.shortTierLabel}
                      </span>
                      {item.linkedRepairId ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-[6px] border border-blue-200 bg-blue-50 px-1.5 py-0.5 font-secondary text-xs font-semibold text-brand-blue">
                          <Wrench className="h-3 w-3" aria-hidden="true" />
                          <span>งานซ่อม #{item.linkedRepairId}</span>
                        </span>
                      ) : null}
                      {sla ? (
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1 rounded-[6px] border px-1.5 py-0.5 font-secondary text-xs font-semibold tabular-nums",
                            sla.state === "overdue"
                              ? "border-red-300 bg-red-50 text-destructive"
                              : sla.state === "warning"
                                ? "border-gold-300 bg-gold-50 text-gold-900"
                                : "border-sky-200 bg-sky-50 text-sky-900",
                          )}
                        >
                          {sla.isUrgent ? (
                            <AlertTriangle
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                          ) : (
                            <Clock className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>{sla.label}</span>
                        </span>
                      ) : null}
                      {receiptStatus && receiptStatus.state !== "submitted" ? (
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1 rounded-[6px] border px-1.5 py-0.5 font-secondary text-xs font-semibold tabular-nums",
                            receiptStatus.state === "overdue"
                              ? "border-red-300 bg-red-50 text-destructive"
                              : receiptStatus.state === "due_soon"
                                ? "border-gold-300 bg-gold-50 text-gold-900"
                                : "border-slate-200 bg-slate-50 text-slate-700",
                          )}
                        >
                          <FileCheck2 className="h-3 w-3" aria-hidden="true" />
                          <span>{receiptStatus.label}</span>
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-secondary text-xs text-slate-600">
                      <span>
                        {item.requesterName} ({ROLE_LABELS[item.requesterRole]})
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="tabular-nums">
                        {formatThaiDateTime(item.createdAt)}
                      </span>
                      {item.status === "PENDING_CO_APPROVAL" &&
                      totalCoSigners > 0 ? (
                        <>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={cn(
                              "font-semibold tabular-nums",
                              isAssignedToMe
                                ? "text-brand-blue"
                                : "text-slate-700",
                            )}
                          >
                            {isAssignedToMe
                              ? `มอบหมายให้คุณลงนามร่วม (${approvedCoSigners + 1}/${totalCoSigners + 1})`
                              : `รอ ${pendingCoNames.join(", ")} ลงนาม (${approvedCoSigners + 1}/${totalCoSigners + 1})`}
                          </span>
                        </>
                      ) : null}
                      {item.currentRound > 1 ? (
                        <>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-medium text-slate-600 tabular-nums">
                            รอบที่ {item.currentRound}
                          </span>
                        </>
                      ) : null}
                      {item.resolutionRef ? (
                        <>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-medium text-navy-surface tabular-nums">
                            มติ {item.resolutionRef}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>

                  {/* Right: Status + Amount + Chevron */}
                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    <StatusBadge
                      variant={statusMeta.variant}
                      label={statusMeta.shortLabel}
                      surface="pill"
                    />
                    <span className="min-w-[88px] text-right font-primary text-sm font-bold text-slate-950 tabular-nums">
                      {formatCurrencyTHB(item.totalEstimatedAmount)}
                    </span>
                    <ChevronRight
                      className="hidden h-4 w-4 shrink-0 text-slate-400 sm:block"
                      aria-hidden="true"
                    />
                  </div>
                </QueueLedgerRow>
              );
            })}
          </QueueLedgerList>
        )}

        {filteredItems.length > 0 ? (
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
          />
        ) : null}
      </section>
    </QueueLedger>
  );
}
