import "server-only";
import { eq } from "drizzle-orm";

import { db } from "@/db/drizzle";
import { tb_budget_requests } from "@/db/schema/report";
import { isSafeUploadPath } from "@/lib/uploads";
import { getBudgetRequestByIdForUser } from "@/services/budget-request";
import type { ServiceResult } from "@/types/auth";
import type { BudgetRequestDTO } from "@/types/budget-request";

const MAX_TOTAL_ESTIMATED = 99_999_999.99;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function recordDirectBudgetDisbursement(
  requesterId: string,
  requestId: number,
  isAdmin: boolean,
  rawBody: unknown,
): Promise<ServiceResult<BudgetRequestDTO>> {
  // บันทึกยอดจ่ายจริง (actual_paid_amount) และ/หรือไฟล์ใบเสร็จ (docs_url) สำหรับคำขอที่ได้รับอนุมัติแล้ว
  if (!isPlainObject(rawBody)) {
    return { ok: false, status: 400, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
  }

  const [existing] = await db
    .select({
      request_id: tb_budget_requests.request_id,
      requester_id: tb_budget_requests.requester_id,
      status: tb_budget_requests.status,
      docs_url: tb_budget_requests.docs_url,
    })
    .from(tb_budget_requests)
    .where(eq(tb_budget_requests.request_id, requestId))
    .limit(1);

  if (!existing) {
    return { ok: false, status: 404, message: "ไม่พบคำขอเบิกงบประมาณนี้" };
  }

  if (!isAdmin && existing.requester_id !== requesterId) {
    return {
      ok: false,
      status: 403,
      message: "คุณไม่มีสิทธิ์บันทึกยอดจ่ายจริงของคำขอผู้อื่น",
    };
  }

  if (existing.status !== "APPROVED") {
    return {
      ok: false,
      status: 409,
      message: "บันทึกยอดจ่ายจริงได้เฉพาะคำขอที่ได้รับอนุมัติแล้วเท่านั้น",
    };
  }

  const rawDocsUrl =
    typeof rawBody.docsUrl === "string" ? rawBody.docsUrl.trim() : "";
  if (rawDocsUrl !== "" && !isSafeUploadPath("budgets", rawDocsUrl)) {
    return { ok: false, status: 400, message: "พาธไฟล์หลักฐานไม่ถูกต้อง" };
  }
  const docsUrl = rawDocsUrl !== "" ? rawDocsUrl : existing.docs_url;

  if (rawBody.action === "attach_docs") {
    if (rawDocsUrl === "") {
      return {
        ok: false,
        status: 400,
        message: "กรุณาอัปโหลดไฟล์หลักฐานก่อนบันทึก",
      };
    }
    await db
      .update(tb_budget_requests)
      .set({ docs_url: rawDocsUrl })
      .where(eq(tb_budget_requests.request_id, requestId));
  } else {
    const actualPaid = Number(rawBody.actualPaidAmount);
    if (
      !Number.isFinite(actualPaid) ||
      actualPaid < 0 ||
      actualPaid > MAX_TOTAL_ESTIMATED
    ) {
      return {
        ok: false,
        status: 400,
        message: "กรุณาระบุยอดจ่ายจริงเป็นตัวเลขตั้งแต่ 0 ขึ้นไป",
      };
    }

    await db
      .update(tb_budget_requests)
      .set({
        actual_paid_amount: Number(actualPaid.toFixed(2)),
        docs_url: docsUrl,
      })
      .where(eq(tb_budget_requests.request_id, requestId));
  }

  return getBudgetRequestByIdForUser(requesterId, requestId, isAdmin);
}
