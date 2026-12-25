import type { NextRequest, NextResponse } from "next/server";

import {
  guardProtectedJson,
  guardProtectedRequest,
  jsonError,
  jsonOk,
} from "@/lib/http";
import {
  deleteAnnouncement,
  updateAnnouncement,
} from "@/services/announcement";

type AnnouncementRouteContext = {
  readonly params: Promise<{ readonly id: string }>;
};

export async function PATCH(
  req: NextRequest,
  context: AnnouncementRouteContext
): Promise<NextResponse> {
  // แก้ไขรายละเอียดประกาศตามรหัสที่ระบุ (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      maxBytes: 32_768,
      rateLimit: {
        key: "admin:announcements:update",
        limit: 30,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const result = await updateAnnouncement(id, guard.body);
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error(
      "[api/admin/announcements/[id]][PATCH] unexpected_error",
      error
    );
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}

export async function DELETE(
  req: NextRequest,
  context: AnnouncementRouteContext
): Promise<NextResponse> {
  // ลบประกาศตามรหัสที่ระบุ (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedRequest(req, {
      roles: ["admin"],
      checkOrigin: true,
      rateLimit: {
        key: "admin:announcements:delete",
        limit: 20,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const result = await deleteAnnouncement(id);
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error(
      "[api/admin/announcements/[id]][DELETE] unexpected_error",
      error
    );
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
