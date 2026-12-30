import "server-only";
import { and, asc, desc, eq, inArray, ne, or, sql } from "drizzle-orm";

import { db } from "@/db/drizzle";
import { tb_budgets } from "@/db/schema/budgets";
import {
  tb_budget_request_approvals,
  tb_budget_request_items,
  tb_budget_requests,
  tb_repairs,
} from "@/db/schema/report";
import { tb_users } from "@/db/schema/users";
import {
  canRequesterModifyBudgetRequest,
  deriveCurrentRoundApprovalSummary,
  isInProgressBudgetStatus,
} from "@/lib/budget/approval-rules";
import { isSafeUploadPath } from "@/lib/uploads";
import { COMMITTEE_POSITIONS, type CommitteePosition } from "@/types/account";
import type { ServiceResult, UserRole } from "@/types/auth";
import type {
  ActiveBudgetSummaryDTO,
  BudgetApprovalDecision,
  BudgetApprovalLogDTO,
  BudgetApprovalStepType,
  BudgetRequestDTO,
  BudgetRequestItemDTO,
  BudgetRequestItemInput,
  BudgetRequestListDTO,
  SaveBudgetRequestInput,
} from "@/types/budget-request";
import type { BudgetRequestStatus, RepairSeverity } from "@/types/report";

const MAX_TITLE_LENGTH = 200;
const MAX_ITEM_NAME_LENGTH = 200;
const MAX_ITEMS_PER_REQUEST = 50;
const MAX_QUANTITY = 99_999;
const MAX_UNIT_PRICE = 10_000_000;
const MAX_TOTAL_ESTIMATED = 99_999_999.99;

const VALID_BUDGET_STATUSES: ReadonlySet<BudgetRequestStatus> = new Set([
  "PENDING",
  "TREASURER_VERIFIED",
  "PENDING_CO_APPROVAL",
  "APPROVED",
  "REJECTED",
]);

const VALID_STEP_TYPES: ReadonlySet<BudgetApprovalStepType> = new Set([
  "TREASURER_CHECK",
  "PRESIDENT_APPROVE",
  "CO_APPROVER",
]);

const VALID_DECISIONS: ReadonlySet<BudgetApprovalDecision> = new Set([
  "PENDING",
  "APPROVED",
  "REJECTED",
]);

const VALID_ROLES: ReadonlySet<UserRole> = new Set([
  "user",
  "coach",
  "staff",
  "admin",
]);

const VALID_SEVERITIES: ReadonlySet<RepairSeverity> = new Set([
  "LOW",
  "MEDIUM",
  "HIGH",
  "URGENT",
]);

const VALID_POSITIONS: ReadonlySet<string> = new Set(COMMITTEE_POSITIONS);

/** ด่านกั้นเหรัญญิกระดับ SQL สำหรับคำขอที่ยังไม่ผ่านการตรวจงบในรอบปัจจุบัน */
function buildTreasurerPassedSqlCondition() {
  return and(
    ne(tb_budget_requests.status, "PENDING"),
    sql`EXISTS (
      SELECT 1 FROM tb_budget_request_approvals AS tba_gate
      WHERE tba_gate.request_id = ${tb_budget_requests.request_id}
        AND tba_gate.round_no = ${tb_budget_requests.current_round}
        AND tba_gate.step_type = 'TREASURER_CHECK'
        AND tba_gate.decision = 'APPROVED'
    )`,
  );
}

function roundCurrency(value: number): number {
  return Number(value.toFixed(2));
}

function normalizeBudgetStatus(raw: string): BudgetRequestStatus {
  return VALID_BUDGET_STATUSES.has(raw as BudgetRequestStatus)
    ? (raw as BudgetRequestStatus)
    : "PENDING";
}

function normalizeStepType(raw: string): BudgetApprovalStepType {
  return VALID_STEP_TYPES.has(raw as BudgetApprovalStepType)
    ? (raw as BudgetApprovalStepType)
    : "TREASURER_CHECK";
}

function normalizeDecision(raw: string): BudgetApprovalDecision {
  return VALID_DECISIONS.has(raw as BudgetApprovalDecision)
    ? (raw as BudgetApprovalDecision)
    : "PENDING";
}

function normalizeRole(raw: string): UserRole {
  return VALID_ROLES.has(raw as UserRole) ? (raw as UserRole) : "staff";
}

function parseCommitteePosition(raw: string | null): CommitteePosition | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return VALID_POSITIONS.has(trimmed) ? (trimmed as CommitteePosition) : null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function getCallerCommitteePosition(
  userId: string,
): Promise<CommitteePosition | null> {
  const [user] = await db
    .select({ committee_position: tb_users.committee_position })
    .from(tb_users)
    .where(eq(tb_users.user_id, userId))
    .limit(1);
  return parseCommitteePosition(user?.committee_position ?? null);
}

function parseSavePayload(
  raw: unknown,
):
  | { readonly ok: true; readonly data: SaveBudgetRequestInput }
  | { readonly ok: false; readonly message: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, message: "รูปแบบข้อมูลคำขอใช้งบประมาณไม่ถูกต้อง" };
  }

  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (!title || title.length > MAX_TITLE_LENGTH) {
    return {
      ok: false,
      message: `กรุณาระบุหัวข้อคำขอใช้งบประมาณ (ไม่เกิน ${MAX_TITLE_LENGTH} ตัวอักษร)`,
    };
  }

  if (!Array.isArray(raw.items) || raw.items.length === 0) {
    return {
      ok: false,
      message: "กรุณาระบุรายการเบิกจ่ายอย่างน้อย 1 รายการ",
    };
  }

  if (raw.items.length > MAX_ITEMS_PER_REQUEST) {
    return {
      ok: false,
      message: `ระบุรายการย่อยได้สูงสุด ${MAX_ITEMS_PER_REQUEST} รายการต่อคำขอ`,
    };
  }

  const normalizedItems: BudgetRequestItemInput[] = [];
  let runningTotal = 0;

  for (let index = 0; index < raw.items.length; index += 1) {
    const entry = raw.items[index];
    if (!isPlainObject(entry)) {
      return {
        ok: false,
        message: `ข้อมูลรายการที่ ${index + 1} ไม่ถูกต้อง`,
      };
    }

    const itemName =
      typeof entry.itemName === "string" ? entry.itemName.trim() : "";
    if (!itemName || itemName.length > MAX_ITEM_NAME_LENGTH) {
      return {
        ok: false,
        message: `กรุณาระบุชื่อรายการที่ ${index + 1} (ไม่เกิน ${MAX_ITEM_NAME_LENGTH} ตัวอักษร)`,
      };
    }

    const quantity = Number(entry.quantity);
    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_QUANTITY
    ) {
      return {
        ok: false,
        message: `จำนวนของรายการที่ ${index + 1} ต้องเป็นจำนวนเต็มตั้งแต่ 1 ถึง ${MAX_QUANTITY.toLocaleString("th-TH")}`,
      };
    }

    const unitPrice = Number(entry.unitPrice);
    if (
      !Number.isFinite(unitPrice) ||
      unitPrice <= 0 ||
      unitPrice > MAX_UNIT_PRICE
    ) {
      return {
        ok: false,
        message: `ราคาต่อหน่วยของรายการที่ ${index + 1} ต้องมากกว่า 0 และไม่เกิน ${MAX_UNIT_PRICE.toLocaleString("th-TH")} บาท`,
      };
    }

    const roundedUnitPrice = roundCurrency(unitPrice);
    const lineTotal = roundCurrency(quantity * roundedUnitPrice);
    runningTotal = roundCurrency(runningTotal + lineTotal);

    if (runningTotal > MAX_TOTAL_ESTIMATED) {
      return {
        ok: false,
        message: "ยอดรวมงบประมาณเกินวงเงินสูงสุดที่ระบบรองรับ",
      };
    }

    normalizedItems.push({
      itemName,
      quantity,
      unitPrice: roundedUnitPrice,
    });
  }

  const repairId =
    typeof raw.repairId === "number" &&
    Number.isSafeInteger(raw.repairId) &&
    raw.repairId > 0
      ? raw.repairId
      : null;

  const severityLevel =
    typeof raw.severityLevel === "string" &&
    VALID_SEVERITIES.has(raw.severityLevel as RepairSeverity)
      ? (raw.severityLevel as RepairSeverity)
      : null;

  return {
    ok: true,
    data: {
      title,
      repairId,
      severityLevel,
      items: normalizedItems,
    },
  };
}

async function getActiveBudgetSummary(): Promise<ActiveBudgetSummaryDTO | null> {
  const [active] = await db
    .select({
      budget_id: tb_budgets.budget_id,
      year: tb_budgets.year,
      allocated_amount: tb_budgets.allocated_amount,
      remaining_amout: tb_budgets.remaining_amout,
    })
    .from(tb_budgets)
    .where(eq(tb_budgets.status, true))
    .orderBy(desc(tb_budgets.budget_id))
    .limit(1);

  if (!active) return null;

  return {
    budgetId: active.budget_id,
    year: active.year,
    allocatedAmount: Number(active.allocated_amount ?? 0),
    remainingAmount: Number(active.remaining_amout ?? 0),
  };
}

const REQUEST_SELECT_COLUMNS = {
  request_id: tb_budget_requests.request_id,
  budget_id: tb_budget_requests.budget_id,
  fiscal_year: tb_budgets.year,
  requester_id: tb_budget_requests.requester_id,
  requester_name: tb_users.full_name,
  requester_role: tb_users.role,
  approved_by: tb_budget_requests.approved_by,
  title: tb_budget_requests.title,
  total_estimated_amount: tb_budget_requests.total_estimated_amount,
  status: tb_budget_requests.status,
  current_round: tb_budget_requests.current_round,
  actual_paid_amount: tb_budget_requests.actual_paid_amount,
  approved_date: tb_budget_requests.approved_date,
  created_at: tb_budget_requests.created_at,
  docs_url: tb_budget_requests.docs_url,
  resolution_ref: tb_budget_requests.resolution_ref,
  approval_docs_url: tb_budget_requests.approval_docs_url,
} as const;

interface RawBudgetRequestRow {
  readonly request_id: number;
  readonly budget_id: number;
  readonly fiscal_year: string;
  readonly requester_id: string;
  readonly requester_name: string;
  readonly requester_role: string;
  readonly approved_by: string | null;
  readonly title: string;
  readonly total_estimated_amount: number;
  readonly status: string;
  readonly current_round: number;
  readonly actual_paid_amount: number | null;
  readonly approved_date: Date | null;
  readonly created_at: Date | null;
  readonly docs_url: string | null;
  readonly resolution_ref: string | null;
  readonly approval_docs_url: string | null;
}

async function hydrateBudgetRequests(
  requestRows: readonly RawBudgetRequestRow[],
): Promise<readonly BudgetRequestDTO[]> {
  if (requestRows.length === 0) return [];

  const requestIds = requestRows.map((row) => row.request_id);

  const [itemRows, linkedRepairRows, approvalLogRows] = await Promise.all([
    db
      .select({
        item_id: tb_budget_request_items.item_id,
        request_id: tb_budget_request_items.request_id,
        item_name: tb_budget_request_items.item_name,
        quantity: tb_budget_request_items.quantity,
        unit_price: tb_budget_request_items.unit_price,
        total_price: tb_budget_request_items.total_price,
      })
      .from(tb_budget_request_items)
      .where(inArray(tb_budget_request_items.request_id, requestIds))
      .orderBy(asc(tb_budget_request_items.item_id)),
    db
      .select({
        repair_id: tb_repairs.repair_id,
        budget_request_id: tb_repairs.budget_request_id,
      })
      .from(tb_repairs)
      .where(inArray(tb_repairs.budget_request_id, requestIds)),
    db
      .select({
        approval_id: tb_budget_request_approvals.approval_id,
        request_id: tb_budget_request_approvals.request_id,
        round_no: tb_budget_request_approvals.round_no,
        step_type: tb_budget_request_approvals.step_type,
        step_order: tb_budget_request_approvals.step_order,
        assigned_user_id: tb_budget_request_approvals.assigned_user_id,
        acted_by: tb_budget_request_approvals.acted_by,
        decision: tb_budget_request_approvals.decision,
        note: tb_budget_request_approvals.note,
        acted_at: tb_budget_request_approvals.acted_at,
        created_at: tb_budget_request_approvals.created_at,
      })
      .from(tb_budget_request_approvals)
      .where(inArray(tb_budget_request_approvals.request_id, requestIds))
      .orderBy(
        asc(tb_budget_request_approvals.round_no),
        asc(tb_budget_request_approvals.step_order),
        asc(tb_budget_request_approvals.approval_id),
      ),
  ]);

  const userIds = new Set<string>();
  for (const row of requestRows) {
    if (row.approved_by) userIds.add(row.approved_by);
  }
  for (const log of approvalLogRows) {
    if (log.assigned_user_id) userIds.add(log.assigned_user_id);
    if (log.acted_by) userIds.add(log.acted_by);
  }

  const userRows =
    userIds.size > 0
      ? await db
          .select({
            user_id: tb_users.user_id,
            full_name: tb_users.full_name,
            committee_position: tb_users.committee_position,
          })
          .from(tb_users)
          .where(inArray(tb_users.user_id, Array.from(userIds)))
      : [];

  const userMap = new Map<
    string,
    { readonly fullName: string; readonly position: CommitteePosition | null }
  >();
  for (const u of userRows) {
    userMap.set(u.user_id, {
      fullName: u.full_name,
      position: parseCommitteePosition(u.committee_position),
    });
  }

  const itemsByRequest = new Map<number, BudgetRequestItemDTO[]>();
  for (const row of itemRows) {
    const list = itemsByRequest.get(row.request_id) ?? [];
    list.push({
      itemId: row.item_id,
      requestId: row.request_id,
      itemName: row.item_name,
      quantity: Number(row.quantity),
      unitPrice: Number(row.unit_price ?? 0),
      totalPrice: Number(row.total_price ?? 0),
    });
    itemsByRequest.set(row.request_id, list);
  }

  const repairByRequest = new Map<number, number>();
  for (const row of linkedRepairRows) {
    if (row.budget_request_id !== null) {
      repairByRequest.set(row.budget_request_id, row.repair_id);
    }
  }

  const logsByRequest = new Map<number, BudgetApprovalLogDTO[]>();
  for (const log of approvalLogRows) {
    const assigned = log.assigned_user_id
      ? (userMap.get(log.assigned_user_id) ?? null)
      : null;
    const actorInfo = log.acted_by ? (userMap.get(log.acted_by) ?? null) : null;
    const list = logsByRequest.get(log.request_id) ?? [];
    list.push({
      approvalId: log.approval_id,
      requestId: log.request_id,
      roundNo: log.round_no,
      stepType: normalizeStepType(log.step_type),
      stepOrder: log.step_order,
      assignedUserId: log.assigned_user_id,
      assignedUserName: assigned?.fullName ?? null,
      assignedUserPosition: assigned?.position ?? null,
      actedBy: log.acted_by,
      actedByName: actorInfo?.fullName ?? null,
      actedByPosition: actorInfo?.position ?? null,
      decision: normalizeDecision(log.decision),
      note: log.note,
      actedAt: log.acted_at ? log.acted_at.toISOString() : null,
      createdAt: log.created_at.toISOString(),
    });
    logsByRequest.set(log.request_id, list);
  }

  return requestRows.map((row) => {
    const logs = logsByRequest.get(row.request_id) ?? [];
    const derived = deriveCurrentRoundApprovalSummary(logs, row.current_round);
    const approvedByInfo = row.approved_by
      ? (userMap.get(row.approved_by) ?? null)
      : null;

    return {
      requestId: row.request_id,
      budgetId: row.budget_id,
      fiscalYear: row.fiscal_year,
      requesterId: row.requester_id,
      requesterName: row.requester_name,
      requesterRole: normalizeRole(row.requester_role),
      title: row.title,
      totalEstimatedAmount: Number(row.total_estimated_amount ?? 0),
      status: normalizeBudgetStatus(row.status),
      currentRound: row.current_round,
      actualPaidAmount:
        row.actual_paid_amount !== null ? Number(row.actual_paid_amount) : null,
      approvedDate: row.approved_date ? row.approved_date.toISOString() : null,
      createdAt: row.created_at
        ? row.created_at.toISOString()
        : new Date().toISOString(),
      docsUrl: row.docs_url,
      linkedRepairId: repairByRequest.get(row.request_id) ?? null,
      items: itemsByRequest.get(row.request_id) ?? [],
      approvalLogs: logs,
      coApprovers: derived.coApprovers,
      treasurerCheckedBy: derived.treasurerCheckedBy,
      treasurerCheckedByName: derived.treasurerCheckedByName,
      treasurerCheckedAt: derived.treasurerCheckedAt,
      treasurerNote: derived.treasurerNote,
      approvedBy: row.approved_by ?? derived.presidentApprovedBy,
      approvedByName:
        approvedByInfo?.fullName ?? derived.presidentApprovedByName,
      presidentApprovedAt: derived.presidentApprovedAt,
      coApproverId: derived.coApproverId,
      coApproverName: derived.coApproverName,
      coApprovedBy: derived.coApprovedBy,
      coApprovedByName: derived.coApprovedByName,
      coApprovedAt: derived.coApprovedAt,
      resolutionRef: row.resolution_ref,
      approvalDocsUrl: row.approval_docs_url,
      rejectedBy: derived.rejectedBy,
      rejectedByName: derived.rejectedByName,
      rejectedAt: derived.rejectedAt,
      rejectionReason: derived.rejectionReason,
    };
  });
}

async function getHydratedBudgetRequestById(
  requestId: number,
): Promise<BudgetRequestDTO | null> {
  const rows = await db
    .select(REQUEST_SELECT_COLUMNS)
    .from(tb_budget_requests)
    .innerJoin(
      tb_budgets,
      eq(tb_budget_requests.budget_id, tb_budgets.budget_id),
    )
    .innerJoin(tb_users, eq(tb_budget_requests.requester_id, tb_users.user_id))
    .where(eq(tb_budget_requests.request_id, requestId))
    .limit(1);

  if (rows.length === 0) return null;
  const hydrated = await hydrateBudgetRequests(rows);
  return hydrated[0] ?? null;
}

export async function getBudgetRequestByIdForUser(
  userId: string,
  requestId: number,
  isAdmin = false,
): Promise<ServiceResult<BudgetRequestDTO>> {
  const item = await getHydratedBudgetRequestById(requestId);
  if (!item) {
    return { ok: false, status: 404, message: "ไม่พบคำขอเบิกงบประมาณนี้" };
  }

  if (!isAdmin && item.requesterId !== userId) {
    return {
      ok: false,
      status: 403,
      message: "คุณไม่มีสิทธิ์เข้าถึงคำขอเบิกงบประมาณนี้",
    };
  }

  // บังคับด่านกั้นเหรัญญิกเมื่อ admin ที่ไม่ใช่เหรัญญิกเปิดดูคำขอของผู้อื่นผ่านหน้า /budget-requests
  if (isAdmin && item.requesterId !== userId) {
    const position = await getCallerCommitteePosition(userId);
    const isPreTreasurer =
      item.status === "PENDING" || item.treasurerCheckedAt === null;
    if (isPreTreasurer && position !== "เหรัญญิก") {
      return { ok: false, status: 404, message: "ไม่พบคำขอเบิกงบประมาณนี้" };
    }
  }

  return { ok: true, data: item };
}

export async function getActiveBudgetSummaryForPage(): Promise<ActiveBudgetSummaryDTO | null> {
  return getActiveBudgetSummary();
}

export async function listBudgetRequestsForUser(
  userId: string,
  includeAllForAdmin = false,
): Promise<ServiceResult<BudgetRequestListDTO>> {
  // ดึงคำขอเบิกงบประมาณพร้อมรายการย่อย (บังคับด่านกั้นเหรัญญิกสำหรับ admin ที่ไม่ใช่เหรัญญิก)
  const position = includeAllForAdmin
    ? await getCallerCommitteePosition(userId)
    : null;
  const isTreasurerAdmin = includeAllForAdmin && position === "เหรัญญิก";

  const [activeBudget, rows] = await Promise.all([
    getActiveBudgetSummary(),
    (() => {
      const query = db
        .select(REQUEST_SELECT_COLUMNS)
        .from(tb_budget_requests)
        .innerJoin(
          tb_budgets,
          eq(tb_budget_requests.budget_id, tb_budgets.budget_id),
        )
        .innerJoin(
          tb_users,
          eq(tb_budget_requests.requester_id, tb_users.user_id),
        );

      if (isTreasurerAdmin) {
        return query.orderBy(desc(tb_budget_requests.created_at));
      }

      if (includeAllForAdmin) {
        return query
          .where(
            or(
              eq(tb_budget_requests.requester_id, userId),
              buildTreasurerPassedSqlCondition(),
            ),
          )
          .orderBy(desc(tb_budget_requests.created_at));
      }

      return query
        .where(eq(tb_budget_requests.requester_id, userId))
        .orderBy(desc(tb_budget_requests.created_at));
    })(),
  ]);

  const items = await hydrateBudgetRequests(rows);

  let pending = 0;
  let approved = 0;
  let rejected = 0;
  let totalEstimatedAmount = 0;
  let approvedAmount = 0;

  for (const item of items) {
    if (isInProgressBudgetStatus(item.status)) {
      pending += 1;
      totalEstimatedAmount = roundCurrency(
        totalEstimatedAmount + item.totalEstimatedAmount,
      );
    } else if (item.status === "APPROVED") {
      approved += 1;
      totalEstimatedAmount = roundCurrency(
        totalEstimatedAmount + item.totalEstimatedAmount,
      );
      approvedAmount = roundCurrency(
        approvedAmount + item.totalEstimatedAmount,
      );
    } else {
      rejected += 1;
    }
  }

  return {
    ok: true,
    data: {
      activeBudget,
      summary: {
        total: items.length,
        pending,
        approved,
        rejected,
        totalEstimatedAmount,
        approvedAmount,
      },
      items,
    },
  };
}

export async function createBudgetRequest(
  requesterId: string,
  rawBody: unknown,
): Promise<ServiceResult<BudgetRequestDTO>> {
  // สร้างคำขอเบิกงบประมาณใหม่ เริ่มต้นที่รอบที่ 1 (current_round = 1) สถานะ PENDING
  const parsed = parseSavePayload(rawBody);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  const activeBudget = await getActiveBudgetSummary();
  if (!activeBudget) {
    return {
      ok: false,
      status: 400,
      message:
        "ยังไม่มีปีงบประมาณที่เปิดใช้งานในระบบ กรุณาติดต่อคณะกรรมการบริหาร",
    };
  }

  const computedItems = parsed.data.items.map((item) => ({
    item_name: item.itemName,
    quantity: item.quantity,
    unit_price: item.unitPrice,
    total_price: roundCurrency(item.quantity * item.unitPrice),
  }));

  const totalEstimatedAmount = roundCurrency(
    computedItems.reduce((sum, item) => sum + item.total_price, 0),
  );

  const createdRequestId = await db.transaction(async (tx) => {
    if (parsed.data.repairId !== null && parsed.data.repairId !== undefined) {
      const [repair] = await tx
        .select({
          repair_id: tb_repairs.repair_id,
          status: tb_repairs.status,
          budget_request_id: tb_repairs.budget_request_id,
        })
        .from(tb_repairs)
        .where(eq(tb_repairs.repair_id, parsed.data.repairId))
        .limit(1);

      if (!repair) {
        throw new Error("repair_not_found");
      }
      if (repair.status === "COMPLETED") {
        throw new Error("repair_already_completed");
      }
    }

    const [inserted] = await tx
      .insert(tb_budget_requests)
      .values({
        budget_id: activeBudget.budgetId,
        requester_id: requesterId,
        title: parsed.data.title,
        total_estimated_amount: totalEstimatedAmount,
        status: "PENDING",
        current_round: 1,
      })
      .$returningId();

    const requestId = inserted?.request_id;
    if (!requestId) {
      throw new Error("failed_to_insert_budget_request");
    }

    await tx.insert(tb_budget_request_items).values(
      computedItems.map((item) => ({
        request_id: requestId,
        ...item,
      })),
    );

    if (parsed.data.repairId !== null && parsed.data.repairId !== undefined) {
      await tx
        .update(tb_repairs)
        .set({
          budget_request_id: requestId,
          status: "PENDING_APPROVAL",
          ...(parsed.data.severityLevel
            ? { severity_level: parsed.data.severityLevel }
            : {}),
        })
        .where(
          and(
            eq(tb_repairs.repair_id, parsed.data.repairId),
            ne(tb_repairs.status, "COMPLETED"),
          ),
        );
    }

    return requestId;
  });

  const hydrated = await getHydratedBudgetRequestById(createdRequestId);
  if (!hydrated) {
    return {
      ok: false,
      status: 500,
      message: "บันทึกคำขอแล้วแต่ไม่สามารถโหลดข้อมูลกลับมาได้",
    };
  }

  return { ok: true, data: hydrated };
}

export async function updateBudgetRequest(
  requesterId: string,
  requestId: number,
  isAdmin: boolean,
  rawBody: unknown,
): Promise<ServiceResult<BudgetRequestDTO>> {
  // หากแก้ไขคำขอที่ REJECTED เพื่อส่งใหม่ จะเพิ่ม current_round ขึ้น 1
  // โดยประวัติรอบเก่าใน tb_budget_request_approvals จะยังคงอยู่ครบถ้วน (ไม่ถูกลบทิ้ง)
  const parsed = parseSavePayload(rawBody);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  const [existing] = await db
    .select({
      request_id: tb_budget_requests.request_id,
      requester_id: tb_budget_requests.requester_id,
      status: tb_budget_requests.status,
      current_round: tb_budget_requests.current_round,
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
      message: "คุณไม่มีสิทธิ์แก้ไขคำขอเบิกงบประมาณของผู้อื่น",
    };
  }

  const existingStatus = normalizeBudgetStatus(existing.status);
  if (!canRequesterModifyBudgetRequest(existingStatus)) {
    return {
      ok: false,
      status: 409,
      message:
        "ไม่สามารถแก้ไขคำขอที่ผ่านการตรวจงบจากเหรัญญิกหรืออยู่ระหว่างพิจารณาอนุมัติได้",
    };
  }

  const computedItems = parsed.data.items.map((item) => ({
    item_name: item.itemName,
    quantity: item.quantity,
    unit_price: item.unitPrice,
    total_price: roundCurrency(item.quantity * item.unitPrice),
  }));

  const totalEstimatedAmount = roundCurrency(
    computedItems.reduce((sum, item) => sum + item.total_price, 0),
  );

  // ส่งใหม่จากสถานะ REJECTED -> เพิ่มรอบใหม่เพื่อเก็บประวัติรอบเดิมไว้ใน Audit Trail
  const nextRound =
    existingStatus === "REJECTED"
      ? existing.current_round + 1
      : existing.current_round;

  await db.transaction(async (tx) => {
    await tx
      .delete(tb_budget_request_items)
      .where(eq(tb_budget_request_items.request_id, requestId));

    await tx.insert(tb_budget_request_items).values(
      computedItems.map((item) => ({
        request_id: requestId,
        ...item,
      })),
    );

    await tx
      .update(tb_budget_requests)
      .set({
        title: parsed.data.title,
        total_estimated_amount: totalEstimatedAmount,
        status: "PENDING",
        current_round: nextRound,
        approved_by: null,
        approved_date: null,
        resolution_ref: null,
        approval_docs_url: null,
      })
      .where(eq(tb_budget_requests.request_id, requestId));
  });

  const hydrated = await getHydratedBudgetRequestById(requestId);
  if (!hydrated) {
    return {
      ok: false,
      status: 500,
      message: "อัปเดตข้อมูลแล้วแต่ไม่สามารถโหลดข้อมูลกลับมาได้",
    };
  }

  return { ok: true, data: hydrated };
}

export async function recordBudgetDisbursement(
  requesterId: string,
  requestId: number,
  isAdmin: boolean,
  rawBody: unknown,
): Promise<ServiceResult<BudgetRequestDTO>> {
  // ใช้ logic เดียวกับ recordDirectBudgetDisbursement เพื่อหัก remaining_amout แบบ atomic
  if (!isPlainObject(rawBody)) {
    return { ok: false, status: 400, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
  }

  const rawDocsUrl =
    typeof rawBody.docsUrl === "string" ? rawBody.docsUrl.trim() : "";
  if (rawDocsUrl !== "" && !isSafeUploadPath("budgets", rawDocsUrl)) {
    return { ok: false, status: 400, message: "พาธไฟล์หลักฐานไม่ถูกต้อง" };
  }

  const { recordDirectBudgetDisbursement } = await import(
    "@/services/budget-disbursement"
  );
  return recordDirectBudgetDisbursement(requesterId, requestId, isAdmin, rawBody);
}

export async function deleteBudgetRequest(
  requesterId: string,
  requestId: number,
  isAdmin: boolean,
): Promise<ServiceResult<{ readonly deletedId: number }>> {
  // ลบคำขอเบิกงบประมาณที่ยังไม่ผ่านเหรัญญิกหรือถูกตีกลับเท่านั้น (ประวัติการอนุมัติลบตาม cascade)
  const [existing] = await db
    .select({
      request_id: tb_budget_requests.request_id,
      requester_id: tb_budget_requests.requester_id,
      status: tb_budget_requests.status,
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
      message: "คุณไม่มีสิทธิ์ลบคำขอเบิกงบประมาณของผู้อื่น",
    };
  }

  const existingStatus = normalizeBudgetStatus(existing.status);
  if (!canRequesterModifyBudgetRequest(existingStatus)) {
    return {
      ok: false,
      status: 409,
      message:
        "ไม่สามารถลบคำขอที่ผ่านการตรวจงบจากเหรัญญิกหรือได้รับอนุมัติแล้ว",
    };
  }

  const [linkedRepair] = await db
    .select({ repair_id: tb_repairs.repair_id })
    .from(tb_repairs)
    .where(eq(tb_repairs.budget_request_id, requestId))
    .limit(1);

  if (linkedRepair) {
    return {
      ok: false,
      status: 409,
      message: `คำขอนี้เชื่อมอยู่กับงานแจ้งซ่อม #${linkedRepair.repair_id} กรุณาจัดการผ่านหน้าแจ้งซ่อมบำรุง`,
    };
  }

  await db
    .delete(tb_budget_requests)
    .where(eq(tb_budget_requests.request_id, requestId));

  return { ok: true, data: { deletedId: requestId } };
}

/**
 * นับจำนวนคำขอเบิกงบประมาณที่ผู้ยื่นคำขอต้องดำเนินการต่อ
 * (ถูกตีกลับให้แก้ไข หรืออนุมัติแล้วแต่ยังไม่บันทึกยอดจ่ายจริง/ยังไม่แนบใบเสร็จภายใน 7 วัน)
 */
export async function countRequesterActionableBudgetRequests(
  requesterId: string,
): Promise<number> {
  const [res] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(tb_budget_requests)
    .where(
      and(
        eq(tb_budget_requests.requester_id, requesterId),
        or(
          eq(tb_budget_requests.status, "REJECTED"),
          and(
            eq(tb_budget_requests.status, "APPROVED"),
            or(
              sql`${tb_budget_requests.actual_paid_amount} IS NULL`,
              sql`${tb_budget_requests.docs_url} IS NULL`,
            ),
          ),
        ),
      ),
    );
  return Number(res?.count ?? 0);
}
