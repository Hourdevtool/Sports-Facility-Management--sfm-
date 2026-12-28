import type { NextRequest, NextResponse } from "next/server";

import { guardProtectedRequest, jsonError, jsonOk } from "@/lib/http";
import {
  getStaffFacilityBootstrap,
  getStaffFacilityMonthSchedule,
} from "@/services/staff-facility";

// ดึงตารางการจองรายเดือนของสนามที่เจ้าหน้าที่รับผิดชอบ (รองรับการสลับเดือนหรือสลับสนาม)
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const guard = await guardProtectedRequest(req, {
      roles: ["staff", "admin"],
      rateLimit: { key: "staff:facilities:get", limit: 60, windowMs: 60_000 },
    });
    if (!guard.ok) return guard.response;

    const { searchParams } = req.nextUrl;
    const facilityIdParam = searchParams.get("facilityId");
    const monthParam = searchParams.get("month");

    if (facilityIdParam) {
      const result = await getStaffFacilityMonthSchedule(
        guard.session.sub,
        guard.session.role,
        facilityIdParam,
        monthParam
      );
      if (!result.ok) return jsonError(result.message, result.status);
      return jsonOk(result.data, 200);
    }

    const bootstrap = await getStaffFacilityBootstrap(
      guard.session.sub,
      guard.session.role,
      undefined,
      monthParam
    );
    if (!bootstrap.ok) return jsonError(bootstrap.message, bootstrap.status);
    return jsonOk(bootstrap.data.monthSchedule, 200);
  } catch (error: unknown) {
    console.error("[api/staff/facilities][GET] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
