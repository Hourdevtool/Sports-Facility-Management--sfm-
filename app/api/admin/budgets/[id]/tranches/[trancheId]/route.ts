import type { NextRequest, NextResponse } from "next/server";
import {
  guardProtectedJson,
  guardProtectedRequest,
  jsonError,
  jsonOk,
} from "@/lib/http";
import { deleteBudgetTranche, updateBudgetTranche } from "@/services/budget";

type BudgetTrancheItemRouteContext = {
  readonly params: Promise<{
    readonly id: string;
    readonly trancheId: string;
  }>;
};

// แก้ไขรายละเอียดก้อนงบประมาณและปรับยอดรวม/ยอดคงเหลือ (เฉพาะ admin)
export async function PATCH(
  req: NextRequest,
  context: BudgetTrancheItemRouteContext
): Promise<NextResponse> {
  // แก้ไขรายละเอียดก้อนงบประมาณและปรับยอดรวมกับยอดคงเหลือ (เฉพาะผู้ดูแลระบบ)
  try {
    // ตรวจ Origin (กัน CSRF) + Rate Limit + สิทธิ์ admin + แปลง JSON body
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      rateLimit: {
        key: "admin:budgets:tranches:update",
        limit: 30,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const { id, trancheId } = await context.params;
    const result = await updateBudgetTranche(id, trancheId, guard.body);
    if (!result.ok) {
      return jsonError(result.message, result.status);
    }

    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}

// ลบรายละเอียดก้อนงบประมาณและหักยอดรวม/ยอดคงเหลือออก (เฉพาะ admin)
export async function DELETE(
  req: NextRequest,
  context: BudgetTrancheItemRouteContext
): Promise<NextResponse> {
  // ลบก้อนงบประมาณและหักยอดออกจากปีงบประมาณ (เฉพาะผู้ดูแลระบบ)
  try {
    // ตรวจ Origin (กัน CSRF) + Rate Limit + สิทธิ์ admin
    const guard = await guardProtectedRequest(req, {
      roles: ["admin"],
      checkOrigin: true,
      rateLimit: {
        key: "admin:budgets:tranches:delete",
        limit: 30,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const { id, trancheId } = await context.params;
    const result = await deleteBudgetTranche(id, trancheId);
    if (!result.ok) {
      return jsonError(result.message, result.status);
    }

    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
