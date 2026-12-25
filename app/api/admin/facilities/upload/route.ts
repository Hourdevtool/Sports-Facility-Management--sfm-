import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedRequest, jsonError, jsonOk } from "@/lib/http";
import { saveUploadedImage } from "@/lib/uploads";

// อัปโหลดรูปภาพสนามกีฬาลง public/uploads/facilities/ และคืนเฉพาะ path สำหรับเก็บในฐานข้อมูล
export async function POST(req: NextRequest): Promise<NextResponse> {
  // อัปโหลดรูปภาพสนามกีฬาและส่งคืน path สำหรับบันทึก (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedRequest(req, {
      roles: ["admin"],
      checkOrigin: true,
      rateLimit: { key: "admin:facilities:upload", limit: 20, windowMs: 60_000 },
    });
    if (!guard.ok) return guard.response;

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
    console.error("[api/admin/facilities/upload][POST] unexpected_error", error);
    return jsonError(
      "เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ กรุณาลองใหม่อีกครั้ง",
      500
    );
  }
}
