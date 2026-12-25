import type { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth/session";
import { isTrustedOrigin, jsonError, jsonOk } from "@/lib/http";

export async function POST(req: NextRequest): Promise<NextResponse> {
  // ออกจากระบบโดยล้าง session cookie ออกจากเบราว์เซอร์
  try {
    if (!isTrustedOrigin(req)) {
      return jsonError("คำขอไม่ได้มาจากแหล่งที่อนุญาต", 403);
    }

    const res = jsonOk({ loggedOut: true }, 200);
    clearSessionCookie(res);
    return res;
  } catch (error: unknown) {
    console.error("[api/auth/logout] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
