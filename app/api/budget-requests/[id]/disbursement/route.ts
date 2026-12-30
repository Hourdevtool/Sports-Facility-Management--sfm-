import { NextResponse } from "next/server";

import { BUDGET_REQUEST_ALLOWED_ROLES } from "@/lib/auth/access";
import { getServerSession } from "@/lib/auth/session";
import { recordDirectBudgetDisbursement } from "@/services/budget-disbursement";
import { parsePositiveIntId } from "@/services/facilties";

const FALLBACK_ALLOWED_ROLES = ["admin", "staff", "coach"] as const;

interface DisbursementRouteContext {
  readonly params: Promise<{
    readonly id: string;
  }>;
}

export async function PATCH(
  request: Request,
  context: DisbursementRouteContext,
) {
  const session = await getServerSession();
  const allowedRoles = BUDGET_REQUEST_ALLOWED_ROLES ?? FALLBACK_ALLOWED_ROLES;
  if (!session || !allowedRoles.includes(session.role)) {
    return NextResponse.json(
      { ok: false, message: "คุณไม่มีสิทธิ์บันทึกการเบิกจ่ายงบประมาณ" },
      { status: session ? 403 : 401 },
    );
  }

  const { id } = await context.params;
  const requestId = parsePositiveIntId(id);
  if (!requestId) {
    return NextResponse.json(
      { ok: false, message: "รหัสคำขอเบิกงบประมาณไม่ถูกต้อง" },
      { status: 400 },
    );
  }

  try {
    const rawBody: unknown = await request.json().catch(() => null);
    const result = await recordDirectBudgetDisbursement(
      session.sub,
      requestId,
      session.role === "admin",
      rawBody,
    );
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, message: result.message },
        { status: result.status },
      );
    }

    return NextResponse.json({ ok: true, data: result.data }, { status: 200 });
  } catch (error: unknown) {
    console.error(
      "[api/budget-requests/[id]/disbursement][PATCH] unexpected_error",
      error,
    );
    return NextResponse.json(
      { ok: false, message: "ไม่สามารถบันทึกยอดจ่ายจริงได้" },
      { status: 500 },
    );
  }
}
