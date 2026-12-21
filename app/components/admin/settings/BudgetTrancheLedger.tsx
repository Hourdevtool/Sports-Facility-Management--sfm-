"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, Lock, Pencil, Search, Trash2 } from "lucide-react";

import { Skeleton } from "@/app/components/ui/skeleton";
import { formatBaht, formatThaiShortDate } from "@/lib/budget/format";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { BudgetTranche } from "@/types/budget";

export interface BudgetTrancheLedgerProps {
  readonly fiscalYear: string | null;
  readonly tranches: readonly BudgetTranche[];
  readonly totalAllocated: number;
  readonly isClosed: boolean;
  readonly editingTrancheId?: string | null;
  readonly onEditTranche?: (tranche: BudgetTranche) => void;
  readonly onDeleteTranche: (trancheId: string) => void;
}

const INITIAL_VISIBLE_ROWS = 10;
const LOAD_MORE_STEP = 10;

export function BudgetTrancheLedger({
  fiscalYear,
  tranches,
  totalAllocated,
  isClosed,
  editingTrancheId = null,
  onEditTranche,
  onDeleteTranche,
}: BudgetTrancheLedgerProps) {
  // ตารางแสดงรายการที่มาของงบประมาณแต่ละงวด พร้อมค้นหาและแบ่งแสดงผล
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [visibleCount, setVisibleCount] =
    React.useState<number>(INITIAL_VISIBLE_ROWS);

  React.useEffect(() => {
    // รีเซ็ตจำนวนแถวที่แสดงกลับเป็นค่าเริ่มต้นเมื่อเปลี่ยนปีหรือคำค้นหา
    setVisibleCount(INITIAL_VISIBLE_ROWS);
  }, [fiscalYear, searchQuery]);

  const trancheOrderMap = React.useMemo(() => {
    // จัดทำแผนที่ลำดับงวดของก้อนงบประมาณแต่ละรายการ
    const map = new Map<string, number>();
    tranches.forEach((item, index) => {
      map.set(item.id, index + 1);
    });
    return map;
  }, [tranches]);

  const filteredTranches = React.useMemo(() => {
    // กรองรายการก้อนงบประมาณตามแหล่งที่มา รายละเอียด หรือผู้บันทึก
    const query = searchQuery.trim().toLowerCase();
    if (!query) return tranches;
    return tranches.filter(
      (item) =>
        item.source.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.recordedBy.toLowerCase().includes(query)
    );
  }, [tranches, searchQuery]);

  const visibleTranches = React.useMemo(
    () => filteredTranches.slice(0, visibleCount),
    [filteredTranches, visibleCount]
  );

  const remainingCount = Math.max(
    0,
    filteredTranches.length - visibleTranches.length
  );
  const nextBatchCount = Math.min(LOAD_MORE_STEP, remainingCount);
  const isExpanded =
    filteredTranches.length > INITIAL_VISIBLE_ROWS && remainingCount === 0;

  const handleRequestDelete = async (
    tranche: BudgetTranche,
    orderNumber: number
  ) => {
    // ถามยืนยันก่อนลบรายการก้อนงบประมาณที่เลือก
    const confirmed = await notify.confirm({
      title: `ยืนยันการลบก้อนงบที่ ${orderNumber}?`,
      description: `${tranche.source} จำนวน ${formatBaht(tranche.amount)} (${formatThaiShortDate(tranche.receivedDate)}) จะถูกลบออกจากปีงบประมาณ ${fiscalYear ?? ""}`,
      confirmText: "ลบรายการ",
      cancelText: "ยกเลิก",
      tone: "destructive",
    });

    if (!confirmed) return;
    onDeleteTranche(tranche.id);
  };

  return (
    <section aria-labelledby="budget-ledger-heading" className="flex flex-1 flex-col">
      {/* Section Header */}
      <div className="flex flex-col gap-3 px-6 pt-6 pb-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <h2
            id="budget-ledger-heading"
            className="font-primary text-sm font-bold tracking-tight text-slate-950"
          >
            รายการที่มาของงบประมาณ
          </h2>
          <p className="mt-0.5 font-secondary text-xs text-slate-500 tabular-nums">
            {fiscalYear
              ? `ทั้งหมด ${tranches.length} รายการ · ปีงบประมาณ ${fiscalYear}`
              : "ประวัติการรับงบประมาณและแหล่งที่มาของแต่ละงวด"}
          </p>
        </div>

        {tranches.length >= 3 ? (
          <div className="relative w-full sm:w-56">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="ค้นหาแหล่งที่มา หรือผู้บันทึก"
              aria-label="ค้นหารายการก้อนงบประมาณ"
              className="h-9 w-full rounded-[10px] border border-slate-200 bg-slate-50/70 pr-3 pl-8.5 font-secondary text-xs text-slate-900 transition-colors outline-none placeholder:text-slate-400 focus:border-brand-blue focus:bg-white focus:ring-2 focus:ring-brand-blue/15"
            />
          </div>
        ) : null}
      </div>

      {/* Closed Read-only Notice */}
      {isClosed && fiscalYear ? (
        <div className="mx-6 mb-4 flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-2.5 font-secondary text-xs text-slate-600 sm:mx-8">
          <Lock
            className="size-3.5 shrink-0 text-slate-400"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>
            ปีงบประมาณ {fiscalYear} ปิดงบแล้ว แสดงข้อมูลย้อนหลังแบบอ่านอย่างเดียว
          </span>
        </div>
      ) : null}

      {/* Full-Bleed Hairline Table */}
      <div className="flex-1 overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-y border-slate-200/80">
              <th
                scope="col"
                className="py-2.5 pr-3 pl-6 font-secondary text-xs font-medium text-slate-400 sm:pl-8"
              >
                งวด
              </th>
              <th
                scope="col"
                className="py-2.5 pr-4 font-secondary text-xs font-medium text-slate-400"
              >
                แหล่งที่มาและรายละเอียด
              </th>
              <th
                scope="col"
                className="hidden py-2.5 pr-4 font-secondary text-xs font-medium text-slate-400 sm:table-cell"
              >
                วันที่ได้รับ
              </th>
              <th
                scope="col"
                className="hidden py-2.5 pr-4 font-secondary text-xs font-medium text-slate-400 md:table-cell"
              >
                ผู้บันทึก
              </th>
              <th
                scope="col"
                className="py-2.5 pr-6 text-right font-secondary text-xs font-medium text-slate-400 sm:pr-8"
              >
                จำนวนเงิน
              </th>
              {!isClosed ? (
                <th scope="col" className="w-24 py-2.5 pr-4 sm:pr-6">
                  <span className="sr-only">จัดการ</span>
                </th>
              ) : null}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {tranches.length === 0 ? (
              <tr>
                <td
                  colSpan={isClosed ? 5 : 6}
                  className="px-6 py-20 text-center sm:px-8"
                >
                  <p className="font-primary text-sm font-semibold text-slate-800">
                    {fiscalYear
                      ? `ยังไม่มีรายการงบประมาณในปี ${fiscalYear}`
                      : "ยังไม่มีรายการงบประมาณ"}
                  </p>
                  <p className="mx-auto mt-1 max-w-sm font-secondary text-xs leading-relaxed text-slate-500">
                    {!fiscalYear
                      ? "กำหนดปีงบประมาณทางแผงด้านขวา จากนั้นบันทึกรายละเอียดก้อนงบแต่ละงวดได้เลย"
                      : isClosed
                        ? "ไม่มีรายการก้อนงบที่บันทึกไว้ในปีงบประมาณนี้"
                        : "กรอกจำนวนเงิน แหล่งที่มา และวันที่ได้รับทางแผงด้านขวาเพื่อเพิ่มก้อนงบแรก"}
                  </p>
                </td>
              </tr>
            ) : filteredTranches.length === 0 ? (
              <tr>
                <td
                  colSpan={isClosed ? 5 : 6}
                  className="px-6 py-14 text-center font-secondary text-sm text-slate-500 sm:px-8"
                >
                  ไม่พบรายการที่ตรงกับ &ldquo;{searchQuery}&rdquo;
                </td>
              </tr>
            ) : (
              visibleTranches.map((tranche) => {
                const orderNumber = trancheOrderMap.get(tranche.id) ?? 0;

                const isEditingRow = editingTrancheId === tranche.id;

                return (
                  <tr
                    key={tranche.id}
                    className={cn(
                      "group transition-colors duration-150",
                      isEditingRow ? "bg-brand-blue/5" : "hover:bg-slate-50/80"
                    )}
                  >
                    <td className="py-4 pr-3 pl-6 align-top font-primary text-sm font-semibold text-slate-400 tabular-nums sm:pl-8">
                      #{orderNumber}
                    </td>

                    <td className="py-4 pr-4 align-top">
                      <p className="font-primary text-sm font-semibold text-slate-900">
                        {tranche.source}
                      </p>
                      {tranche.description ? (
                        <p className="mt-0.5 font-secondary text-sm leading-relaxed text-slate-500">
                          {tranche.description}
                        </p>
                      ) : null}
                      <p className="mt-1 font-secondary text-xs text-slate-400 tabular-nums sm:hidden">
                        {formatThaiShortDate(tranche.receivedDate)} ·{" "}
                        {tranche.recordedBy}
                      </p>
                    </td>

                    <td className="hidden py-4 pr-4 align-top font-secondary text-sm text-slate-600 tabular-nums sm:table-cell">
                      {formatThaiShortDate(tranche.receivedDate)}
                    </td>

                    <td className="hidden py-4 pr-4 align-top font-secondary text-sm text-slate-500 md:table-cell">
                      {tranche.recordedBy}
                    </td>

                    <td className="py-4 pr-6 text-right align-top font-primary text-sm font-bold text-slate-950 tabular-nums sm:pr-8">
                      {formatBaht(tranche.amount)}
                    </td>

                    {!isClosed ? (
                      <td className="py-3.5 pr-4 text-right align-top sm:pr-6">
                        <div className="inline-flex items-center justify-end gap-1">
                          {onEditTranche ? (
                            <button
                              type="button"
                              onClick={() => onEditTranche(tranche)}
                              aria-label={`แก้ไขก้อนงบที่ ${orderNumber}`}
                              className={cn(
                                "inline-flex size-8 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/35",
                                isEditingRow
                                  ? "bg-brand-blue/10 text-brand-blue"
                                  : "text-slate-300 group-hover:text-slate-500 hover:bg-brand-blue/10 hover:text-brand-blue focus-visible:text-brand-blue"
                              )}
                            >
                              <Pencil
                                className="size-4"
                                strokeWidth={1.65}
                                aria-hidden="true"
                              />
                            </button>
                          ) : null}

                          <button
                            type="button"
                            onClick={() =>
                              void handleRequestDelete(tranche, orderNumber)
                            }
                            aria-label={`ลบก้อนงบที่ ${orderNumber}`}
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-300 transition-colors duration-150 group-hover:text-slate-500 hover:bg-red-50 hover:text-destructive focus-visible:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive/30"
                          >
                            <Trash2
                              className="size-4"
                              strokeWidth={1.65}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Progressive Disclosure: Load More / Collapse */}
      {filteredTranches.length > INITIAL_VISIBLE_ROWS ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-3 sm:px-8">
          <p className="font-secondary text-xs text-slate-500 tabular-nums">
            แสดง {visibleTranches.length} จาก {filteredTranches.length} รายการ
          </p>

          {remainingCount > 0 ? (
            <button
              type="button"
              onClick={() =>
                setVisibleCount((prev) => prev + LOAD_MORE_STEP)
              }
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border border-slate-200 bg-white px-3 font-primary text-xs font-semibold text-slate-700 tabular-nums transition-colors duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
            >
              <ChevronDown
                className="size-3.5 text-slate-500"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                {remainingCount <= LOAD_MORE_STEP
                  ? `แสดงอีก ${remainingCount} รายการที่เหลือ`
                  : `แสดงเพิ่มอีก ${nextBatchCount} รายการ (เหลือ ${remainingCount})`}
              </span>
            </button>
          ) : isExpanded ? (
            <button
              type="button"
              onClick={() => setVisibleCount(INITIAL_VISIBLE_ROWS)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border border-slate-200 bg-white px-3 font-primary text-xs font-semibold text-slate-600 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue/40"
            >
              <ChevronUp
                className="size-3.5 text-slate-400"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>ย่อรายการ</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Subtle Hairline Total Footer */}
      {tranches.length > 0 ? (
        <div className="flex items-center justify-between gap-4 border-t border-slate-200/80 px-6 py-4 sm:px-8">
          <span className="font-primary text-sm font-bold text-slate-900">
            รวมงบประมาณทั้งหมด · ปี {fiscalYear}
          </span>
          <span className="font-primary text-base font-bold tracking-tight text-brand-blue tabular-nums">
            {formatBaht(totalAllocated)}
          </span>
        </div>
      ) : null}
    </section>
  );
}

// Skeleton ของตารางรายการก้อนงบประมาณ (ใช้ซ้ำร่วมกับ Workspace Skeleton ได้เลย)
export function BudgetTrancheLedgerSkeleton({ rows = 4 }: { rows?: number }) {
  // แสดงโครงร่างระหว่างรอโหลดตารางรายการก้อนงบประมาณ
  return (
    <section className="flex flex-1 flex-col" aria-hidden="true">
      <div className="flex items-center justify-between gap-3 px-6 pt-6 pb-4 sm:px-8">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3.5 w-52" />
        </div>
        <Skeleton className="hidden h-9 w-52 rounded-[10px] sm:block" />
      </div>

      <div className="divide-y divide-slate-100 border-t border-slate-200/80">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="flex items-center justify-between gap-4 px-6 py-4 sm:px-8"
          >
            <div className="flex items-center gap-4">
              <Skeleton className="h-4 w-6" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-3.5 w-28" />
              </div>
            </div>
            <Skeleton className="hidden h-4 w-24 sm:block" />
            <Skeleton className="hidden h-4 w-28 md:block" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    </section>
  );
}

export default BudgetTrancheLedger;
