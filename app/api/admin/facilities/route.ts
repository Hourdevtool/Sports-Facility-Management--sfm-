import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedRequest, jsonError, jsonOk } from "@/lib/http";
import { listFacilityOptions } from "@/services/facilties";

// ดึงรายการสนามกีฬาทั้งหมด (ใช้ซ้ำได้ทั้งหน้าจัดการเจ้าหน้าที่และหน้าจัดการสนาม) — เฉพาะ admin
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const guard = await guardProtectedRequest(req, { roles: ["admin"] });
    if (!guard.ok) return guard.response;

    const result = await listFacilityOptions();
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/admin/facilities][GET] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
