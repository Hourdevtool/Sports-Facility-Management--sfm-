"use client";

import * as React from "react";
import { CalendarRange, Lock, LockOpen, Plus } from "lucide-react";

import { BudgetTrancheForm } from "@/app/components/admin/settings/BudgetTrancheForm";
import { BudgetTrancheLedger } from "@/app/components/admin/settings/BudgetTrancheLedger";
import { FiscalYearSheetForm } from "@/app/components/admin/settings/FiscalYearSheetForm";
import {
  formatBaht,
  formatThaiShortDate,
  getFiscalYearOptions,
} from "@/lib/budget/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type {
  AddBudgetTrancheInput,
  CreateFiscalYearInput,
  FiscalYearRecord,
  UpdateFiscalYearDatesInput,
} from "@/types/budget";

type InspectorTab = "fiscal" | "tranche";

export interface AdminSettingsWorkspaceProps {
  readonly fiscalYears?: readonly FiscalYearRecord[];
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
  readonly onDeleteBudgetTranche?: (
    fiscalYearId: string,
    trancheId: string
  ) => void | Promise<void>;
}

export function AdminSettingsWorkspace({
  fiscalYears = [],
  onCreateFiscalYear,
  onUpdateFiscalYearDates,
  onToggleFiscalYearStatus,
  onAddBudgetTranche,
  onDeleteBudgetTranche,
}: AdminSettingsWorkspaceProps = {}) {
  const [selectedYearId, setSelectedYearId] = React.useState<string | null>(
    fiscalYears[0]?.id ?? null
  );
  const [inspectorTab, setInspectorTab] = React.useState<InspectorTab>(
    fiscalYears.length > 0 ? "tranche" : "fiscal"
  );
  const [creatingNewYear, setCreatingNewYear] = React.useState<boolean>(false);
  const [isSubmittingTranche, setIsSubmittingTranche] =
    React.useState<boolean>(false);

  const selectedYear = React.useMemo(
    () =>
      fiscalYears.find((item) => item.id === selectedYearId) ??
      fiscalYears[0] ??
      null,
    [fiscalYears, selectedYearId]
  );

  const existingYears = React.useMemo(
    () => fiscalYears.map((item) => item.fiscalYear),
    [fiscalYears]
  );

  const hasAvailableYears = React.useMemo(() => {
    const existingSet = new Set(existingYears);
    return getFiscalYearOptions().some((year) => !existingSet.has(year));
  }, [existingYears]);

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

  const handleCreateYear = async (data: CreateFiscalYearInput) => {
    if (!onCreateFiscalYear) {
      notify.info("ยังไม่ได้เชื่อมต่อ API บันทึกปีงบประมาณ");
      return;
    }

    await onCreateFiscalYear(data);
    setCreatingNewYear(false);
    setInspectorTab("tranche");
  };

  const handleUpdateYearDates = async (data: CreateFiscalYearInput) => {
    if (!selectedYear) return;
    if (!onUpdateFiscalYearDates) {
      notify.info("ยังไม่ได้เชื่อมต่อ API แก้ไขช่วงวันที่ปีงบประมาณ");
      return;
    }

    await onUpdateFiscalYearDates({
      fiscalYearId: selectedYear.id,
      startDate: data.startDate,
      endDate: data.endDate,
    });
  };

  const handleRequestToggleStatus = async () => {
    if (!selectedYear) return;

    const isClosing = selectedYear.status === "active";
    const confirmed = await notify.confirm({
      title: isClosing
        ? `ยืนยันการปิดปีงบประมาณ ${selectedYear.fiscalYear}?`
        : `เปิดใช้งานปีงบประมาณ ${selectedYear.fiscalYear} อีกครั้ง?`,
      description: isClosing
        ? "เมื่อปิดปีงบประมาณแล้ว จะไม่สามารถเพิ่มหรือลบรายการก้อนงบได้ และจะแสดงเป็นข้อมูลย้อนหลังแบบอ่านอย่างเดียว"
        : "เมื่อเปิดใช้งานอีกครั้ง จะสามารถเพิ่มหรือแก้ไขรายการก้อนงบประมาณในปีนี้ได้",
      confirmText: isClosing ? "ปิดปีงบประมาณ" : "เปิดใช้งานอีกครั้ง",
      cancelText: "ยกเลิก",
      tone: isClosing ? "warning" : "primary",
    });

    if (!confirmed) return;

    if (!onToggleFiscalYearStatus) {
      notify.info("ยังไม่ได้เชื่อมต่อ API เปลี่ยนสถานะปีงบประมาณ");
      return;
    }

    await onToggleFiscalYearStatus(
      selectedYear.id,
      isClosing ? "closed" : "active"
    );
  };

  const handleAddTranche = async (data: {
    readonly amount: number;
    readonly receivedDate: string;
    readonly source: string;
    readonly description: string;
  }) => {
    if (!selectedYear || selectedYear.status === "closed") return;
    if (!onAddBudgetTranche) {
      notify.info("ยังไม่ได้เชื่อมต่อ API บันทึกก้อนงบประมาณ");
      return;
    }

    setIsSubmittingTranche(true);
    try {
      await onAddBudgetTranche({
        fiscalYearId: selectedYear.id,
        amount: data.amount,
        receivedDate: data.receivedDate,
        source: data.source,
        description: data.description,
      });
    } finally {
      setIsSubmittingTranche(false);
    }
  };

  const handleDeleteTranche = async (trancheId: string) => {
    if (!selectedYear || selectedYear.status === "closed") return;
    if (!onDeleteBudgetTranche) {
      notify.info("ยังไม่ได้เชื่อมต่อ API ลบรายการก้อนงบประมาณ");
      return;
    }

    await onDeleteBudgetTranche(selectedYear.id, trancheId);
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
              <div
                role="tablist"
                aria-label="เลือกปีงบประมาณ"
                className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5"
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
                      }}
                      className={cn(
                        "flex h-7 cursor-pointer items-center gap-1 rounded-[6px] px-2.5 font-primary text-xs font-semibold tabular-nums transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40",
                        isSelected
                          ? "bg-white text-slate-950 shadow-[0_1px_2px_rgba(15,23,42,0.08)]"
                          : "text-slate-500 hover:text-slate-900"
                      )}
                    >
                      <span>ปี {item.fiscalYear}</span>
                      {item.status === "closed" ? (
                        <Lock
                          className="size-3 text-slate-400"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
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
          onDeleteTranche={(trancheId) => void handleDeleteTranche(trancheId)}
        />
      </div>

      {/* Right Full-Height Inspector Pane (#F8FAFC, Edge-to-Edge, Zero Cards) */}
      <aside
        aria-label="แผงจัดการปีงบประมาณและก้อนงบ"
        className="flex w-full shrink-0 flex-col border-t border-slate-200/80 bg-[#F8FAFC] xl:sticky xl:top-0 xl:h-dvh xl:w-[400px] xl:border-t-0 xl:border-l 2xl:w-[420px]"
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
              เพิ่มก้อนงบ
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
              fiscalYear={selectedYear?.fiscalYear ?? null}
              disabled={!selectedYear || Boolean(isClosed)}
              isSubmitting={isSubmittingTranche}
              disabledReason={
                !selectedYear
                  ? 'กรุณากำหนดปีงบประมาณในแท็บ "ปีงบประมาณ" ก่อนเริ่มบันทึกก้อนงบ'
                  : isClosed
                    ? `ปีงบประมาณ ${selectedYear.fiscalYear} ปิดงบแล้ว หากต้องการเพิ่มให้กด "เปิดใช้งานอีกครั้ง" ด้านบน`
                    : undefined
              }
              onAddTranche={handleAddTranche}
            />
          )}
        </div>
      </aside>
    </div>
  );
}

export default AdminSettingsWorkspace;
