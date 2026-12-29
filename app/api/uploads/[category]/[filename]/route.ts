import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";

import { getSessionFromRequest } from "@/lib/auth/session";
import { jsonError } from "@/lib/http";
import { readUploadedFile } from "@/lib/uploads";

const PUBLIC_UPLOAD_CATEGORIES = new Set(["announcements", "facilities"]);

type UploadFileRouteContext = {
  readonly params: Promise<{
    readonly category: string;
    readonly filename: string;
  }>;
};

function buildContentDisposition(
  isDownload: boolean,
  requestedName: string | null,
  fallbackFileName: string
): string {
  // สร้าง header Content-Disposition สำหรับเปิดดูในเบราว์เซอร์หรือดาวน์โหลดพร้อมชื่อไฟล์ภาษาไทย
  const dispositionType = isDownload ? "attachment" : "inline";
  const rawBase = requestedName ? path.basename(requestedName).trim() : "";
  const safeName =
    rawBase.length > 0 ? rawBase.replace(/[\r\n"]/g, "_") : fallbackFileName;
  const asciiFallback =
    safeName.replace(/[^\x20-\x7E]/g, "_") || fallbackFileName;
  const encodedUtf8 = encodeURIComponent(safeName);

  return `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${encodedUtf8}`;
}

export async function GET(
  req: NextRequest,
  context: UploadFileRouteContext
): Promise<NextResponse> {
  // ให้บริการไฟล์อัปโหลด (รูปภาพ/PDF) จากดิสก์โดยตรงทั้งโหมด dev และ production
  try {
    const { category, filename } = await context.params;

    if (!PUBLIC_UPLOAD_CATEGORIES.has(category)) {
      const session = await getSessionFromRequest(req);
      if (!session) {
        return jsonError("ไม่ได้รับอนุญาตให้เข้าถึงไฟล์นี้", 401);
      }
    }

    const result = await readUploadedFile(category, filename);
    if (!result.ok) {
      return jsonError("ไม่พบไฟล์ที่ต้องการ", result.status);
    }

    const isDownload = req.nextUrl.searchParams.get("download") === "1";
    const requestedName = req.nextUrl.searchParams.get("name");
    const contentDisposition = buildContentDisposition(
      isDownload,
      requestedName,
      result.fileName
    );

    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": result.contentType,
        "Content-Disposition": contentDisposition,
        "Content-Length": String(result.buffer.byteLength),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (error: unknown) {
    console.error("[api/uploads][GET] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดในการโหลดไฟล์", 500);
  }
}
