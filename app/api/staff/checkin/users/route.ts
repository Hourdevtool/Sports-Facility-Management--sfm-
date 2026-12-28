import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedRequest, jsonError, jsonOk } from "@/lib/http";
import { searchBookableUsers } from "@/services/booking";

// ค้นหารายชื่อผู้ใช้งานที่ active (role: user, coach) สำหรับ GuidedSearch ในฟอร์มลงทะเบียนหน้าสนาม
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const guard = await guardProtectedRequest(req, {
      roles: ["staff"],
      rateLimit: { key: "staff:checkin:users", limit: 60, windowMs: 60_000 },
    });
    if (!guard.ok) return guard.response;

    const query = req.nextUrl.searchParams.get("q") ?? "";
    const result = await searchBookableUsers(query);
    if (!result.ok) return jsonError(result.message, result.status);

    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/staff/checkin/users][GET] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
