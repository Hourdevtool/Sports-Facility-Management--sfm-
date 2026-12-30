import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { BudgetRequestsWorkspace } from "@/app/components/budget-requests/BudgetRequestsWorkspace";
import { Skeleton } from "@/app/components/ui/skeleton";
import { BUDGET_REQUEST_ALLOWED_ROLES } from "@/lib/auth/access";
import { getServerSession } from "@/lib/auth/session";
import { listBudgetRequestsForUser } from "@/services/budget-request";
import type { BudgetRequestListDTO } from "@/types/budget-request";

export const metadata: Metadata = {
  title: "คำขอเบิกงบประมาณ | SFM",
  description:
    "ยื่นคำขอใช้งบประมาณ ระบุรายการเบิกจ่าย และติดตามสถานะการอนุมัติสำหรับเจ้าหน้าที่ดูแลสนามและโค้ช",
};

const EMPTY_BUDGET_LIST: BudgetRequestListDTO = {
  activeBudget: null,
  summary: {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    totalEstimatedAmount: 0,
    approvedAmount: 0,
  },
  items: [],
};

function BudgetRequestsSkeleton() {
  return (
    <main
      id="dashboard-main"
      role="status"
      aria-busy="true"
      aria-label="กำลังโหลดหน้าคำขอเบิกงบประมาณ"
      className="flex min-h-dvh flex-1 flex-col bg-white xl:flex-row"
    >
      <div className="mx-auto w-full max-w-[1440px] flex-1 divide-y divide-slate-200/80">
        <div className="flex items-center justify-between px-4 py-4 sm:px-8 lg:px-10">
          <div className="space-y-1.5">
            <Skeleton className="h-6 w-48 rounded-[6px]" />
            <Skeleton className="h-4 w-64 rounded-[6px]" />
          </div>
          <Skeleton className="h-10 w-32 rounded-[6px]" />
        </div>
        <div className="grid grid-cols-3 gap-px bg-slate-200/80 px-4 pb-4 sm:px-8 lg:px-10">
          <Skeleton className="h-24 rounded-none bg-slate-50" />
          <Skeleton className="h-24 rounded-none bg-slate-50" />
          <Skeleton className="h-24 rounded-none bg-slate-50" />
        </div>
        <div className="space-y-3 px-4 py-5 sm:px-8 lg:px-10">
          <Skeleton className="h-10 w-full rounded-[6px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
          <Skeleton className="h-14 w-full rounded-[6px]" />
        </div>
      </div>
    </main>
  );
}

async function BudgetRequestsLoader() {
  const session = await getServerSession();
  const allowedRoles = BUDGET_REQUEST_ALLOWED_ROLES ?? [
    "admin",
    "staff",
    "coach",
  ];
  if (!session || !allowedRoles.includes(session.role)) {
    redirect("/login");
  }

  let initialData: BudgetRequestListDTO = EMPTY_BUDGET_LIST;
  let initialError: string | null = null;

  try {
    const result = await listBudgetRequestsForUser(
      session.sub,
      session.role === "admin",
    );
    if (result.ok) {
      initialData = result.data;
    } else {
      initialError = result.message;
    }
  } catch (error: unknown) {
    console.error("[budget-requests/page] load_failed", error);
    initialError = "ไม่สามารถโหลดรายการคำขอเบิกงบประมาณได้ กรุณาลองใหม่อีกครั้ง";
  }

  return (
    <main id="dashboard-main" className="flex-1 bg-white">
      <BudgetRequestsWorkspace
        initialData={initialData}
        initialError={initialError}
        userRole={session.role}
      />
    </main>
  );
}

export default function BudgetRequestsPage() {
  return (
    <Suspense fallback={<BudgetRequestsSkeleton />}>
      <BudgetRequestsLoader />
    </Suspense>
  );
}
