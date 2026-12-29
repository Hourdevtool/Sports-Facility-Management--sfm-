import type { NextRequest, NextResponse } from "next/server";

import { guardProtectedJson, jsonError, jsonOk } from "@/lib/http";
import { toggleStaffFacilityTimeSlot } from "@/services/staff-facility";

type StaffFacilityTimeRouteContext = {
  readonly params: Promise<{
    readonly id: string;
    readonly timeId: string;
  }>;
};

// สลับสถานะเปิด/ปิดรับจองรอบเวลาประจำวันเฉพาะสนามที่เจ้าหน้าที่ดูแล
export async function PATCH(
  req: NextRequest,
  context: StaffFacilityTimeRouteContext
): Promise<NextResponse> {
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["staff", "admin"],
      rateLimit: {
        key: "staff:facilities:toggle-slot",
        limit: 60,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const { id, timeId } = await context.params;
    const result = await toggleStaffFacilityTimeSlot(
      guard.session.sub,
      guard.session.role,
      id,
      timeId,
      guard.body
    );
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error(
      "[api/staff/facilities/[id]/times/[timeId]][PATCH] unexpected_error",
      error
    );
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
