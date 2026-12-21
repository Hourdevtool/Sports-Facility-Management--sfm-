import type { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth/session";
import { resolvePostLoginRedirect } from "@/lib/auth/access";
import {
  getClientIp,
  isTrustedOrigin,
  jsonError,
  jsonOk,
  readJsonBody,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { loginUser } from "@/services/auth";

export async function POST(req: NextRequest): Promise<NextResponse> {
  // ตรวจสอบข้อมูลเข้าสู่ระบบ สร้าง session cookie และคืนค่าเส้นทางหลังล็อกอิน
  try {
    if (!isTrustedOrigin(req)) {
      return jsonError("คำขอไม่ได้มาจากแหล่งที่อนุญาต", 403);
    }

    // checkip
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`login:ip:${ip}`, 20, 60_000);
    if (!ipLimit.allowed) {
      return jsonError(
        "ส่งคำขอถี่เกินไป กรุณารอสักครู่",
        429,
        ipLimit.retryAfterSeconds,
      );
    }

    const body = await readJsonBody(req);
    if (!body.ok) {
      return jsonError(body.message, body.status);
    }

    // 4. ส่งงานทั้งหมดให้ service จัดการ
    const result = await loginUser(body.data, ip);
    if (!result.ok) {
      return jsonError(result.message, result.status, result.retryAfterSeconds);
    }
    // 5. ตอบกลับพร้อมแนบ HttpOnly Cookie และปลายทางหลังล็อกอินที่ผ่านการตรวจสิทธิ์แล้ว
    const rawNext =
      typeof body.data === "object" && body.data !== null
        ? (body.data as Record<string, unknown>).next
        : undefined;
    const redirectTo = resolvePostLoginRedirect(result.data.user.role, rawNext);
    const res = jsonOk({ user: result.data.user, redirectTo }, 200);
    setSessionCookie(res, result.data.token);
    return res;
  } catch (error: unknown) {
    console.error("[api/auth/login] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
