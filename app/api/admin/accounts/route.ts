import type { NextRequest, NextResponse } from "next/server";
import {
  guardProtectedJson,
  guardProtectedRequest,
  jsonError,
  jsonOk,
} from "@/lib/http";
import {
  createAccountByRole,
  listAccountByRole,
  parseManagedRole,
} from "@/services/account";

// ดึงรายชื่อบัญชีตาม role (coach | staff) — เฉพาะ admin
export async function GET(req: NextRequest): Promise<NextResponse> {
  // ดึงรายการบัญชีผู้ใช้ทั้งหมดตาม role ที่ระบุ (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedRequest(req, { roles: ["admin"] });
    if (!guard.ok) return guard.response;

    const role = parseManagedRole(req.nextUrl.searchParams.get("role"));
    if (!role) {
      return jsonError("ข้อมูลไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง", 400);
    }

    const result = await listAccountByRole(role);
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error("[api/admin/accounts][GET] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}

// สร้างบัญชีใหม่ตาม role (coach | staff) พร้อมรหัสผ่านเริ่มต้นอัตโนมัติ — เฉพาะ admin
export async function POST(req: NextRequest): Promise<NextResponse> {
  // สร้างบัญชีผู้ใช้ใหม่ตาม role ที่ระบุ (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      rateLimit: { key: "admin:accounts:create", limit: 30, windowMs: 60_000 },
    });
    if (!guard.ok) return guard.response;

    const body = guard.body;
    const rawRole =
      typeof body === "object" && body !== null && !Array.isArray(body)
        ? (body as Record<string, unknown>).role
        : undefined;

    const role = parseManagedRole(rawRole);
    if (!role) {
      return jsonError("ข้อมูลไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง", 400);
    }

    const result = await createAccountByRole(role, body);
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 201);
  } catch (error: unknown) {
    console.error("[api/admin/accounts][POST] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
