import { NextResponse } from "next/server";

import { BUDGET_REQUEST_ALLOWED_ROLES } from "@/lib/auth/access";
import { getServerSession } from "@/lib/auth/session";
import {
  createBudgetRequest,
  listBudgetRequestsForUser,
} from "@/services/budget-request";

const FALLBACK_ALLOWED_ROLES = ["admin", "staff", "coach"] as const;

export async function GET() {
  const session = await getServerSession();
  const allowedRoles = BUDGET_REQUEST_ALLOWED_ROLES ?? FALLBACK_ALLOWED_ROLES;
  if (!session || !allowedRoles.includes(session.role)) {
    return NextResponse.json(
      { ok: false, message: "คุณไม่มีสิทธิ์เข้าถึงคำขอเบิกงบประมาณ" },
      { status: session ? 403 : 401 },
    );
  }

  try {
    const result = await listBudgetRequestsForUser(
      session.sub,
      session.role === "admin",
    );
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, message: result.message },
        { status: result.status },
      );
    }

    return NextResponse.json({ ok: true, data: result.data }, { status: 200 });
  } catch (error: unknown) {
    console.error("[api/budget-requests][GET] unexpected_error", error);
    return NextResponse.json(
      { ok: false, message: "ไม่สามารถโหลดรายการคำขอเบิกงบประมาณได้" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession();
  const allowedRoles = BUDGET_REQUEST_ALLOWED_ROLES ?? FALLBACK_ALLOWED_ROLES;
  if (!session || !allowedRoles.includes(session.role)) {
    return NextResponse.json(
      { ok: false, message: "คุณไม่มีสิทธิ์สร้างคำขอเบิกงบประมาณ" },
      { status: session ? 403 : 401 },
    );
  }

  try {
    const rawBody: unknown = await request.json().catch(() => null);
    const result = await createBudgetRequest(session.sub, rawBody);
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, message: result.message },
        { status: result.status },
      );
    }

    return NextResponse.json({ ok: true, data: result.data }, { status: 201 });
  } catch (error: unknown) {
    console.error("[api/budget-requests][POST] unexpected_error", error);
    return NextResponse.json(
      { ok: false, message: "ไม่สามารถส่งคำขอเบิกงบประมาณได้" },
      { status: 500 },
    );
  }
}
