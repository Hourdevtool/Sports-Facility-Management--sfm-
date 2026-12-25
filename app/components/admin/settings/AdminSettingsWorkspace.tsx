"use client";

import * as React from "react";
import {
  ArrowRight,
  CalendarRange,
  ChevronDown,
  Clock,
  Lock,
  LockOpen,
  Plus,
  TriangleAlert,
} from "lucide-react";

import {
  BudgetTrancheForm,
  BudgetTrancheFormSkeleton,
} from "@/app/components/admin/settings/BudgetTrancheForm";
import {
  BudgetTrancheLedger,
  BudgetTrancheLedgerSkeleton,
} from "@/app/components/admin/settings/BudgetTrancheLedger";
import { FiscalYearSheetForm } from "@/app/components/admin/settings/FiscalYearSheetForm";
import { Skeleton } from "@/app/components/ui/skeleton";
import {
  FISCAL_YEAR_EXPIRY_WARNING_DAYS,
  formatBaht,
  formatThaiShortDate,
  getFiscalYearExpiryAlert,
  getFiscalYearOptions,
} from "@/lib/budget/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type {
  AddBudgetTrancheInput,
  BudgetTranche,
  CreateBudgetTranchePayload,
  CreateFiscalYearInput,
  FiscalYearRecord,
  UpdateBudgetTrancheInput,
  UpdatedFiscalYearDTO,
  UpdateFiscalYearDatesInput,
} from "@/types/budget";
import type { ApiResponse } from "@/types/http";

type InspectorTab = "fiscal" | "tranche";

export interface AdminSettingsWorkspaceProps {
  readonly initialFiscalYears?: readonly FiscalYearRecord[];
  readonly onCreateFiscalYear?: (
    input: CreateFiscalYearInput
  ) => void | Promise<void>;
  readonly onUpdateFiscalYearDates?: (
    input: UpdateFiscalYearDatesInput
  ) => void | Promise<void>;
  readonly onToggleFiscalYearStatus?: (
    fiscalYearId: string,
    nextStatus: "active" | "closed"
  ) => void | Promise<void>;
  readonly onAddBudgetTranche?: (
    input: AddBudgetTrancheInput
  ) => void | Promise<void>;
  readonly onUpdateBudgetTranche?: (
    input: UpdateBudgetTrancheInput
  ) => void | Promise<void>;
  readonly onDeleteBudgetTranche?: (
    fiscalYearId: string,
    trancheId: string
  ) => void | Promise<void>;
}

export function AdminSettingsWorkspace({
  initialFiscalYears = [],
  onCreateFiscalYear,
  onUpdateFiscalYearDates,
  onToggleFiscalYearStatus,
  onAddBudgetTranche,
  onUpdateBudgetTranche,
  onDeleteBudgetTranche,
}: AdminSettingsWorkspaceProps = {}) {
  // พื้นที่ทำงานหลักสำหรับตั้งค่าปีงบประมาณและจัดการรายการก้อนงบประมาณ
  // เก็บรายการปีงบประมาณใน state โดยเริ่มจากข้อมูลที่ Server โหลดมาให้
  const [fiscalYears, setFiscalYears] =
    React.useState<readonly FiscalYearRecord[]>(initialFiscalYears);
  const [selectedYearId, setSelectedYearId] = React.useState<string | null>(
    () =>
      initialFiscalYears.find((item) => item.status === "active")?.id ??
      initialFiscalYears[0]?.id ??
      null
  );
  const [inspectorTab, setInspectorTab] = React.useState<InspectorTab>(
    initialFiscalYears.length > 0 ? "tranche" : "fiscal"
  );
  const [creatingNewYear, setCreatingNewYear] = React.useState<boolean>(false);
  const [isCreatingYear, setIsCreatingYear] = React.useState<boolean>(false);
  const [isSubmittingTranche, setIsSubmittingTranche] =
    React.useState<boolean>(false);
  const [editingTrancheId, setEditingTrancheId] = React.useState<string | null>(
    null
  );
  const [highlightInspector, setHighlightInspector] =
    React.useState<boolean>(false);
  const inspectorRef = React.useRef<HTMLElement | null>(null);

  // เปิดฟอร์มสร้างปีงบใหม่พร้อมเลื่อนสายตา/ไฮไลต์ไปยังแผงด้านขวาอย่างต่อเนื่อง
  const handleFocusCreateNewYear = () => {
    // สลับแผงด้านขวาไปโหมดสร้างปีงบใหม่และเลื่อนหน้าจอไปโฟกัส
    setEditingTrancheId(null);
    setCreatingNewYear(true);
    setInspectorTab("fiscal");
    setHighlightInspector(true);
    inspectorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => setHighlightInspector(false), 900);
  };

  const selectedYear = React.useMemo(
    () =>
      fiscalYears.find((item) => item.id === selectedYearId) ??
      fiscalYears.find((item) => item.status === "active") ??
      fiscalYears[0] ??
      null,
    [fiscalYears, selectedYearId]
  );

  // รายการก้อนงบประมาณที่กำลังเปิดแก้ไขอยู่ในแผงด้านขวา
  const editingTranche = React.useMemo(
    () =>
      selectedYear?.tranches.find((item) => item.id === editingTrancheId) ??
      null,
    [selectedYear, editingTrancheId]
  );

  const existingYears = React.useMemo(
    () => fiscalYears.map((item) => item.fiscalYear),
    [fiscalYears]
  );

  const hasAvailableYears = React.useMemo(() => {
    const existingSet = new Set(existingYears);
    return getFiscalYearOptions(existingYears).some(
      (year) => !existingSet.has(year)
    );
  }, [existingYears]);

  // ตรวจสถานะวันสิ้นสุดของปีงบประมาณที่เปิดใช้งานอยู่ (แจ้งเตือนล่วงหน้า 7 วัน)
  const expiryAlert = React.useMemo(
    () => getFiscalYearExpiryAlert(fiscalYears),
    [fiscalYears]
  );

  // แจ้งเตือนผ่าน Toast 1 ครั้งเมื่อปีงบประมาณใกล้สิ้นสุด (≤ 7 วัน) หรือเลยกำหนดแล้ว
  React.useEffect(() => {
    // แสดง Toast แจ้งเตือนเมื่อปีงบประมาณที่เปิดใช้งานใกล้สิ้นสุดหรือเลยกำหนด
    if (!expiryAlert || expiryAlert.urgency === "no_active") return;

    if (expiryAlert.urgency === "expiring_soon") {
      const remainLabel =
        expiryAlert.daysRemaining === 0
          ? "วันนี้"
          : `อีก ${expiryAlert.daysRemaining} วัน`;
      notify.warning(
        `ปีงบประมาณ ${expiryAlert.fiscalYear} จะสิ้นสุดใน${remainLabel}`,
        {
          id: "fiscal-year-expiry-alert",
          description: `สิ้นสุดวันที่ ${formatThaiShortDate(expiryAlert.endDate ?? "")} กรุณากำหนดปีงบประมาณใหม่ล่วงหน้าเพื่อให้ระบบใช้งานได้ต่อเนื่อง`,
          duration: 7000,
        }
      );
      return;
    }

    notify.warning(
      `ปีงบประมาณ ${expiryAlert.fiscalYear} เลยวันสิ้นสุดแล้ว`,
      {
        id: "fiscal-year-expiry-alert",
        description: `สิ้นสุดเมื่อ ${formatThaiShortDate(expiryAlert.endDate ?? "")} กรุณากำหนดและเปิดใช้งานปีงบประมาณใหม่`,
        duration: 7000,
      }
    );
  }, [expiryAlert]);

  const totalAllocated = React.useMemo(() => {
    if (!selectedYear) return 0;
    return selectedYear.tranches.reduce((sum, item) => sum + item.amount, 0);
  }, [selectedYear]);

  const usedAmount = selectedYear?.usedAmount ?? 0;
  const remainingAmount = Math.max(0, totalAllocated - usedAmount);
  const utilizationPercent =
    totalAllocated > 0
      ? Math.min(100, Math.round((usedAmount / totalAllocated) * 100))
      : 0;

  // บันทึกปีงบประมาณใหม่ผ่าน POST /api/admin/budgets
  const handleCreateYear = async (data: CreateFiscalYearInput) => {
    // ส่งข้อมูลสร้างปีงบประมาณใหม่ไปยัง API และอัปเดต state
    if (isCreatingYear) return;

    if (onCreateFiscalYear) {
      await onCreateFiscalYear(data);
      setCreatingNewYear(false);
      setInspectorTab("tranche");
      return;
    }

    setIsCreatingYear(true);
    try {
      const res = await fetch("/api/admin/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      const json = (await res.json()) as ApiResponse<{
        readonly fiscalYear: FiscalYearRecord;
      }>;

      if (!res.ok || !json.ok) {
        notify.error(json.ok ? "สร้างปีงบประมาณไม่สำเร็จ" : json.message);
        return;
      }

      const created = json.data.fiscalYear;
      // เพิ่มปีใหม่เข้า state; ถ้าปีใหม่เปิดใช้งาน (active) ให้ปรับปีอื่นเป็น closed ตามกฎ DB
      setFiscalYears((prev) =>
        [
          created,
          ...prev.map((item) =>
            created.status === "active"
              ? { ...item, status: "closed" as const }
              : item
          ),
        ].sort((a, b) => b.fiscalYear.localeCompare(a.fiscalYear))
      );
      setSelectedYearId(created.id);
      setCreatingNewYear(false);
      setInspectorTab(created.status === "closed" ? "fiscal" : "tranche");
      notify.success(
        created.status === "closed"
          ? `สร้างปีงบประมาณ ${created.fiscalYear} แล้ว (ปิดปีงบอัตโนมัติเนื่องจากเลยวันสิ้นสุด)`
          : `สร้างปีงบประมาณ ${created.fiscalYear} เรียบร้อยแล้ว`
      );
    } catch {
      notify.error("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setIsCreatingYear(false);
    }
  };

  // อัปเดตช่วงวันเปิด-ปิดของปีงบประมาณผ่าน PATCH /api/admin/budgets/[id]
  const handleUpdateYearDates = async (data: CreateFiscalYearInput) => {
    // ส่งข้อมูลอัปเดตวันเริ่มต้น-สิ้นสุดของปีงบประมาณไปยัง API
    if (!selectedYear) return;
    if (onUpdateFiscalYearDates) {
      await onUpdateFiscalYearDates({
        fiscalYearId: selectedYear.id,
        startDate: data.startDate,
        endDate: data.endDate,
      });
      return;
    }

    try {
      const res = await fetch(
        `/api/admin/budgets/${encodeURIComponent(selectedYear.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            startDate: data.startDate,
            endDate: data.endDate,
          }),
        }
      );

      const json = (await res.json()) as ApiResponse<{
        readonly fiscalYear: UpdatedFiscalYearDTO;
      }>;

      if (!res.ok || !json.ok) {
        notify.error(
          json.ok ? "แก้ไขช่วงวันที่ปีงบประมาณไม่สำเร็จ" : json.message
        );
        return;
      }

      const updated = json.data.fiscalYear;
      const autoClosed =
        selectedYear.status === "active" && updated.status === "closed";
      setFiscalYears((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? {
                ...item,
                startDate: updated.startDate,
                endDate: updated.endDate,
                status: updated.status,
              }
            : item
        )
      );
      if (autoClosed) {
        setEditingTrancheId(null);
      }
      notify.success(
        autoClosed
          ? `อัปเดตช่วงวันที่ปีงบประมาณ ${selectedYear.fiscalYear} แล้ว (ปิดปีงบอัตโนมัติเนื่องจากเลยวันสิ้นสุด)`
          : `อัปเดตช่วงวันที่ปีงบประมาณ ${selectedYear.fiscalYear} เรียบร้อยแล้ว`
      );
    } catch {
      notify.error("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    }
  };

  // สลับสถานะเปิด/ปิดปีงบประมาณผ่าน PATCH /api/admin/budgets/[id]
  const handleRequestToggleStatus = async () => {
    // ถามยืนยันและสลับสถานะเปิด/ปิดการใช้งานของปีงบประมาณที่เลือก
    if (!selectedYear) return;

    const isClosing = selectedYear.status === "active";
    const nextStatus = isClosing ? "closed" : "active";
    const confirmed = await notify.confirm({
      title: isClosing
        ? `ยืนยันการปิดปีงบประมาณ ${selectedYear.fiscalYear}?`
        : `เปิดใช้งานปีงบประมาณ ${selectedYear.fiscalYear} อีกครั้ง?`,
      description: isClosing
        ? "เมื่อปิดปีงบประมาณแล้ว จะไม่สามารถเพิ่มหรือลบรายการก้อนงบได้ และจะแสดงเป็นข้อมูลย้อนหลังแบบอ่านอย่างเดียว"
        : "เมื่อเปิดใช้งานปีนี้ ปีงบประมาณอื่นที่เปิดอยู่จะถูกปิดอัตโนมัติ",
      confirmText: isClosing ? "ปิดปีงบประมาณ" : "เปิดใช้งานอีกครั้ง",
      cancelText: "ยกเลิก",
      tone: isClosing ? "warning" : "primary",
    });

    if (!confirmed) return;

    if (onToggleFiscalYearStatus) {
      await onToggleFiscalYearStatus(selectedYear.id, nextStatus);
      return;
    }

    try {
      const res = await fetch(
        `/api/admin/budgets/${encodeURIComponent(selectedYear.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      const json = (await res.json()) as ApiResponse<{
        readonly fiscalYear: UpdatedFiscalYearDTO;
      }>;

      if (!res.ok || !json.ok) {
        notify.error(
          json.ok ? "เปลี่ยนสถานะปีงบประมาณไม่สำเร็จ" : json.message
        );
        return;
      }

      const updated = json.data.fiscalYear;
      // ถ้าเปิดใช้งานปีนี้ ให้ปิดปีอื่นทั้งหมดใน state ให้ตรงกับ DB
      setFiscalYears((prev) =>
        prev.map((item) => {
          if (item.id === updated.id) {
            return { ...item, status: updated.status };
          }
          if (updated.status === "active") {
            return { ...item, status: "closed" };
          }
          return item;
        })
      );
      if (updated.status === "closed") {
        setEditingTrancheId(null);
      }
      notify.success(
        updated.status === "closed"
          ? `ปิดปีงบประมาณ ${selectedYear.fiscalYear} เรียบร้อยแล้ว`
          : `เปิดใช้งานปีงบประมาณ ${selectedYear.fiscalYear} อีกครั้งแล้ว`
      );
    } catch {
      notify.error("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    }
  };

  // เพิ่มรายละเอียดก้อนงบประมาณผ่าน POST /api/admin/budgets/[id]/tranches
  const handleAddTranche = async (
    data: CreateBudgetTranchePayload
  ): Promise<boolean> => {
    // ส่งข้อมูลก้อนงบประมาณใหม่ไปยัง API และเพิ่มเข้าตาราง
    if (!selectedYear || selectedYear.status === "closed") return false;

    setIsSubmittingTranche(true);
    try {
      if (onAddBudgetTranche) {
        await onAddBudgetTranche({
          fiscalYearId: selectedYear.id,
          amount: data.amount,
          receivedDate: data.receivedDate,
          source: data.source,
          description: data.description,
        });
        return true;
      }

      const res = await fetch(
        `/api/admin/budgets/${encodeURIComponent(selectedYear.id)}/tranches`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      );

      const json = (await res.json()) as ApiResponse<{
        readonly tranche: BudgetTranche;
      }>;

      if (!res.ok || !json.ok) {
        notify.error(json.ok ? "บันทึกก้อนงบประมาณไม่สำเร็จ" : json.message);
        return false;
      }

      const createdTranche = json.data.tranche;
      setFiscalYears((prev) =>
        prev.map((item) =>
          item.id === selectedYear.id
            ? {
                ...item,
                tranches: [createdTranche, ...item.tranches].sort((a, b) =>
                  b.receivedDate.localeCompare(a.receivedDate)
                ),
              }
            : item
        )
      );
      notify.success("บันทึกก้อนงบประมาณเรียบร้อยแล้ว");
      return true;
    } catch {
      notify.error("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
      return false;
    } finally {
      setIsSubmittingTranche(false);
    }
  };

  // เปิดโหมดแก้ไขรายการก้อนงบในแผงด้านขวา
  const handleSelectEditTranche = (tranche: BudgetTranche) => {
    // เลือกก้อนงบประมาณเพื่อเปิดแก้ไขในแผงด้านขวา
    if (!selectedYear || selectedYear.status === "closed") return;
    setEditingTrancheId(tranche.id);
    setCreatingNewYear(false);
    setInspectorTab("tranche");
  };

  // แก้ไขรายละเอียดก้อนงบประมาณผ่าน PATCH /api/admin/budgets/[id]/tranches/[trancheId]
  const handleUpdateTranche = async (
    trancheId: string,
    data: CreateBudgetTranchePayload
  ): Promise<boolean> => {
    // ส่งข้อมูลแก้ไขก้อนงบประมาณไปยัง API และอัปเดตตาราง
    if (!selectedYear || selectedYear.status === "closed") return false;

    setIsSubmittingTranche(true);
    try {
      if (onUpdateBudgetTranche) {
        await onUpdateBudgetTranche({
          fiscalYearId: selectedYear.id,
          trancheId,
          ...data,
        });
        setEditingTrancheId(null);
        return true;
      }

      const res = await fetch(
        `/api/admin/budgets/${encodeURIComponent(selectedYear.id)}/tranches/${encodeURIComponent(trancheId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      );

      const json = (await res.json()) as ApiResponse<{
        readonly tranche: BudgetTranche;
      }>;

      if (!res.ok || !json.ok) {
        notify.error(json.ok ? "แก้ไขก้อนงบประมาณไม่สำเร็จ" : json.message);
        return false;
      }

      const updatedTranche = json.data.tranche;
      setFiscalYears((prev) =>
        prev.map((item) =>
          item.id === selectedYear.id
            ? {
                ...item,
                tranches: item.tranches
                  .map((t) => (t.id === updatedTranche.id ? updatedTranche : t))
                  .sort((a, b) => b.receivedDate.localeCompare(a.receivedDate)),
              }
            : item
        )
      );
      setEditingTrancheId(null);
      notify.success("แก้ไขรายละเอียดก้อนงบประมาณเรียบร้อยแล้ว");
      return true;
    } catch {
      notify.error("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
      return false;
    } finally {
      setIsSubmittingTranche(false);
    }
  };

  // ลบรายละเอียดก้อนงบประมาณผ่าน DELETE /api/admin/budgets/[id]/tranches/[trancheId]
  const handleDeleteTranche = async (trancheId: string) => {
    // ลบรายการก้อนงบประมาณออกจากระบบและอัปเดต state
    if (!selectedYear || selectedYear.status === "closed") return;
    if (onDeleteBudgetTranche) {
      await onDeleteBudgetTranche(selectedYear.id, trancheId);
      return;
    }

    try {
      const res = await fetch(
        `/api/admin/budgets/${encodeURIComponent(selectedYear.id)}/tranches/${encodeURIComponent(trancheId)}`,
        { method: "DELETE" }
      );

      const json = (await res.json()) as ApiResponse<{
        readonly deletedId: string;
      }>;

      if (!res.ok || !json.ok) {
        notify.error(json.ok ? "ลบรายการก้อนงบประมาณไม่สำเร็จ" : json.message);
        return;
      }

      setFiscalYears((prev) =>
        prev.map((item) =>
          item.id === selectedYear.id
            ? {
                ...item,
                tranches: item.tranches.filter((t) => t.id !== trancheId),
              }
            : item
        )
      );
      if (editingTrancheId === trancheId) {
        setEditingTrancheId(null);
      }
      notify.success("ลบรายการก้อนงบประมาณเรียบร้อยแล้ว");
    } catch {
      notify.error("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง");
    }
  };

  const isClosed = selectedYear?.status === "closed";
  const isShowingCreateYear = !selectedYear || creatingNewYear;

  return (
    <div className="flex min-h-dvh flex-col bg-white xl:flex-row">
      {/* Main Left Ledger Pane (Pure White, Full Bleed) */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Bar */}
        <header className="flex min-h-16 flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 px-6 py-3.5 sm:px-8">
          <div className="flex flex-wrap items-center gap-4">
            <h1 className="font-primary text-lg font-bold tracking-tight text-slate-950">
              ตั้งค่าปีงบประมาณ
            </h1>

            {selectedYear ? (
              fiscalYears.length <= 4 ? (
                <div
                  role="tablist"
                  aria-label="เลือกปีงบประมาณ"
                  className="inline-flex items-center gap-0.5 rounded-[8px] bg-slate-100 p-0.5"
                >
                  {fiscalYears.map((item) => {
                    const isSelected = item.id === selectedYear.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedYearId(item.id);
                          setCreatingNewYear(false);
                          setEditingTrancheId(null);
                        }}
                        className={cn(
                          "flex h-7 cursor-pointer items-center gap-1 rounded-[6px] px-2.5 font-primary text-xs font-semibold whitespace-nowrap tabular-nums transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40",
                          isSelected
                            ? "bg-white text-slate-950 shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                            : "text-slate-500 hover:text-slate-900"
                        )}
                      >
                        <span>ปี {item.fiscalYear}</span>
                        {item.status === "closed" ? (
                          <Lock
                            className="size-3 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : (
                // ยุบเป็น Dropdown กะทัดรัดเมื่อมีหลายปีงบประมาณ (> 4 ปี) เพื่อไม่ให้หัวเว็บล้นและตัดบรรทัด
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <select
                      aria-label="เลือกปีงบประมาณ"
                      value={selectedYear.id}
                      onChange={(event) => {
                        setSelectedYearId(event.target.value);
                        setCreatingNewYear(false);
                        setEditingTrancheId(null);
                      }}
                      className="h-9 cursor-pointer appearance-none rounded-[8px] border border-slate-300 bg-white pr-8 pl-3 font-primary text-xs font-semibold text-slate-950 tabular-nums transition-colors outline-none hover:border-slate-400 focus-visible:border-brand-blue focus-visible:ring-2 focus-visible:ring-brand-blue/30"
                    >
                      {fiscalYears.map((item) => (
                        <option key={item.id} value={item.id}>
                          ปีงบประมาณ {item.fiscalYear}{" "}
                          {item.status === "active"
                            ? "· เปิดใช้งาน"
                            : "· ปิดงบแล้ว"}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-slate-500"
                      aria-hidden="true"
                    />
                  </div>
                  <span className="hidden font-secondary text-xs text-slate-400 tabular-nums sm:inline">
                    ทั้งหมด {fiscalYears.length} ปี
                  </span>
                </div>
              )
            ) : null}
          </div>

          {/* Right Meta & Quiet Status Control */}
          <div className="flex flex-wrap items-center gap-3">
            {selectedYear ? (
              <>
                <span className="inline-flex items-center gap-1.5 font-secondary text-xs text-slate-500 tabular-nums">
                  <CalendarRange
                    className="size-3.5 text-slate-400"
                    strokeWidth={1.65}
                    aria-hidden="true"
                  />
                  <span>
                    {formatThaiShortDate(selectedYear.startDate)} –{" "}
                    {formatThaiShortDate(selectedYear.endDate)}
                  </span>
                </span>

                <button
                  type="button"
                  onClick={() => void handleRequestToggleStatus()}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 font-secondary text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
                >
                  {isClosed ? (
                    <>
                      <LockOpen
                        className="size-3.5"
                        strokeWidth={1.65}
                        aria-hidden="true"
                      />
                      <span>เปิดใช้งานอีกครั้ง</span>
                    </>
                  ) : (
                    <>
                      <Lock
                        className="size-3.5"
                        strokeWidth={1.65}
                        aria-hidden="true"
                      />
                      <span>ปิดปีงบ</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <span className="font-secondary text-xs text-slate-400">
                ยังไม่ได้กำหนดปีงบประมาณ
              </span>
            )}
          </div>
        </header>

        {/* Data-Bound Fiscal Year Expiry / Missing Active Alert */}
        {expiryAlert ? (() => {
          const isSoon = expiryAlert.urgency === "expiring_soon";
          const isExpired = expiryAlert.urgency === "expired";
          const overdueDays =
            isExpired && expiryAlert.daysRemaining !== null
              ? Math.abs(expiryAlert.daysRemaining)
              : null;
          const remainingRatio =
            isSoon && expiryAlert.daysRemaining !== null
              ? Math.max(
                  0.08,
                  Math.min(
                    1,
                    (FISCAL_YEAR_EXPIRY_WARNING_DAYS -
                      expiryAlert.daysRemaining +
                      1) /
                      (FISCAL_YEAR_EXPIRY_WARNING_DAYS + 1)
                  )
                )
              : 1;

          const statusPillText = isSoon
            ? expiryAlert.daysRemaining === 0
              ? "สิ้นสุดวันนี้"
              : `เหลือ ${expiryAlert.daysRemaining} วัน`
            : isExpired
              ? overdueDays
                ? `เลยกำหนด ${overdueDays} วัน`
                : "เลยกำหนดแล้ว"
              : "ยังไม่เปิดปีงบ";

          const headlineText = isSoon
            ? `ปีงบประมาณ ${expiryAlert.fiscalYear} กำลังจะสิ้นสุดวันที่ ${formatThaiShortDate(expiryAlert.endDate ?? "")}`
            : isExpired
              ? `ปีงบประมาณ ${expiryAlert.fiscalYear} สิ้นสุดไปแล้วเมื่อ ${formatThaiShortDate(expiryAlert.endDate ?? "")}`
              : "ยังไม่มีปีงบประมาณที่เปิดใช้งานอยู่ในระบบ";

          const descriptionText =
            expiryAlert.urgency === "no_active"
              ? "กำหนดปีงบใหม่หรือเปิดใช้งานปีงบประมาณ เพื่อเปิดรับการบันทึกและเบิกจ่ายงบ"
              : "กำหนดปีงบประมาณใหม่ล่วงหน้า เพื่อไม่ให้การบันทึกงบและคำขอเบิกจ่ายหยุดชะงัก";

          return (
            <div
              key={`${expiryAlert.urgency}-${expiryAlert.fiscalYear ?? "none"}`}
              role="alert"
              className={cn(
                "sfm-alert-enter relative overflow-hidden border-b px-5 py-4 text-slate-950 sm:px-8",
                isSoon
                  ? "border-gold-300 bg-gold-50"
                  : "border-red-200 bg-red-50/60"
              )}
            >
              <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
                <div className="flex items-start gap-3">
                  {/* Animated Status Beacon */}
                  <div className="relative mt-0.5 flex size-9 shrink-0 items-center justify-center">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "sfm-beacon-ping absolute inset-0 rounded-full",
                        isSoon ? "bg-gold-400" : "bg-red-400"
                      )}
                    />
                    <span
                      className={cn(
                        "relative inline-flex size-9 items-center justify-center rounded-full",
                        isSoon
                          ? "bg-gold-200/90 text-gold-800"
                          : "bg-red-100 text-destructive"
                      )}
                    >
                      {isSoon ? (
                        <Clock className="size-4" strokeWidth={2} aria-hidden="true" />
                      ) : (
                        <TriangleAlert
                          className="size-4"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </div>

                  {/* Scannable Countdown Pill + Clear 2-Line Copy */}
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2.5 py-0.5 font-primary text-xs font-bold tabular-nums",
                          isSoon
                            ? "bg-gold-400/80 text-gold-900"
                            : "bg-red-800 text-white"
                        )}
                      >
                        {statusPillText}
                      </span>
                      <p className="font-primary text-sm font-bold leading-snug text-slate-950">
                        {headlineText}
                      </p>
                    </div>
                    <p className="font-secondary text-xs leading-relaxed text-slate-700">
                      {descriptionText}
                    </p>
                  </div>
                </div>

                {/* Responsive Touch-Friendly CTA (44px full-width on mobile, crisp inline on desktop) */}
                {hasAvailableYears ? (
                  <button
                    type="button"
                    onClick={handleFocusCreateNewYear}
                    className={cn(
                      "group inline-flex h-11 w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] px-4 font-primary text-xs font-semibold transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40 sm:h-9 sm:w-auto",
                      isSoon
                        ? "bg-gold-400 text-gold-900 hover:bg-gold-500"
                        : "bg-red-800 text-white hover:bg-red-900"
                    )}
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    <span>กำหนดปีงบใหม่</span>
                    <ArrowRight
                      className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none"
                      aria-hidden="true"
                    />
                  </button>
                ) : null}
              </div>

              {/* 7-Day Visual Countdown Track (GPU scaleX) */}
              {isSoon ? (
                <div
                  aria-hidden="true"
                  className="absolute right-0 bottom-0 left-0 h-[3px] bg-gold-200/70"
                >
                  <div
                    className="sfm-bar-reveal h-full bg-gold-500"
                    style={{ width: `${Math.round(remainingRatio * 100)}%` }}
                  />
                </div>
              ) : null}
            </div>
          );
        })() : null}

        {/* Quiet Editorial Financial Strip */}
        <section
          aria-label="สรุปสถานะงบประมาณ"
          className="border-b border-slate-200/80 px-6 py-7 sm:px-8"
        >
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="font-secondary text-xs font-medium text-slate-500">
                {selectedYear
                  ? `งบประมาณคงเหลือ · ปีงบประมาณ ${selectedYear.fiscalYear}`
                  : "งบประมาณคงเหลือ"}
              </p>
              <p className="mt-1.5 font-primary text-4xl font-bold tracking-tight text-slate-950 tabular-nums">
                {formatBaht(remainingAmount)}
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-8">
              <div>
                <p className="font-secondary text-xs text-slate-400">
                  งบรวมที่ได้รับ
                </p>
                <p className="mt-1 font-primary text-lg font-bold text-slate-900 tabular-nums">
                  {formatBaht(totalAllocated)}
                </p>
              </div>

              <div className="border-l border-slate-200/80 pl-8">
                <p className="font-secondary text-xs text-slate-400">
                  ใช้จ่ายไปแล้ว
                </p>
                <p className="mt-1 font-primary text-lg font-bold text-slate-900 tabular-nums">
                  {formatBaht(usedAmount)}
                </p>
              </div>

              <div className="border-l border-slate-200/80 pl-8">
                <p className="font-secondary text-xs text-slate-400">
                  จำนวนงวด
                </p>
                <p className="mt-1 font-primary text-lg font-bold text-slate-900 tabular-nums">
                  {selectedYear?.tranches.length ?? 0} งวด
                </p>
              </div>
            </div>
          </div>

          {/* 2px Hairline Utilization Line */}
          <div
            role="progressbar"
            aria-label="สัดส่วนการใช้งบประมาณ"
            aria-valuenow={utilizationPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-6 h-0.5 w-full overflow-hidden bg-slate-100"
          >
            <div
              className="h-full bg-brand-blue transition-[width] duration-300 ease-out"
              style={{ width: `${utilizationPercent}%` }}
            />
          </div>
        </section>

        {/* Full-Bleed Ledger Table */}
        <BudgetTrancheLedger
          fiscalYear={selectedYear?.fiscalYear ?? null}
          tranches={selectedYear?.tranches ?? []}
          totalAllocated={totalAllocated}
          isClosed={Boolean(isClosed)}
          editingTrancheId={editingTrancheId}
          onEditTranche={handleSelectEditTranche}
          onDeleteTranche={(trancheId) => void handleDeleteTranche(trancheId)}
        />
      </div>

      {/* Right Full-Height Inspector Pane (#F8FAFC, Edge-to-Edge, Zero Cards) */}
      <aside
        ref={inspectorRef}
        aria-label="แผงจัดการปีงบประมาณและก้อนงบ"
        className={cn(
          "flex w-full shrink-0 flex-col border-t border-slate-200/80 bg-[#F8FAFC] transition-shadow duration-300 xl:sticky xl:top-0 xl:h-dvh xl:w-[400px] xl:border-t-0 xl:border-l 2xl:w-[420px]",
          highlightInspector && "ring-2 ring-inset ring-brand-blue/45"
        )}
      >
        {/* Inspector Segmented Switcher */}
        <div className="flex h-16 shrink-0 items-center border-b border-slate-200/80 px-6">
          <div
            role="tablist"
            aria-label="สลับโหมดแผงจัดการ"
            className="grid w-full grid-cols-2 rounded-[10px] bg-slate-200/70 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={inspectorTab === "fiscal"}
              onClick={() => setInspectorTab("fiscal")}
              className={cn(
                "h-8 cursor-pointer rounded-[8px] font-primary text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40",
                inspectorTab === "fiscal"
                  ? "bg-white text-slate-950 shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              ปีงบประมาณ
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={inspectorTab === "tranche"}
              onClick={() => setInspectorTab("tranche")}
              className={cn(
                "h-8 cursor-pointer rounded-[8px] font-primary text-xs font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40",
                inspectorTab === "tranche"
                  ? "bg-white text-slate-950 shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              {editingTranche ? "แก้ไขก้อนงบ" : "เพิ่มก้อนงบ"}
            </button>
          </div>
        </div>

        {/* Inspector Form Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {inspectorTab === "fiscal" ? (
            <div>
              <div className="mb-5 flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-primary text-base font-bold tracking-tight text-slate-950">
                    {isShowingCreateYear
                      ? "กำหนดปีงบประมาณ "
                      : `ช่วงวันที่ · ปีงบประมาณ ${selectedYear.fiscalYear}`}
                  </h2>
                  <p className="mt-1 font-secondary text-xs leading-relaxed text-slate-500">
                    {isShowingCreateYear
                      ? "เลือกปี พ.ศ. ระบบจะเติมวันเริ่มต้น–วันสิ้นสุดมาตรฐานให้อัตโนมัติ"
                      : "ปรับวันเปิด–ปิดของปีงบประมาณนี้โดยไม่กระทบยอดงบที่บันทึกไว้"}
                  </p>
                </div>

                {selectedYear && !creatingNewYear && hasAvailableYears ? (
                  <button
                    type="button"
                    onClick={() => setCreatingNewYear(true)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-secondary text-xs font-semibold text-brand-blue transition-colors hover:bg-brand-blue/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    <span>ปีใหม่</span>
                  </button>
                ) : null}
              </div>

              {isShowingCreateYear ? (
                <FiscalYearSheetForm
                  key="create-year"
                  mode="create"
                  existingYears={existingYears}
                  onCancel={
                    selectedYear ? () => setCreatingNewYear(false) : undefined
                  }
                  onSubmit={(data) => void handleCreateYear(data)}
                />
              ) : (
                <FiscalYearSheetForm
                  key={selectedYear.id}
                  mode="edit"
                  existingYears={existingYears}
                  initialYear={selectedYear.fiscalYear}
                  initialStartDate={selectedYear.startDate}
                  initialEndDate={selectedYear.endDate}
                  onSubmit={(data) => void handleUpdateYearDates(data)}
                />
              )}
            </div>
          ) : (
            <BudgetTrancheForm
              key={editingTranche ? editingTranche.id : "create-tranche"}
              fiscalYear={selectedYear?.fiscalYear ?? null}
              disabled={!selectedYear || Boolean(isClosed)}
              isSubmitting={isSubmittingTranche}
              editingTranche={editingTranche}
              onCancelEdit={() => setEditingTrancheId(null)}
              disabledReason={
                !selectedYear
                  ? 'กรุณากำหนดปีงบประมาณในแท็บ "ปีงบประมาณ" ก่อนเริ่มบันทึกก้อนงบ'
                  : isClosed
                    ? `ปีงบประมาณ ${selectedYear.fiscalYear} ปิดงบแล้ว หากต้องการเพิ่มให้กด "เปิดใช้งานอีกครั้ง" ด้านบน`
                    : undefined
              }
              onAddTranche={handleAddTranche}
              onUpdateTranche={handleUpdateTranche}
            />
          )}
        </div>
      </aside>
    </div>
  );
}

// Skeleton ของหน้าตั้งค่าปีงบประมาณ (ประกอบจาก Skeleton ย่อยของแต่ละ Component เพื่อลดความซ้ำซ้อน)
export function AdminSettingsWorkspaceSkeleton() {
  // แสดงโครงร่างระหว่างรอโหลดหน้าตั้งค่าปีงบประมาณ
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดข้อมูลปีงบประมาณ"
      className="flex min-h-dvh flex-col bg-white xl:flex-row"
    >
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Bar Skeleton */}
        <div className="flex min-h-16 items-center justify-between gap-4 border-b border-slate-200/80 px-6 py-3.5 sm:px-8">
          <div className="flex items-center gap-4">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-8 w-28 rounded-lg" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="hidden h-4 w-40 sm:block" />
            <Skeleton className="h-8 w-20 rounded-lg" />
          </div>
        </div>

        {/* Financial Summary Strip Skeleton */}
        <div className="border-b border-slate-200/80 px-6 py-7 sm:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="space-y-2.5">
              <Skeleton className="h-3.5 w-44" />
              <Skeleton className="h-10 w-52" />
            </div>
            <div className="flex flex-wrap items-end gap-8">
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-6 w-24" />
              </div>
              <div className="space-y-1.5 border-l border-slate-200/80 pl-8">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-6 w-24" />
              </div>
              <div className="space-y-1.5 border-l border-slate-200/80 pl-8">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-6 w-14" />
              </div>
            </div>
          </div>
          <Skeleton className="mt-6 h-0.5 w-full rounded-none" />
        </div>

        {/* Ledger Table Skeleton */}
        <BudgetTrancheLedgerSkeleton />
      </div>

      {/* Right Inspector Pane Skeleton */}
      <aside className="flex w-full shrink-0 flex-col border-t border-slate-200/80 bg-[#F8FAFC] xl:sticky xl:top-0 xl:h-dvh xl:w-[400px] xl:border-t-0 xl:border-l 2xl:w-[420px]">
        <div className="flex h-16 shrink-0 items-center border-b border-slate-200/80 px-6">
          <Skeleton className="h-10 w-full rounded-[10px]" />
        </div>
        <div className="flex-1 px-6 py-6">
          <BudgetTrancheFormSkeleton />
        </div>
      </aside>
    </div>
  );
}

export default AdminSettingsWorkspace;
