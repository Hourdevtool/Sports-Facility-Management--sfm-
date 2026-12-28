import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedJson, jsonError, jsonOk } from "@/lib/http";
import { updateBookingStatusByStaff } from "@/services/checkin";

type CheckinRouteContext = {
  readonly params: Promise<{ readonly id: string }>;
};

export async function PATCH(
  req: NextRequest,
  context: CheckinRouteContext
): Promise<NextResponse> {
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["staff"],
      rateLimit: { key: "staff:checkin:update", limit: 60, windowMs: 60_000 },
      maxBytes: 4_096,
    });
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const result = await updateBookingStatusByStaff(
      guard.session.sub,
      id,
      guard.body
    );
    if (!result.ok) return jsonError(result.message, result.status);

    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}