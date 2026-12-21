import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedJson, jsonError, jsonOk } from "@/lib/http";
import { updateFiscalYear } from "@/services/budget";

type BudgetRouteContext = {
  readonly params: Promise<{ readonly id: string }>;
};

// อัปเดตสถานะ (active/closed) และ/หรือ วันเปิด-ปิดปีงบประมาณ (เฉพาะ admin)
export async function PATCH(
  req: NextRequest,
  context: BudgetRouteContext
): Promise<NextResponse> {
  // อัปเดตสถานะหรือวันเปิด-ปิดของปีงบประมาณตามรหัส (เฉพาะผู้ดูแลระบบ)
  try {
    // ตรวจ Origin (กัน CSRF) + Rate Limit + สิทธิ์ admin + แปลง JSON body
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      rateLimit: {
        key: "admin:budgets:update",
        limit: 30,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const result = await updateFiscalYear(id, guard.body);
    if (!result.ok) {
      return jsonError(result.message, result.status);
    }

    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("PATCH /api/admin/budgets/[id] failed:", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
