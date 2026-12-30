import type { NextRequest, NextResponse } from "next/server";

import {
  guardProtectedJson,
  guardProtectedRequest,
  jsonError,
  jsonOk,
} from "@/lib/http";
import {
  executeBudgetApprovalAction,
  getBudgetApprovalDetailForCommittee,
} from "@/services/budget-approval";
import { parsePositiveIntId } from "@/services/facilties";

interface BudgetApprovalRouteContext {
  readonly params: Promise<{
    readonly id: string;
  }>;
}

export async function GET(
  req: NextRequest,
  context: BudgetApprovalRouteContext,
): Promise<NextResponse> {
  try {
    const guard = await guardProtectedRequest(req, { roles: ["admin"] });
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const requestId = parsePositiveIntId(id);
    if (!requestId) {
      return jsonError("รหัสคำขอเบิกงบประมาณไม่ถูกต้อง", 400);
    }

    const result = await getBudgetApprovalDetailForCommittee(
      guard.session.sub,
      requestId,
    );
    if (!result.ok) {
      return jsonError(result.message, result.status);
    }

    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error(
      "[api/admin/budget-approvals/[id]][GET] unexpected_error",
      error,
    );
    return jsonError(
      "เกิดข้อผิดพลาดในการโหลดรายละเอียดคำขอ กรุณาลองใหม่อีกครั้ง",
      500,
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: BudgetApprovalRouteContext,
): Promise<NextResponse> {
  try {
    const guard = await guardProtectedJson(req, {
      roles: ["admin"],
      maxBytes: 8_192,
      rateLimit: {
        key: "admin:budget-approvals:action",
        limit: 30,
        windowMs: 60_000,
      },
    });
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const requestId = parsePositiveIntId(id);
    if (!requestId) {
      return jsonError("รหัสคำขอเบิกงบประมาณไม่ถูกต้อง", 400);
    }

    const result = await executeBudgetApprovalAction(
      guard.session.sub,
      requestId,
      guard.body,
    );
    if (!result.ok) {
      return jsonError(result.message, result.status);
    }

    return jsonOk(result.data, 200);
  } catch (error: unknown) {
    console.error(
      "[api/admin/budget-approvals/[id]][PATCH] unexpected_error",
      error,
    );
    return jsonError(
      "เกิดข้อผิดพลาดในการดำเนินการ กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง",
      500,
    );
  }
}
