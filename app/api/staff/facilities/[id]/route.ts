import type { NextRequest, NextResponse } from "next/server";

import { guardProtectedJson, jsonError, jsonOk } from "@/lib/http";
import { updateStaffFacility } from "@/services/staff-facility";

type StaffFacilityRouteContext = {
  readonly params: Promise<{ readonly id: string }>;
};

// บันทึกการตั้งค่าสนามในขอบเขตสิทธิ์เจ้าหน้าที่ (สถานะสนาม, ช่วงเวลาเปิดให้บริการ, รูปภาพสนาม)
export async function PATCH(
  req: NextRequest,
  context: StaffFacilityRouteContext
): Promise<NextResponse> {
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["staff", "admin"],
      rateLimit: {
        key: "staff:facilities:update",
        limit: 30,
        windowMs: 60_000,
      },
      maxBytes: 16_384,
    });
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const result = await updateStaffFacility(
      guard.session.sub,
      guard.session.role,
      id,
      guard.body
    );
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/staff/facilities/[id]][PATCH] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
