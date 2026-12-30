import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { NewBudgetRequestClient } from "@/app/components/budget-requests/NewBudgetRequestClient";
import { Skeleton } from "@/app/components/ui/skeleton";
import { BUDGET_REQUEST_ALLOWED_ROLES } from "@/lib/auth/access";
import { getServerSession } from "@/lib/auth/session";
import { getActiveBudgetSummaryForPage } from "@/services/budget-request";
import { parsePositiveIntId } from "@/services/facilties";
import { getStaffRepairById } from "@/services/report";

export const metadata: Metadata = {
  title: "ยื่นคำขอเบิกงบประมาณ | SFM",
  description:
    "สร้างคำขอเบิกงบประมาณและระบุรายการสิ่งของที่จะเบิกจ่ายสำหรับเจ้าหน้าที่ดูแลสนามและโค้ช",
};

import type { RepairSeverity } from "@/types/report";

const VALID_SEVERITIES: ReadonlySet<RepairSeverity> = new Set([
  "LOW",
  "MEDIUM",
  "HIGH",
  "URGENT",
]);

interface NewBudgetRequestPageProps {
  readonly searchParams: Promise<{
    readonly repairId?: string | readonly string[];
    readonly severity?: string | readonly string[];
  }>;
}

function NewBudgetRequestSkeleton() {
  return (
    <main
      id="dashboard-main"
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดหน้าสร้างคำขอเบิกงบประมาณ"
      className="min-h-dvh flex-1 bg-white"
    >
      <div className="border-b border-slate-200/80 bg-slate-50/70 px-5 py-5 sm:px-8">
        <div className="mx-auto max-w-[960px] space-y-2">
          <Skeleton className="h-4 w-40 rounded-[6px]" />
          <Skeleton className="h-7 w-64 rounded-[6px]" />
        </div>
      </div>
      <div className="mx-auto max-w-[960px] p-5 sm:p-8">
        <Skeleton className="h-[460px] w-full rounded-[12px]" />
      </div>
    </main>
  );
}

async function NewBudgetRequestLoader({
  searchParams,
}: NewBudgetRequestPageProps) {
  const session = await getServerSession();
  const allowedRoles = BUDGET_REQUEST_ALLOWED_ROLES ?? [
    "admin",
    "staff",
    "coach",
  ];
  if (!session || !allowedRoles.includes(session.role)) {
    redirect("/login");
  }

  const resolvedSearch = await searchParams;
  const rawRepairId = Array.isArray(resolvedSearch.repairId)
    ? resolvedSearch.repairId[0]
    : resolvedSearch.repairId;
  const rawSeverity = Array.isArray(resolvedSearch.severity)
    ? resolvedSearch.severity[0]
    : resolvedSearch.severity;
  const parsedRepairId = rawRepairId ? parsePositiveIntId(rawRepairId) : null;
  const parsedSeverity: RepairSeverity | null =
    rawSeverity && VALID_SEVERITIES.has(rawSeverity as RepairSeverity)
      ? (rawSeverity as RepairSeverity)
      : null;

  const [activeBudget, repairResult] = await Promise.all([
    getActiveBudgetSummaryForPage(),
    parsedRepairId
      ? getStaffRepairById(
          session.sub,
          parsedRepairId,
          session.role === "admin",
        )
      : Promise.resolve(null),
  ]);

  const linkedRepair =
    repairResult && repairResult.ok
      ? {
          repairId: repairResult.data.repairId,
          title: repairResult.data.title,
          facilityName: repairResult.data.facilityName,
          severityLevel: parsedSeverity ?? repairResult.data.severityLevel,
        }
      : null;

  return (
    <main id="dashboard-main" className="flex-1 bg-white">
      <NewBudgetRequestClient
        activeBudget={activeBudget}
        linkedRepair={linkedRepair}
      />
    </main>
  );
}

export default function NewBudgetRequestPage({
  searchParams,
}: NewBudgetRequestPageProps) {
  return (
    <Suspense fallback={<NewBudgetRequestSkeleton />}>
      <NewBudgetRequestLoader searchParams={searchParams} />
    </Suspense>
  );
}
