import type { NextRequest, NextResponse } from "next/server";

import { guardProtectedRequest, jsonError, jsonOk } from "@/lib/http";
import { countAdminActionableBudgetApprovals } from "@/services/budget-approval";
import { countRequesterActionableBudgetRequests } from "@/services/budget-request";
import { countStaffActionableRepairs } from "@/services/report";

/**
 * ดึงจำนวนแจ้งเตือนล่าสุดบนแถบเมนูด้านข้างตามบทบาทและตำแหน่งของผู้ใช้
 * - admin: นับคำขอเบิกงบที่รอให้กรรมการตำแหน่งนี้ดำเนินการ (ด่านเหรัญญิก / ประธาน / ผู้ร่วมอนุมัติ)
 * - staff: นับงานแจ้งซ่อมที่ต้องดำเนินการ และคำขอเบิกงบที่ถูกตีกลับ/รอใบเสร็จ
 * - coach: นับคำขอเบิกงบที่ถูกตีกลับ/รอใบเสร็จ
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const guard = await guardProtectedRequest(req, {
      roles: ["admin", "staff", "coach"],
    });
    if (!guard.ok) return guard.response;

    const { sub, role } = guard.session;
    const badges: Record<string, number> = {};

    if (role === "admin") {
      const budgetCount = await countAdminActionableBudgetApprovals(sub);
      if (budgetCount > 0) {
        badges["admin-budgets"] = budgetCount;
      }
    } else if (role === "staff") {
      const [maintenanceCount, requesterBudgetCount] = await Promise.all([
        countStaffActionableRepairs(sub),
        countRequesterActionableBudgetRequests(sub),
      ]);
      if (maintenanceCount > 0) {
        badges["staff-maintenance"] = maintenanceCount;
      }
      if (requesterBudgetCount > 0) {
        badges["staff-budget-requests"] = requesterBudgetCount;
      }
    } else if (role === "coach") {
      const requesterBudgetCount =
        await countRequesterActionableBudgetRequests(sub);
      if (requesterBudgetCount > 0) {
        badges["coach-budget-requests"] = requesterBudgetCount;
      }
    }

    return jsonOk({ badges }, 200);
  } catch (error: unknown) {
    console.error("[api/sidebar/badges][GET] unexpected_error", error);
    return jsonError("ไม่สามารถโหลดจำนวนแจ้งเตือนได้", 500);
  }
}
