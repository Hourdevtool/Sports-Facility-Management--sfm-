import type { NextRequest, NextResponse } from "next/server";

import { ANNOUNCEMENT_ALLOWED_ROLES } from "@/lib/auth/access";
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
  // ดึงรายการประกาศทั้งหมดสำหรับผู้ดูแลระบบ เจ้าหน้าที่สนาม และโค้ช
  try {
    const guard = await guardProtectedRequest(req, {
      roles: ANNOUNCEMENT_ALLOWED_ROLES,
    });
    if (!guard.ok) return guard.response;

    const result = await listAnnouncements();
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/announcements][GET] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  // สร้างประกาศใหม่โดยบันทึกผู้สร้างจาก session (admin, staff, coach)
  try {
    const guard = await guardProtectedJson(req, {
      roles: ANNOUNCEMENT_ALLOWED_ROLES,
      maxBytes: 32_768,
      rateLimit: {
        key: "announcements:create",
        limit: 20,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const result = await createAnnouncement(guard.session.sub, guard.body);
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 201);
  } catch (error: unknown) {
    console.error("[api/announcements][POST] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
