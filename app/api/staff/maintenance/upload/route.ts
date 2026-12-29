import type { NextRequest, NextResponse } from "next/server";

import { guardProtectedRequest, jsonError, jsonOk } from "@/lib/http";
import { saveUploadedDocumentOrImage } from "@/lib/uploads";

export async function POST(req: NextRequest): Promise<NextResponse> {
  // อัปโหลดเอกสารหลักฐานหลังปิดงานซ่อม (รูปภาพหลังซ่อม สลิป หรือไฟล์ PDF ใบเสร็จ)
  try {
    const guard = await guardProtectedRequest(req, {
      roles: ["staff", "admin"],
      checkOrigin: true,
      rateLimit: {
        key: "staff:maintenance:upload",
        limit: 20,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const formData = await req.formData();
    const rawFile = formData.get("file");

    if (!(rawFile instanceof File)) {
      return jsonError("กรุณาเลือกไฟล์หลักฐานที่ต้องการอัปโหลด", 400);
    }

    const saved = await saveUploadedDocumentOrImage("reports", rawFile);
    if (!saved.ok) {
      return jsonError(saved.message, saved.status);
    }

    return jsonOk(
      {
        fileUrl: saved.path,
        fileName: saved.fileName,
        kind: saved.kind,
      },
      201,
    );
  } catch (error: unknown) {
    console.error("[api/staff/maintenance/upload][POST] unexpected_error", error);
    return jsonError(
      "เกิดข้อผิดพลาดในการอัปโหลดเอกสาร กรุณาลองใหม่อีกครั้ง",
      500,
    );
  }
}
