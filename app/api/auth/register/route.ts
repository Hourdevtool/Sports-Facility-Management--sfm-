import type { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth/session";
import {
  getClientIp,
  isTrustedOrigin,
  jsonError,
  jsonOk,
  readJsonBody,
} from "@/lib/http";
import { checkRateLimit } from "@/lib/rate-limit";
import { registerUser } from "@/services/auth";

export async function POST(req: NextRequest): Promise<NextResponse> {
  // ลงทะเบียนบัญชีผู้ใช้ใหม่และตั้งค่า session cookie ทันที
  try {
    if (!isTrustedOrigin(req)) {
      return jsonError("คำขอไม่ได้มาจากแหล่งที่อนุญาต", 403);
    }
    // ดึง ip จากเครื่องผู้ใช้งาน
    const ip = getClientIp(req);
    const ipLimit = checkRateLimit(`register:ip:${ip}`, 10, 60_000);
    if (!ipLimit.allowed) {
      return jsonError("ส่งคำขอถี่เกินไป กรุณารอสักครู่", 429);
    }

    const body = await readJsonBody(req);
    if (!body.ok) {
      return jsonError(body.message, body.status);
    }

    // ส่งข้อมูลให้ service เอาข้อมูลเข้า database
    const result = await registerUser(body.data);
    if (!result.ok) {
      return jsonError(result.message, result.status);
    }
    const res = jsonOk({ user: result.data.user }, 201);
    setSessionCookie(res, result.data.token);
    return res;
  } catch (error: unknown) {
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
