import type { NextRequest, NextResponse } from "next/server";

import {
  getClientIp,
  isTrustedOrigin,
  jsonError,
  jsonOk,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { saveUploadedImage } from "@/lib/uploads";

export async function POST(req: NextRequest): Promise<NextResponse> {
  // อัปโหลดรูปภาพประกอบการแจ้งปัญหา (รองรับทั้งผู้ใช้งานที่ล็อกอินและแจ้งแบบไม่ระบุตัวตน)
  try {
    if (!isTrustedOrigin(req)) {
      return jsonError("คำขอไม่ได้มาจากแหล่งที่อนุญาต", 403);
    }

    const ip = getClientIp(req);
    const limit = checkRateLimit(`reports:upload:ip:${ip}`, 10, 60_000);
    if (!limit.allowed) {
      return jsonError(
        "อัปโหลดถี่เกินไป กรุณารอสักครู่",
        429,
        limit.retryAfterSeconds,
      );
    }

    const formData = await req.formData();
    const rawFile = formData.get("file");

    if (!(rawFile instanceof File)) {
      return jsonError("กรุณาเลือกไฟล์รูปภาพที่ต้องการอัปโหลด", 400);
    }

    const saved = await saveUploadedImage("reports", rawFile);
    if (!saved.ok) {
      return jsonError(saved.message, saved.status);
    }

    return jsonOk({ imageUrl: saved.path }, 201);
  } catch (error: unknown) {
    console.error("[api/reports/upload][POST] unexpected_error", error);
    return jsonError(
      "เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ กรุณาลองใหม่อีกครั้ง",
      500,
    );
  }
}
