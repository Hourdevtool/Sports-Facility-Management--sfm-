import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { BudgetApprovalDetailClient } from "@/app/components/admin/budgets/BudgetApprovalDetailClient";
import { AdminBudgetDetailSkeleton } from "@/app/components/admin/budgets/BudgetApprovalSkeletons";
import { getServerSession } from "@/lib/auth/session";
import { getBudgetApprovalDetailForCommittee } from "@/services/budget-approval";
import { parsePositiveIntId } from "@/services/facilties";

export const metadata: Metadata = {
  title: "ตรวจและอนุมัติคำขอเบิกงบประมาณ | SFM",
  description:
    "ตรวจสอบรายละเอียด เทียบงบประมาณคงเหลือ และลงนามอนุมัติตามระเบียบชมรมข้อ 11",
};

interface AdminBudgetDetailPageProps {
  readonly params: Promise<{
    readonly id: string;
  }>;
}

async function AdminBudgetDetailLoader({
  params,
}: AdminBudgetDetailPageProps) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    redirect("/login");
  }

  const { id } = await params;
  const requestId = parsePositiveIntId(id);
  if (!requestId) {
    notFound();
  }

  const result = await getBudgetApprovalDetailForCommittee(
    session.sub,
    requestId,
  );

  if (!result.ok) {
    if (result.status === 404) {
      notFound();
    }
    redirect("/admin/budgets");
  }

  return (
    <main id="dashboard-main" className="flex-1 bg-white">
      <BudgetApprovalDetailClient
        initialData={result.data}
        initialNowMs={result.data.serverTimeMs}
      />
    </main>
  );
}

export default function AdminBudgetDetailPage({
  params,
}: AdminBudgetDetailPageProps) {
  return (
    <Suspense fallback={<AdminBudgetDetailSkeleton />}>
      <AdminBudgetDetailLoader params={params} />
    </Suspense>
  );
}
