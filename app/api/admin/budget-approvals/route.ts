import type { NextRequest, NextResponse } from "next/server";

import { guardProtectedRequest, jsonError, jsonOk } from "@/lib/http";
import { listBudgetApprovalsForCommittee } from "@/services/budget-approval";

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const guard = await guardProtectedRequest(req, { roles: ["admin"] });
    if (!guard.ok) return guard.response;

    const result = await listBudgetApprovalsForCommittee(guard.session.sub);
    if (!result.ok) {
      return jsonError(result.message, result.status);
    }

    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/admin/budget-approvals][GET] unexpected_error", error);
    return jsonError(
      "เกิดข้อผิดพลาดในการโหลดรายการอนุมัติงบประมาณ กรุณาลองใหม่อีกครั้ง",
      500,
    );
  }
}
