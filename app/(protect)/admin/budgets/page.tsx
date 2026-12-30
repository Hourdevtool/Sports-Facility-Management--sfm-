import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AdminBudgetsSkeleton } from "@/app/components/admin/budgets/BudgetApprovalSkeletons";
import { BudgetApprovalWorkspace } from "@/app/components/admin/budgets/BudgetApprovalWorkspace";
import { getServerSession } from "@/lib/auth/session";
import { listBudgetApprovalsForCommittee } from "@/services/budget-approval";
import type { BudgetApprovalWorkspaceDTO } from "@/types/budget-approval";

export const metadata: Metadata = {
  title: "อนุมัติงบประมาณ | SFM",
  description:
    "ตรวจสอบงบประมาณและพิจารณาอนุมัติคำขอเบิกจ่ายของคณะกรรมการบริหารตามระเบียบข้อ 11",
};

const EMPTY_WORKSPACE: BudgetApprovalWorkspaceDTO = {
  serverTimeMs: 0,
  actor: { userId: "", fullName: "คณะกรรมการบริหาร", position: null },
  budgetHealth: null,
  summary: {
    totalVisible: 0,
    pendingTreasurer: 0,
    tier1SlaUrgent: 0,
    pendingPresident: 0,
    pendingCoApproval: 0,
    assignedToMeCoApproval: 0,
    approved: 0,
    rejected: 0,
    awaitingReceipt: 0,
    overdueReceipt: 0,
    approvedTotalAmount: 0,
    pendingActionAmount: 0,
  },
  eligibleCoApprovers: [],
  items: [],
};

async function AdminBudgetsLoader() {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }

  let initialData: BudgetApprovalWorkspaceDTO = EMPTY_WORKSPACE;
  let initialError: string | null = null;

  try {
    const result = await listBudgetApprovalsForCommittee(session.sub);
    if (result.ok) {
      initialData = result.data;
    } else {
      initialError = result.message;
    }
  } catch (error: unknown) {
    console.error("[admin/budgets/page] load_failed", error);
    initialError = "ไม่สามารถโหลดคิวอนุมัติงบประมาณได้ กรุณาลองใหม่อีกครั้ง";
  }

  return (
    <main id="dashboard-main" className="flex-1 bg-white">
      <BudgetApprovalWorkspace
        initialData={initialData}
        initialError={initialError}
        initialNowMs={initialData.serverTimeMs}
      />
    </main>
  );
}

export default function AdminBudgetsPage() {
  return (
    <Suspense fallback={<AdminBudgetsSkeleton />}>
      <AdminBudgetsLoader />
    </Suspense>
  );
}
