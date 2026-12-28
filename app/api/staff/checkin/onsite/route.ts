import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedJson, jsonError, jsonOk } from "@/lib/http";
import { createBooking } from "@/services/booking";

// ลงทะเบียนเข้าใช้งานหน้าสนามโดยเจ้าหน้าที่ (ใช้ shared booking service และรหัส 6 หลักตัวเดียวกัน)
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["staff"],
      rateLimit: { key: "staff:checkin:onsite", limit: 40, windowMs: 60_000 },
      maxBytes: 4_096,
    });
    if (!guard.ok) return guard.response;

    const result = await createBooking({
      mode: "onsite",
      staffUserId: guard.session.sub,
      rawBody: guard.body,
    });
    if (!result.ok) return jsonError(result.message, result.status);

    return jsonOk(result.data, 201);
  } catch (error: unknown) {
    console.error("[api/staff/checkin/onsite][POST] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
