import type { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";
import {
  getClientIp,
  isTrustedOrigin,
  jsonError,
  jsonOk,
  readJsonBody,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { createRepairReport } from "@/services/report";

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    if (!isTrustedOrigin(req)) {
      return jsonError("คำขอไม่ได้มาจากแหล่งที่อนุญาต", 403);
    }

    // ipblock
    const ip = getClientIp(req);
    const limit = checkRateLimit(`reports:create:ip:${ip}`, 10, 60_000);
    if (!limit.allowed) {
      return jsonError(
        "ส่งคำขอถี่เกินไป กรุณารอสักครู่",
        429,
        limit.retryAfterSeconds,
      );
    }

    const parsed = await readJsonBody(req);
    if (!parsed.ok) {
      return jsonError(parsed.message, parsed.status);
    }

    const session = await getSessionFromRequest(req);
    const reporterId = session?.sub ?? null;

    // บันทึกข้อมูล
    const result = await createRepairReport(reporterId, parsed.data);
    if (!result.ok) {
      return jsonError(result.message, result.status);
    }

    return jsonOk(result.data, 201);
  } catch (error: unknown) {
    console.error("[api/reports][POST] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
