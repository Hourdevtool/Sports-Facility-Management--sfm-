import type { NextRequest, NextResponse } from "next/server";

import { ANNOUNCEMENT_ALLOWED_ROLES } from "@/lib/auth/access";
import { guardProtectedRequest, jsonError, jsonOk } from "@/lib/http";
import { saveUploadedAnnouncementFile } from "@/lib/uploads";
import type { UploadedAnnouncementFileDTO } from "@/types/announcement";

export async function POST(req: NextRequest): Promise<NextResponse> {
  // อัปโหลดไฟล์แนบสำหรับประกาศและส่งคืนข้อมูลไฟล์ที่บันทึกแล้ว (admin, staff, coach)
  try {
    const guard = await guardProtectedRequest(req, {
      roles: ANNOUNCEMENT_ALLOWED_ROLES,
      checkOrigin: true,
      rateLimit: {
        key: "announcements:upload",
        limit: 30,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const formData = await req.formData();
    const rawFile = formData.get("file");

    if (!(rawFile instanceof File)) {
      return jsonError("กรุณาเลือกไฟล์ที่ต้องการอัปโหลด", 400);
    }

    const saved = await saveUploadedAnnouncementFile(rawFile);
    if (!saved.ok) {
      return jsonError(saved.message, saved.status);
    }

    const payload: UploadedAnnouncementFileDTO = {
      filePath: saved.path,
      fileName: saved.fileName,
      kind: saved.kind,
    };

    return jsonOk(payload, 201);
  } catch (error: unknown) {
    console.error("[api/announcements/upload][POST] unexpected_error", error);
    return jsonError(
      "เกิดข้อผิดพลาดในการอัปโหลดไฟล์ กรุณาลองใหม่อีกครั้ง",
      500
    );
  }
}
