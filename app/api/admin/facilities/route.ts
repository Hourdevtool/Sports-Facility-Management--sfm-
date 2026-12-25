import type { NextRequest, NextResponse } from "next/server";
import {
  guardProtectedJson,
  guardProtectedRequest,
  jsonError,
  jsonOk,
} from "@/lib/http";
import {
  createFacility,
  listFacilities,
  listFacilityOptions,
} from "@/services/facilties";

// ดึงรายการสนามกีฬาทั้งหมด — เฉพาะ admin (รองรับ ?view=full สำหรับหน้าจัดการสนาม)
export async function GET(req: NextRequest): Promise<NextResponse> {
  // ดึงรายการสนามกีฬาทั้งหมดหรือเฉพาะตัวเลือกตามพารามิเตอร์ view (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedRequest(req, { roles: ["admin"] });
    if (!guard.ok) return guard.response;

    const view = req.nextUrl.searchParams.get("view");
    const result =
      view === "full" ? await listFacilities() : await listFacilityOptions();

    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/admin/facilities][GET] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}

// เพิ่มสนามกีฬาใหม่ — เฉพาะ admin
export async function POST(req: NextRequest): Promise<NextResponse> {
  // สร้างข้อมูลสนามกีฬาใหม่ (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      rateLimit: { key: "admin:facilities:create", limit: 30, windowMs: 60_000 },
      maxBytes: 16_384,
    });
    if (!guard.ok) return guard.response;

    const result = await createFacility(guard.body);
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 201);
  } catch (error: unknown) {
    console.error("[api/admin/facilities][POST] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
