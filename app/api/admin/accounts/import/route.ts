import type { NextRequest, NextResponse } from "next/server";
import { guardProtectedJson, jsonError, jsonOk } from "@/lib/http";
import { importAccountsBatchByRole, parseManagedRole } from "@/services/account";

// นำเข้าบัญชี CSV ตาม role (หั่นนำเข้าเบื้องหลังทีละ 150 รายการใน Transaction) — เฉพาะ admin
export async function POST(req: NextRequest): Promise<NextResponse> {
  // นำเข้าบัญชีผู้ใช้แบบกลุ่มจากไฟล์ CSV ตาม role (เฉพาะผู้ดูแลระบบ)
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      maxBytes: 2 * 1024 * 1024, // 2 MB รองรับไฟล์ CSV หลายร้อย-พันแถว
      rateLimit: { key: "admin:accounts:import", limit: 10, windowMs: 60_000 },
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

    const result = await importAccountsBatchByRole(role, body);
    if (!result.ok) return jsonError(result.message, result.status);
    return jsonOk(result.data, 201);
  } catch (error: unknown) {
    console.error("[api/admin/accounts/import][POST] unexpected_error", error);
    return jsonError("เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง", 500);
  }
}
