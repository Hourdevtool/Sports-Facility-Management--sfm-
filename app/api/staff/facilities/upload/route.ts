import type { NextRequest, NextResponse } from "next/server";

import { guardProtectedRequest, jsonError, jsonOk } from "@/lib/http";
import { saveUploadedImage } from "@/lib/uploads";
import { canStaffUploadFacilityImage } from "@/services/staff-facility";

// อัปโหลดรูปภาพสนามกีฬาสำหรับเจ้าหน้าที่ที่รับผิดชอบสนาม (และคณะกรรมการ)
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const guard = await guardProtectedRequest(req, {
      roles: ["staff", "admin"],
      checkOrigin: true,
      rateLimit: {
        key: "staff:facilities:upload",
        limit: 20,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const allowed = await canStaffUploadFacilityImage(
      guard.session.sub,
      guard.session.role
    );
    if (!allowed) {
      return jsonError("ไม่มีสิทธิ์ดำเนินการนี้", 403);
    }

    const formData = await req.formData();
    const rawFile = formData.get("file");

    if (!(rawFile instanceof File)) {
      return jsonError("กรุณาเลือกไฟล์รูปภาพที่ต้องการอัปโหลด", 400);
    }

    const saved = await saveUploadedImage("facilities", rawFile);
    if (!saved.ok) {
      return jsonError(saved.message, saved.status);
    }

    return jsonOk({ imageUrl: saved.path }, 201);
  } catch (error: unknown) {
    console.error("[api/staff/facilities/upload][POST] unexpected_error", error);
    return jsonError(
      "เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ กรุณาลองใหม่อีกครั้ง",
      500
    );
  }
}
