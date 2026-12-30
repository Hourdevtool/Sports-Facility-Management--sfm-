"use client";

import { useRouter } from "next/navigation";

import { BudgetRequestFormPanel } from "@/app/components/budget-requests/BudgetRequestFormPanel";
import type {
  ActiveBudgetSummaryDTO,
  BudgetRequestDTO,
} from "@/types/budget-request";
import type { RepairSeverity } from "@/types/report";

interface NewBudgetRequestClientProps {
  readonly activeBudget: ActiveBudgetSummaryDTO | null;
  readonly linkedRepair: {
    readonly repairId: number;
    readonly title: string;
    readonly facilityName: string;
    readonly severityLevel: RepairSeverity;
  } | null;
}

export function NewBudgetRequestClient({
  activeBudget,
  linkedRepair,
}: NewBudgetRequestClientProps) {
  const router = useRouter();

  const backHref = linkedRepair
    ? `/staff/maintenance/${linkedRepair.repairId}`
    : "/budget-requests";
  const backLabel = linkedRepair
    ? `กลับไปงานแจ้งซ่อม #${linkedRepair.repairId}`
    : "รายการคำขอเบิกงบประมาณ";

  const initialTitle = linkedRepair
    ? `[แจ้งซ่อม #${linkedRepair.repairId}] ${linkedRepair.title}`
    : "";

  const handleSaved = (saved: BudgetRequestDTO) => {
    router.refresh();
    if (linkedRepair) {
      router.replace(`/staff/maintenance/${linkedRepair.repairId}`);
    } else {
      router.replace(`/budget-requests/${saved.requestId}`);
    }
  };

  return (
    <BudgetRequestFormPanel
      mode="create"
      editingRequest={null}
      activeBudget={activeBudget}
      initialTitle={initialTitle}
      linkedRepair={linkedRepair}
      backHref={backHref}
      backLabel={backLabel}
      onSaved={handleSaved}
      onCancel={() => router.push(backHref)}
    />
  );
}
