import { NextResponse } from "next/server";

import { BUDGET_REQUEST_ALLOWED_ROLES } from "@/lib/auth/access";
import { getServerSession } from "@/lib/auth/session";
import { saveUploadedDocumentOrImage } from "@/lib/uploads";

const FALLBACK_ALLOWED_ROLES = ["admin", "staff", "coach"] as const;

export async function POST(request: Request) {
  const session = await getServerSession();
  const allowedRoles = BUDGET_REQUEST_ALLOWED_ROLES ?? FALLBACK_ALLOWED_ROLES;
  if (!session || !allowedRoles.includes(session.role)) {
    return NextResponse.json(
      { ok: false, message: "คุณไม่มีสิทธิ์อัปโหลดเอกสารเบิกงบประมาณ" },
      { status: session ? 403 : 401 },
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, message: "กรุณาเลือกไฟล์หลักฐานที่ต้องการอัปโหลด" },
        { status: 400 },
      );
    }

    const saved = await saveUploadedDocumentOrImage("budgets", file);
    if (!saved.ok) {
      return NextResponse.json(
        { ok: false, message: saved.message },
        { status: saved.status },
      );
    }

    return NextResponse.json(
      { ok: true, data: { fileUrl: saved.path } },
      { status: 201 },
    );
  } catch (error: unknown) {
    console.error("[api/budget-requests/upload][POST] unexpected_error", error);
    return NextResponse.json(
      { ok: false, message: "ไม่สามารถอัปโหลดไฟล์หลักฐานได้ กรุณาลองใหม่" },
      { status: 500 },
    );
  }
}
