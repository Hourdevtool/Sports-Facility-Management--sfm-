import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedJson, jsonError, jsonOk } from "@/lib/http";
import { assignStaffToFacility } from "@/services/facilties";

// มอบหมาย/เปลี่ยนเจ้าหน้าที่ผู้รับผิดชอบสนาม (body: { facilityId, staffId }) — เฉพาะ admin
export async function PATCH(req: NextRequest): Promise<NextResponse> {
  // มอบหมายหรือเปลี่ยนเจ้าหน้าที่ผู้รับผิดชอบสนามกีฬา (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      rateLimit: {
        key: "admin:facilities:assign-staff",
        limit: 30,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const result = await assignStaffToFacility(guard.body);
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/admin/facilities/assign][PATCH] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
