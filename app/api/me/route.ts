import type { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  getSessionFromRequest,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import {
  getClientIp,
  isTrustedOrigin,
  jsonError,
  jsonOk,
  readJsonBody,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { getUserProfileById, updateUserProfile } from "@/services/user";

export async function GET(req: NextRequest): Promise<NextResponse> {
  // ดึงข้อมูลโปรไฟล์ของผู้ใช้ที่กำลังเข้าสู่ระบบอยู่
  try {
    const hasCookie = Boolean(req.cookies.get(SESSION_COOKIE_NAME)?.value);
    const session = await getSessionFromRequest(req);

    if (!session) {
      const res = jsonError("กรุณาเข้าสู่ระบบ", 401);
      if (hasCookie) {
        clearSessionCookie(res);
      }
      return res;
    }

    const result = await getUserProfileById(session.sub);
    if (!result.ok) {
      const res = jsonError(result.message, result.status);
      if (result.status === 401 || result.status === 403) {
        clearSessionCookie(res);
      }
      return res;
    }

    return jsonOk({ user: result.data.user }, 200);
  } catch (error: unknown) {
    console.error("[api/me][GET] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  // อัปเดตข้อมูลโปรไฟล์ของผู้ใช้ที่กำลังเข้าสู่ระบบอยู่
  try {
    if (!isTrustedOrigin(req)) {
      return jsonError("คำขอไม่ได้มาจากแหล่งที่อนุญาต", 403);
    }

    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`me:update:ip:${ip}`, 20, 60_000);
    if (!ipLimit.allowed) {
      return jsonError(
        "ส่งคำขอถี่เกินไป กรุณารอสักครู่",
        429,
        ipLimit.retryAfterSeconds
      );
    }

    const session = await getSessionFromRequest(req);
    if (!session) {
      return jsonError("กรุณาเข้าสู่ระบบ", 401);
    }

    const body = await readJsonBody(req);
    if (!body.ok) {
      return jsonError(body.message, body.status);
    }

    const result = await updateUserProfile(session.sub, body.data);
    if (!result.ok) {
      const res = jsonError(result.message, result.status);
      if (result.status === 401 || result.status === 403) {
        clearSessionCookie(res);
      }
      return res;
    }

    return jsonOk({ user: result.data.user }, 200);
  } catch (error: unknown) {
    console.error("[api/me][PATCH] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
