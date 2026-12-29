import type { NextRequest, NextResponse } from "next/server";
import { jsonError, jsonOk } from "@/lib/http";
import { listPublicFacilityOptions } from "@/services/facilties";

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const result = await listPublicFacilityOptions({ onlyOpen: true });
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
