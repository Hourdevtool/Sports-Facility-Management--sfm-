import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedJson, jsonError, jsonOk } from "@/lib/http";
import { addBudgetTranche } from "@/services/budget";

type BudgetTrancheRouteContext = {
  readonly params: Promise<{ readonly id: string }>;
};

// เพิ่มรายละเอียดก้อนงบประมาณในปีงบประมาณที่เลือก (เฉพาะ admin)
export async function POST(
  req: NextRequest,
  context: BudgetTrancheRouteContext
): Promise<NextResponse> {
  // เพิ่มก้อนงบประมาณใหม่ในปีงบประมาณที่ระบุ (เฉพาะผู้ดูแลระบบ)
  try {
    // ตรวจ Origin (กัน CSRF) + Rate Limit + สิทธิ์ admin + แปลง JSON body
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      rateLimit: {
        key: "admin:budgets:tranches:create",
        limit: 30,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const result = await addBudgetTranche(id, guard.body, guard.session.sub);
    if (!result.ok) {
      return jsonError(result.message, result.status);
    }

    return jsonOk(result.data, 201);
  } catch (error: unknown) {
    console.error("POST /api/admin/budgets/[id]/tranches failed:", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
