import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedJson, jsonError, jsonOk } from "@/lib/http";
import { updateManagedAccount } from "@/services/account";

type AccountRouteContext = {
  readonly params: Promise<{ readonly id: string }>;
};

// แก้ไขข้อมูลบัญชี / เปลี่ยนรหัสผ่าน / สลับสถานะ active-suspended — เฉพาะ admin
export async function PATCH(
  req: NextRequest,
  context: AccountRouteContext
): Promise<NextResponse> {
  // อัปเดตข้อมูลบัญชี รหัสผ่าน หรือสถานะการใช้งานของบัญชีตามรหัส (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      rateLimit: { key: "admin:accounts:update", limit: 30, windowMs: 60_000 },
    });
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const result = await updateManagedAccount(
      id,
      guard.body,
      guard.session.sub
    );
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/admin/accounts/[id]][PATCH] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
