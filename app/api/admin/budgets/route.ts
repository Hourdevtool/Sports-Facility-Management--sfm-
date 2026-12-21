import type { NextRequest, NextResponse } from "next/server";
import {
  guardProtectedJson,
  guardProtectedRequest,
  jsonError,
  jsonOk,
} from "@/lib/http";
import { createFiscalYear, listFiscalYears } from "@/services/budget";

// ดึงรายการปีงบประมาณทั้งหมด (เฉพาะ admin)
export async function GET(req: NextRequest): Promise<NextResponse> {
  // ดึงรายการปีงบประมาณทั้งหมด (เฉพาะผู้ดูแลระบบ)
  try {
    // ตรวจการเข้าสู่ระบบและสิทธิ์เฉพาะ admin
    const guard = await guardProtectedRequest(req, { roles: ["admin"] });
    if (!guard.ok) return guard.response;

    const result = await listFiscalYears();
    if (!result.ok) {
      return jsonError(result.message, result.status);
    }
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("GET /api/admin/budgets failed:", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}

// สร้างปีงบประมาณใหม่ (เฉพาะ admin)
export async function POST(req: NextRequest): Promise<NextResponse> {
  // สร้างปีงบประมาณใหม่ (เฉพาะผู้ดูแลระบบ)
  try {
    // ตรวจ Origin (กัน CSRF) + Rate Limit + สิทธิ์ admin + อ่าน JSON body
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      rateLimit: {
        key: "admin:budgets:create",
        limit: 20,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const result = await createFiscalYear(guard.body);
    if (!result.ok) {
      return jsonError(result.message, result.status);
    }

    return jsonOk(result.data, 201);
  } catch (error: unknown) {
    return jsonError("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง", 500);
  }
}