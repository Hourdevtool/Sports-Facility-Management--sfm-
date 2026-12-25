import type { NextRequest, NextResponse } from "next/server";
import {
  guardProtectedJson,
  guardProtectedRequest,
  jsonError,
  jsonOk,
} from "@/lib/http";
import { deleteFacility, updateFacility } from "@/services/facilties";

type FacilityRouteContext = {
  readonly params: Promise<{ readonly id: string }>;
};

// แก้ไขข้อมูลสนามกีฬา หรือสลับสถานะเปิด/ปิดปรับปรุง — เฉพาะ admin
export async function PATCH(
  req: NextRequest,
  context: FacilityRouteContext
): Promise<NextResponse> {
  // แก้ไขข้อมูลสนามกีฬาหรือเปลี่ยนสถานะเปิด-ปิดปรับปรุงตามรหัส (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      rateLimit: { key: "admin:facilities:update", limit: 30, windowMs: 60_000 },
      maxBytes: 16_384,
    });
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const result = await updateFacility(id, guard.body);
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/admin/facilities/[id]][PATCH] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}

// ลบสนามกีฬา — เฉพาะ admin
export async function DELETE(
  req: NextRequest,
  context: FacilityRouteContext
): Promise<NextResponse> {
  // ลบสนามกีฬาตามรหัสที่ระบุ (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedRequest(req, {
      roles: ["admin"],
      checkOrigin: true,
      rateLimit: { key: "admin:facilities:delete", limit: 20, windowMs: 60_000 },
    });
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const result = await deleteFacility(id);
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error(
      "[api/admin/facilities/[id]][DELETE] unexpected_error",
      error
    );
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
