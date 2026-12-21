import type { NextRequest, NextResponse } from "next/server";

import {
  guardProtectedJson,
  guardProtectedRequest,
  jsonError,
  jsonOk,
} from "@/lib/http";
import {
  createAnnouncement,
  listAnnouncements,
} from "@/services/announcement";

export async function GET(req: NextRequest): Promise<NextResponse> {
  // ดึงรายการประกาศทั้งหมดสำหรับผู้ดูแลระบบ
  try {
    const guard = await guardProtectedRequest(req, { roles: ["admin"] });
    if (!guard.ok) return guard.response;

    const result = await listAnnouncements();
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/admin/announcements][GET] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  // สร้างประกาศใหม่โดยบันทึกผู้สร้างจาก session (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      maxBytes: 32_768,
      rateLimit: {
        key: "admin:announcements:create",
        limit: 20,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const result = await createAnnouncement(guard.session.sub, guard.body);
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 201);
  } catch (error: unknown) {
    console.error("[api/admin/announcements][POST] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
