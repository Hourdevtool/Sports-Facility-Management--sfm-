import { NextResponse } from "next/server";

import { BUDGET_REQUEST_ALLOWED_ROLES } from "@/lib/auth/access";
import { getServerSession } from "@/lib/auth/session";
import {
  deleteBudgetRequest,
  recordBudgetDisbursement,
  updateBudgetRequest,
} from "@/services/budget-request";
import { parsePositiveIntId } from "@/services/facilties";

interface BudgetRequestRouteContext {
  readonly params: Promise<{
    readonly id: string;
  }>;
}

const FALLBACK_ALLOWED_ROLES = ["admin", "staff", "coach"] as const;

export async function PATCH(
  request: Request,
  context: BudgetRequestRouteContext,
) {
  const session = await getServerSession();
  const allowedRoles = BUDGET_REQUEST_ALLOWED_ROLES ?? FALLBACK_ALLOWED_ROLES;
  if (!session || !allowedRoles.includes(session.role)) {
    return NextResponse.json(
      { ok: false, message: "คุณไม่มีสิทธิ์แก้ไขคำขอเบิกงบประมาณ" },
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
    const isDisbursementAction =
      typeof rawBody === "object" &&
      rawBody !== null &&
      !Array.isArray(rawBody) &&
      ((rawBody as Record<string, unknown>).action === "record_disbursement" ||
        (rawBody as Record<string, unknown>).action === "attach_docs");

    const result = isDisbursementAction
      ? await recordBudgetDisbursement(
          session.sub,
          requestId,
          session.role === "admin",
          rawBody,
        )
      : await updateBudgetRequest(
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
    console.error("[api/budget-requests/[id]][PATCH] unexpected_error", error);
    return NextResponse.json(
      { ok: false, message: "ไม่สามารถบันทึกการแก้ไขคำขอเบิกงบประมาณได้" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: BudgetRequestRouteContext,
) {
  const session = await getServerSession();
  const allowedRoles = BUDGET_REQUEST_ALLOWED_ROLES ?? FALLBACK_ALLOWED_ROLES;
  if (!session || !allowedRoles.includes(session.role)) {
    return NextResponse.json(
      { ok: false, message: "คุณไม่มีสิทธิ์ลบคำขอเบิกงบประมาณ" },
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
    const result = await deleteBudgetRequest(
      session.sub,
      requestId,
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
    console.error("[api/budget-requests/[id]][DELETE] unexpected_error", error);
    return NextResponse.json(
      { ok: false, message: "ไม่สามารถลบคำขอเบิกงบประมาณได้" },
      { status: 500 },
    );
  }
}
