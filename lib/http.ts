import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit";
import type { SessionPayload } from "@/types/auth";
import type {
  GuardResult,
  ProtectedJsonOptions,
  ProtectedRequestOptions,
} from "@/types/http";

// สั่งเบราว์เซอร์/proxy ห้าม cache ข้อมูล API
const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
} as const;

// ส่ง Response
export function jsonOk<T>(data: T, status = 200): NextResponse {
  // สร้าง JSON response กรณีทำงานสำเร็จ พร้อมแนบ header ห้ามแคช
  return NextResponse.json(
    { ok: true, data },
    { status, headers: NO_STORE_HEADERS }
  );
}

// ส่ง Response 
export function jsonError(
  message: string,
  status: number,
  retryAfterSeconds?: number
): NextResponse {
  // สร้าง JSON response กรณีเกิดข้อผิดพลาด พร้อมกำหนด Retry-After ถ้าระบุ
  const headers: Record<string, string> = { ...NO_STORE_HEADERS };
  if (retryAfterSeconds !== undefined) {
    headers["Retry-After"] = String(retryAfterSeconds);
  }
  return NextResponse.json({ ok: false, message }, { status, headers });
}

// กัน CSRF ข้ามโดเมน: Origin ต้องตรงกับ Host 
export function isTrustedOrigin(req: NextRequest): boolean {
  // ตรวจว่า Origin ของคำขอตรงกับ Host ปัจจุบันเพื่อป้องกัน CSRF
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// ดึง IP จริงของผู้ใช้งาน 
export function getClientIp(req: NextRequest): string {
  // ดึงเลข IP จริงของผู้ส่งคำขอจาก header ของ proxy
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

// อ่าน JSON body 
export async function readJsonBody(
  req: NextRequest,
  maxBytes = 4_096
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; status: number; message: string }
> {
  // ตรวจ Content-Type, ขนาดข้อมูล และแปลง body เป็น JSON
  const contentType = (req.headers.get("content-type") ?? "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return { ok: false, status: 415, message: "รองรับเฉพาะ application/json" };
  }

  const text = await req.text();
  if (text.length > maxBytes) {
    return { ok: false, status: 413, message: "ขนาดข้อมูลเกินกำหนด" };
  }

  try {
    return { ok: true, data: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, status: 400, message: "รูปแบบ JSON ไม่ถูกต้อง" };
  }
}

// ด่านตรวจคำขอที่ต้องเข้าสู่ระบบ (ใช้ได้ทุก role; ไม่ส่ง roles = อนุญาตทุก role ที่ login แล้ว)
export async function guardProtectedRequest(
  req: NextRequest,
  options: ProtectedRequestOptions = {}
): Promise<GuardResult<{ readonly session: SessionPayload }>> {
  // ตรวจสิทธิ์คำขอฝั่ง API ทั้ง Origin, Rate Limit, Session และ Role
  // 1. ตรวจ Origin (กัน CSRF เมื่อเปิดใช้งาน)
  if (options.checkOrigin && !isTrustedOrigin(req)) {
    return {
      ok: false,
      response: jsonError("คำขอไม่ได้มาจากแหล่งที่อนุญาต", 403),
    };
  }

  // 2. ตรวจ Rate Limit ตาม IP (ถ้ากำหนดไว้)
  if (options.rateLimit) {
    const ip = getClientIp(req);
    const limit = checkRateLimit(
      `${options.rateLimit.key}:ip:${ip}`,
      options.rateLimit.limit,
      options.rateLimit.windowMs
    );
    if (!limit.allowed) {
      return {
        ok: false,
        response: jsonError(
          "ส่งคำขอถี่เกินไป กรุณารอสักครู่",
          429,
          limit.retryAfterSeconds
        ),
      };
    }
  }

  // 3. ตรวจ Session จาก Cookie
  const session = await getSessionFromRequest(req);
  if (!session) {
    return { ok: false, response: jsonError("กรุณาเข้าสู่ระบบ", 401) };
  }

  // 4. ตรวจสิทธิ์ตาม Role ที่อนุญาต
  if (
    options.roles &&
    options.roles.length > 0 &&
    !options.roles.includes(session.role)
  ) {
    return { ok: false, response: jsonError("ไม่มีสิทธิ์เข้าถึงข้อมูลนี้", 403) };
  }

  return { ok: true, session };
}

// ด่านตรวจคำขอแก้ไขข้อมูลที่มี JSON Body (เปิดตรวจ Origin เป็นค่าเริ่มต้น + ใช้ได้ทุก role)
export async function guardProtectedJson(
  req: NextRequest,
  options: ProtectedJsonOptions = {}
): Promise<GuardResult<{ readonly session: SessionPayload; readonly body: unknown }>> {
  // ตรวจสิทธิ์คำขอและอ่าน JSON body ให้พร้อมใช้งานใน Route Handler
  // 1. ตรวจ Origin + Rate Limit + Session/Role
  const authCheck = await guardProtectedRequest(req, {
    ...options,
    checkOrigin: options.checkOrigin ?? true,
  });
  if (!authCheck.ok) return authCheck;

  // 2. ตรวจ Content-Type, ขนาด และแปลง JSON Body
  const body = await readJsonBody(req, options.maxBytes);
  if (!body.ok) {
    return { ok: false, response: jsonError(body.message, body.status) };
  }

  return { ok: true, session: authCheck.session, body: body.data };
}
