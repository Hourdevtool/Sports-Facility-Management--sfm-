import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedRequest, jsonError, jsonOk } from "@/lib/http";
import { listStaffRepairs } from "@/services/report";

export async function GET(req: NextRequest): Promise<NextResponse> {
  // ดึงรายการแจ้งซ่อมสำหรับเจ้าหน้าที่สนาม (และผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedRequest(req, {
      roles: ["staff", "admin"],
      rateLimit: {
        key: "staff:maintenance:list",
        limit: 60,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const result = await listStaffRepairs(
      guard.session.sub,
      guard.session.role === "admin",
    );
    if (!result.ok) return jsonError(result.message, result.status);

    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/staff/maintenance][GET] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
