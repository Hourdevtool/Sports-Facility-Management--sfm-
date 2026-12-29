import type { NextRequest, NextResponse } from "next/server";
import {
  guardProtectedJson,
  guardProtectedRequest,
  jsonError,
  jsonOk,
} from "@/lib/http";
import { parsePositiveIntId } from "@/services/facilties";
import { getStaffRepairById, updateStaffRepair } from "@/services/report";

interface MaintenanceRouteContext {
  readonly params: Promise<{
    readonly id: string;
  }>;
}

export async function GET(
  req: NextRequest,
  context: MaintenanceRouteContext,
): Promise<NextResponse> {
  // ดึงรายละเอียดงานซ่อมตามรหัสสำหรับเจ้าหน้าที่สนาม
  try {
    const guard = await guardProtectedRequest(req, {
      roles: ["staff", "admin"],
      rateLimit: {
        key: "staff:maintenance:detail",
        limit: 60,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const repairId = parsePositiveIntId(id);
    if (!repairId) {
      return jsonError("รหัสรายการแจ้งซ่อมไม่ถูกต้อง", 400);
    }

    const result = await getStaffRepairById(
      guard.session.sub,
      repairId,
      guard.session.role === "admin",
    );
    if (!result.ok) return jsonError(result.message, result.status);

    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/staff/maintenance/[id]][GET] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}

export async function PATCH(
  req: NextRequest,
  context: MaintenanceRouteContext,
): Promise<NextResponse> {
  // อัปเดตสถานะและข้อมูลค่าใช้จ่ายของงานซ่อม
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["staff", "admin"],
      maxBytes: 8_192,
      rateLimit: {
        key: "staff:maintenance:update",
        limit: 30,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const repairId = parsePositiveIntId(id);
    if (!repairId) {
      return jsonError("รหัสรายการแจ้งซ่อมไม่ถูกต้อง", 400);
    }

    const result = await updateStaffRepair(
      guard.session.sub,
      repairId,
      guard.body,
      guard.session.role === "admin",
    );
    if (!result.ok) return jsonError(result.message, result.status);

    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/staff/maintenance/[id]][PATCH] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
