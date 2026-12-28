import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedRequest, jsonError, jsonOk } from "@/lib/http";
import { getStaffCheckinDashboard } from "@/services/checkin";

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const guard = await guardProtectedRequest(req, {
      roles: ["staff"],
      rateLimit: { key: "staff:checkin:list", limit: 60, windowMs: 60_000 },
    });

    if (!guard.ok) return guard.response;

    const result = await getStaffCheckinDashboard(guard.session.sub);

    if (!result.ok) return jsonError(result.message, result.status);

    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
