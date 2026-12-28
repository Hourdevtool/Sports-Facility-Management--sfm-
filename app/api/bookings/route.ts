import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedJson, jsonError, jsonOk } from "@/lib/http";
import { createBooking } from "@/services/booking";

// สร้างรายการจองสนามกีฬาปกติสำหรับผู้ใช้งานทั่วไปและโค้ช
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["user", "coach"],
      rateLimit: { key: "bookings:create", limit: 30, windowMs: 60_000 },
      maxBytes: 4_096,
    });
    if (!guard.ok) return guard.response;

    const result = await createBooking({
      mode: "user",
      userId: guard.session.sub,
      rawBody: guard.body,
    });
    if (!result.ok) return jsonError(result.message, result.status);

    return jsonOk(result.data, 201);
  } catch (error: unknown) {
    console.error("[api/bookings][POST] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
