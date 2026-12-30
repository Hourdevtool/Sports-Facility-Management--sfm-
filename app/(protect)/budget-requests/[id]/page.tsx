import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { BudgetRequestDetailClient } from "@/app/components/budget-requests/BudgetRequestDetailClient";
import { Skeleton } from "@/app/components/ui/skeleton";
import { BUDGET_REQUEST_ALLOWED_ROLES } from "@/lib/auth/access";
import { getServerSession } from "@/lib/auth/session";
import {
  getActiveBudgetSummaryForPage,
  getBudgetRequestByIdForUser,
} from "@/services/budget-request";
import { parsePositiveIntId } from "@/services/facilties";

export const metadata: Metadata = {
  title: "รายละเอียดคำขอเบิกงบประมาณ | SFM",
  description: "ตรวจสอบรายละเอียดและรายการสิ่งของในคำขอเบิกงบประมาณ",
};

interface BudgetRequestDetailPageProps {
  readonly params: Promise<{
    readonly id: string;
  }>;
  readonly searchParams: Promise<{
    readonly edit?: string | readonly string[];
  }>;
}

function BudgetRequestDetailSkeleton() {
  return (
    <main
      id="dashboard-main"
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดรายละเอียดคำขอเบิกงบประมาณ"
      className="min-h-dvh flex-1 bg-white"
    >
      <div className="border-b border-slate-200/80 bg-slate-50/70 px-5 py-5 sm:px-8">
        <div className="mx-auto max-w-[960px] space-y-2">
          <Skeleton className="h-4 w-40 rounded-[6px]" />
          <Skeleton className="h-7 w-72 rounded-[6px]" />
        </div>
      </div>
      <div className="mx-auto max-w-[960px] space-y-4 p-5 sm:p-8">
        <Skeleton className="h-64 w-full rounded-[10px]" />
        <Skeleton className="h-24 w-full rounded-[10px]" />
      </div>
    </main>
  );
}

async function BudgetRequestDetailLoader({
  params,
  searchParams,
}: BudgetRequestDetailPageProps) {
  const session = await getServerSession();
  const allowedRoles = BUDGET_REQUEST_ALLOWED_ROLES ?? [
    "admin",
    "staff",
    "coach",
  ];
  if (!session || !allowedRoles.includes(session.role)) {
    redirect("/login");
  }

  const [{ id }, resolvedSearch] = await Promise.all([params, searchParams]);
  const requestId = parsePositiveIntId(id);
  if (!requestId) {
    notFound();
  }

  const [result, activeBudget] = await Promise.all([
    getBudgetRequestByIdForUser(
      session.sub,
      requestId,
      session.role === "admin",
    ),
    getActiveBudgetSummaryForPage(),
  ]);

  if (!result.ok) {
    if (result.status === 404) {
      notFound();
    }
    redirect("/budget-requests");
  }

  const editFlag = Array.isArray(resolvedSearch.edit)
    ? resolvedSearch.edit[0]
    : resolvedSearch.edit;

  return (
    <main id="dashboard-main" className="flex-1 bg-white">
      <BudgetRequestDetailClient
        initialRequest={result.data}
        activeBudget={activeBudget}
        startInEditMode={editFlag === "1"}
      />
    </main>
  );
}

export default function BudgetRequestDetailPage({
  params,
  searchParams,
}: BudgetRequestDetailPageProps) {
  return (
    <Suspense fallback={<BudgetRequestDetailSkeleton />}>
      <BudgetRequestDetailLoader params={params} searchParams={searchParams} />
    </Suspense>
  );
}
