import { formatBaht } from "@/lib/budget/format";

export interface BudgetHealthStripProps {
  readonly fiscalYear: string;
  readonly totalAllocated: number;
  readonly usedAmount: number;
  readonly trancheCount: number;
}

export function BudgetHealthStrip({
  fiscalYear,
  totalAllocated,
  usedAmount,
  trancheCount,
}: BudgetHealthStripProps) {
  // แถบสรุปสถานะงบประมาณคงเหลือ งบรวมที่ได้รับ และสัดส่วนการใช้จ่าย
  const remainingAmount = Math.max(0, totalAllocated - usedAmount);
  const utilizationPercent =
    totalAllocated > 0
      ? Math.min(100, Math.round((usedAmount / totalAllocated) * 100))
      : 0;

  return (
    <section
      aria-label={`สรุปสถานะงบประมาณปีงบประมาณ ${fiscalYear}`}
      className="border-b border-slate-200/70 py-8"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1fr)] lg:items-end lg:gap-10">
        {/* Hero Metric: Remaining Budget */}
        <div>
          <p className="font-secondary text-xs font-medium text-slate-500">
            งบประมาณคงเหลือ · ปีงบประมาณ {fiscalYear}
          </p>
          <p className="mt-2 font-primary text-4xl font-bold tracking-tight text-slate-950 tabular-nums">
            {formatBaht(remainingAmount)}
          </p>
        </div>

        {/* Secondary Metric 1: Total Allocated */}
        <div className="lg:border-l lg:border-slate-200/70 lg:pl-8">
          <p className="font-secondary text-xs font-medium text-slate-500">
            งบประมาณรวมที่ได้รับ
          </p>
          <p className="mt-1.5 font-primary text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatBaht(totalAllocated)}
          </p>
          <p className="mt-1 font-secondary text-xs text-slate-400 tabular-nums">
            {trancheCount} ก้อนงบที่บันทึกไว้
          </p>
        </div>

        {/* Secondary Metric 2: Used / Approved */}
        <div className="lg:border-l lg:border-slate-200/70 lg:pl-8">
          <p className="font-secondary text-xs font-medium text-slate-500">
            ใช้จ่าย / อนุมัติไปแล้ว
          </p>
          <p className="mt-1.5 font-primary text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatBaht(usedAmount)}
          </p>
          <p className="mt-1 font-secondary text-xs text-slate-400 tabular-nums">
            คิดเป็น {utilizationPercent}% ของงบรวม
          </p>
        </div>
      </div>

      {/* Razor-thin 4px Utilization Track */}
      <div
        role="progressbar"
        aria-label="สัดส่วนการใช้งบประมาณ"
        aria-valuenow={utilizationPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-7 h-1 w-full overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className="h-full rounded-full bg-brand-blue transition-[width] duration-300 ease-out"
          style={{ width: `${utilizationPercent}%` }}
        />
      </div>
    </section>
  );
}

export default BudgetHealthStrip;
