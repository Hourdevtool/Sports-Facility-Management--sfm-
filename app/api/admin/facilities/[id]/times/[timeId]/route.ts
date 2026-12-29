import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedJson, jsonError, jsonOk } from "@/lib/http";
import { toggleFacilityTimeSlotStatus } from "@/services/facilties";

type FacilityTimeRouteContext = {
  readonly params: Promise<{
    readonly id: string;
    readonly timeId: string;
  }>;
};

// สลับสถานะเปิด/ปิดรับจองของช่วงเวลาเฉพาะรายการ — เฉพาะ admin
export async function PATCH(
  req: NextRequest,
  context: FacilityTimeRouteContext
): Promise<NextResponse> {
  // อัปเดตสถานะเปิดหรือปิดรับจองของช่วงเวลาในสนามที่ระบุ (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      rateLimit: {
        key: "admin:facilities:toggle-slot",
        limit: 60,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const { id, timeId } = await context.params;
    const result = await toggleFacilityTimeSlotStatus(id, timeId, guard.body);
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error(
      "[api/admin/facilities/[id]/times/[timeId]][PATCH] unexpected_error",
      error
    );
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
