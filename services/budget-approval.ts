import "server-only";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  ne,
  notInArray,
  sql,
} from "drizzle-orm";

import { db } from "@/db/drizzle";
import { tb_budgets, tb_budgets_detail } from "@/db/schema/budgets";
import { tb_facilties } from "@/db/schema/facilities";
import {
  tb_budget_request_approvals,
  tb_budget_request_items,
  tb_budget_requests,
  tb_repairs,
} from "@/db/schema/report";
import { tb_users } from "@/db/schema/users";
import {
  deriveCurrentRoundApprovalSummary,
  getApprovalTierByAmount,
  getReceiptDeadlineStatus,
  getTier1SlaStatus,
} from "@/lib/budget/approval-rules";
import { isSafeUploadPath } from "@/lib/uploads";
import { COMMITTEE_POSITIONS, type CommitteePosition } from "@/types/account";
import type { ServiceResult, UserRole } from "@/types/auth";
import type {
  BudgetApprovalActionInput,
  BudgetApprovalDetailDTO,
  BudgetApprovalHealthDTO,
  BudgetApprovalItemDTO,
  BudgetApprovalSummaryDTO,
  BudgetApprovalWorkspaceDTO,
  CommitteeActorDTO,
  EligibleCoApproverDTO,
} from "@/types/budget-approval";
import type {
  BudgetApprovalDecision,
  BudgetApprovalLogDTO,
  BudgetApprovalStepType,
  BudgetRequestItemDTO,
} from "@/types/budget-request";
import type { BudgetRequestStatus } from "@/types/report";

const MAX_TREASURER_NOTE_LENGTH = 1_000;
const MAX_RESOLUTION_REF_LENGTH = 120;
const MIN_RESOLUTION_REF_LENGTH = 2;
const MIN_REJECTION_REASON_LENGTH = 5;
const MAX_REJECTION_REASON_LENGTH = 1_000;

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

const VALID_POSITIONS: ReadonlySet<string> = new Set(COMMITTEE_POSITIONS);

/**
 * เงื่อนไข SQL สำหรับด่านกั้นเหรัญญิก:
 * ผู้ที่ไม่ใช่เหรัญญิกจะเห็นคำขอเฉพาะเมื่อ:
 *   1. status ไม่ใช่ PENDING
 *   2. มีแถวใน tb_budget_request_approvals ของรอบ current_round ที่
 *      step_type = 'TREASURER_CHECK' และ decision = 'APPROVED'
 */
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

export function parseCommitteePosition(
  raw: string | null | undefined,
): CommitteePosition | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return VALID_POSITIONS.has(trimmed) ? (trimmed as CommitteePosition) : null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseApprovalActionPayload(
  raw: unknown,
):
  | { readonly ok: true; readonly data: BudgetApprovalActionInput }
  | { readonly ok: false; readonly message: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
  }

  const action = raw.action;

  if (action === "treasurer_verify") {
    const note =
      typeof raw.treasurerNote === "string" ? raw.treasurerNote.trim() : "";
    if (note.length > MAX_TREASURER_NOTE_LENGTH) {
      return {
        ok: false,
        message: `หมายเหตุการตรวจงบต้องไม่เกิน ${MAX_TREASURER_NOTE_LENGTH} ตัวอักษร`,
      };
    }
    return {
      ok: true,
      data: {
        action: "treasurer_verify",
        treasurerNote: note || null,
      },
    };
  }

  if (action === "president_approve") {
    // รองรับทั้ง array coApproverIds (เลือกได้กี่คนก็ได้) และ coApproverId เดี่ยว (backward compatible)
    const normalizedIds: string[] = [];
    if (Array.isArray(raw.coApproverIds)) {
      for (const entry of raw.coApproverIds) {
        if (typeof entry === "string" && entry.trim() !== "") {
          normalizedIds.push(entry.trim());
        }
      }
    }
    const rawCoApproverId =
      typeof raw.coApproverId === "string" ? raw.coApproverId.trim() : "";
    if (rawCoApproverId && normalizedIds.length === 0) {
      normalizedIds.push(rawCoApproverId);
    }
    const uniqueCoApproverIds = Array.from(new Set(normalizedIds));

    const rawResolutionRef =
      typeof raw.resolutionRef === "string" ? raw.resolutionRef.trim() : "";
    const rawDocsUrl =
      typeof raw.approvalDocsUrl === "string" ? raw.approvalDocsUrl.trim() : "";

    if (rawResolutionRef.length > MAX_RESOLUTION_REF_LENGTH) {
      return {
        ok: false,
        message: `เลขอ้างอิงมติต้องไม่เกิน ${MAX_RESOLUTION_REF_LENGTH} ตัวอักษร`,
      };
    }
    if (rawDocsUrl !== "" && !isSafeUploadPath("budgets", rawDocsUrl)) {
      return { ok: false, message: "พาธไฟล์เอกสารประกอบการอนุมัติไม่ถูกต้อง" };
    }

    return {
      ok: true,
      data: {
        action: "president_approve",
        coApproverIds: uniqueCoApproverIds.length > 0 ? uniqueCoApproverIds : null,
        coApproverId: uniqueCoApproverIds[0] ?? null,
        resolutionRef: rawResolutionRef || null,
        approvalDocsUrl: rawDocsUrl || null,
      },
    };
  }

  if (action === "co_approve") {
    const rawDocsUrl =
      typeof raw.approvalDocsUrl === "string" ? raw.approvalDocsUrl.trim() : "";
    if (rawDocsUrl !== "" && !isSafeUploadPath("budgets", rawDocsUrl)) {
      return { ok: false, message: "พาธไฟล์เอกสารประกอบการอนุมัติไม่ถูกต้อง" };
    }
    return {
      ok: true,
      data: {
        action: "co_approve",
        approvalDocsUrl: rawDocsUrl || null,
      },
    };
  }

  if (action === "reject") {
    const reason =
      typeof raw.rejectionReason === "string" ? raw.rejectionReason.trim() : "";
    if (reason.length < MIN_REJECTION_REASON_LENGTH) {
      return {
        ok: false,
        message: `กรุณาระบุเหตุผลที่ไม่อนุมัติ/ตีกลับอย่างน้อย ${MIN_REJECTION_REASON_LENGTH} ตัวอักษร`,
      };
    }
    if (reason.length > MAX_REJECTION_REASON_LENGTH) {
      return {
        ok: false,
        message: `เหตุผลที่ไม่อนุมัติต้องไม่เกิน ${MAX_REJECTION_REASON_LENGTH} ตัวอักษร`,
      };
    }
    return {
      ok: true,
      data: {
        action: "reject",
        rejectionReason: reason,
      },
    };
  }

  return { ok: false, message: "คำสั่งดำเนินการไม่ถูกต้อง" };
}

/** ตรวจสอบสิทธิ์บัญชีคณะกรรมการจาก DB จริงทุกครั้ง (role = admin, status = true) */
export async function resolveCommitteeActor(
  userId: string,
): Promise<CommitteeActorDTO | null> {
  const [user] = await db
    .select({
      user_id: tb_users.user_id,
      full_name: tb_users.full_name,
      role: tb_users.role,
      status: tb_users.status,
      committee_position: tb_users.committee_position,
    })
    .from(tb_users)
    .where(eq(tb_users.user_id, userId))
    .limit(1);

  if (!user || user.role !== "admin" || !user.status) {
    return null;
  }

  return {
    userId: user.user_id,
    fullName: user.full_name,
    position: parseCommitteePosition(user.committee_position),
  };
}

/** ดึงรายชื่อคณะกรรมการที่เปิดใช้งานและมีตำแหน่ง สำหรับให้ประธานเลือกเป็นผู้ร่วมอนุมัติระดับ 3 */
async function listEligibleCoApprovers(
  excludeUserIds: readonly string[],
): Promise<readonly EligibleCoApproverDTO[]> {
  const conditions = [
    eq(tb_users.role, "admin"),
    eq(tb_users.status, true),
    isNotNull(tb_users.committee_position),
  ];

  if (excludeUserIds.length > 0) {
    conditions.push(notInArray(tb_users.user_id, [...excludeUserIds]));
  }

  const rows = await db
    .select({
      user_id: tb_users.user_id,
      full_name: tb_users.full_name,
      committee_position: tb_users.committee_position,
    })
    .from(tb_users)
    .where(and(...conditions))
    .orderBy(asc(tb_users.full_name));

  const result: EligibleCoApproverDTO[] = [];
  for (const row of rows) {
    const position = parseCommitteePosition(row.committee_position);
    if (position) {
      result.push({
        userId: row.user_id,
        fullName: row.full_name,
        position,
      });
    }
  }
  return result;
}

/**
 * คำนวณสุขภาพงบประมาณประจำปี:
 * - remainingAmount: ยอดคงเหลือจริงในบัญชี (หักเมื่อบันทึกยอดจ่ายจริงเท่านั้น)
 * - committedPendingDisbursement: ยอดผูกพันที่อนุมัติหรือรอลงนามร่วมแล้วแต่ยังไม่จ่ายจริง
 * - effectiveAvailableAmount: ยอดงบใช้ได้สุทธิสำหรับตรวจก่อนเสนอ/อนุมัติ
 */
async function computeBudgetApprovalHealth(
  budgetId?: number,
): Promise<BudgetApprovalHealthDTO | null> {
  const [budgetRow] = await (budgetId
    ? db
        .select({
          budget_id: tb_budgets.budget_id,
          year: tb_budgets.year,
          allocated_amount: tb_budgets.allocated_amount,
          remaining_amout: tb_budgets.remaining_amout,
        })
        .from(tb_budgets)
        .where(eq(tb_budgets.budget_id, budgetId))
        .limit(1)
    : db
        .select({
          budget_id: tb_budgets.budget_id,
          year: tb_budgets.year,
          allocated_amount: tb_budgets.allocated_amount,
          remaining_amout: tb_budgets.remaining_amout,
        })
        .from(tb_budgets)
        .where(eq(tb_budgets.status, true))
        .orderBy(desc(tb_budgets.budget_id))
        .limit(1));

  if (!budgetRow) return null;

  const [trancheAgg, committedAgg] = await Promise.all([
    db
      .select({
        count: sql<number>`COUNT(*)`,
      })
      .from(tb_budgets_detail)
      .where(eq(tb_budgets_detail.budget_id, budgetRow.budget_id)),
    db
      .select({
        total: sql<number>`COALESCE(SUM(${tb_budget_requests.total_estimated_amount}), 0)`,
      })
      .from(tb_budget_requests)
      .where(
        and(
          eq(tb_budget_requests.budget_id, budgetRow.budget_id),
          inArray(tb_budget_requests.status, [
            "APPROVED",
            "PENDING_CO_APPROVAL",
          ]),
          sql`${tb_budget_requests.actual_paid_amount} IS NULL`,
        ),
      ),
  ]);

  const allocatedAmount = roundCurrency(Number(budgetRow.allocated_amount ?? 0));
  const remainingAmount = roundCurrency(Number(budgetRow.remaining_amout ?? 0));
  const committedPendingDisbursement = roundCurrency(
    Number(committedAgg[0]?.total ?? 0),
  );
  const effectiveAvailableAmount = roundCurrency(
    remainingAmount - committedPendingDisbursement,
  );
  const usedDisbursedAmount = Math.max(
    0,
    roundCurrency(allocatedAmount - remainingAmount),
  );

  return {
    budgetId: budgetRow.budget_id,
    fiscalYear: budgetRow.year,
    allocatedAmount,
    remainingAmount,
    committedPendingDisbursement,
    effectiveAvailableAmount,
    usedDisbursedAmount,
    trancheCount: Number(trancheAgg[0]?.count ?? 0),
  };
}

interface RawApprovalRequestRow {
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

const APPROVAL_SELECT_COLUMNS = {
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

/**
 * เติมข้อมูลรายการสิ่งของย่อย, งานซ่อมที่เชื่อมโยง, และประวัติการอนุมัติทั้งหมดจาก tb_budget_request_approvals
 */
async function hydrateApprovalItems(
  rows: readonly RawApprovalRequestRow[],
): Promise<readonly BudgetApprovalItemDTO[]> {
  if (rows.length === 0) return [];

  const requestIds = rows.map((row) => row.request_id);

  const [itemRows, repairRows, approvalLogRows] = await Promise.all([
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
        title: tb_repairs.title,
        facility_name: tb_facilties.facility_name,
        completion_docs_url: tb_repairs.completion_docs_url,
      })
      .from(tb_repairs)
      .innerJoin(
        tb_facilties,
        eq(tb_repairs.facility_id, tb_facilties.facility_id),
      )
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
  for (const row of rows) {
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
  for (const item of itemRows) {
    const list = itemsByRequest.get(item.request_id) ?? [];
    list.push({
      itemId: item.item_id,
      requestId: item.request_id,
      itemName: item.item_name,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unit_price ?? 0),
      totalPrice: Number(item.total_price ?? 0),
    });
    itemsByRequest.set(item.request_id, list);
  }

  const repairByRequest = new Map<
    number,
    {
      readonly repairId: number;
      readonly title: string;
      readonly facilityName: string;
      readonly completionDocsUrl: string | null;
    }
  >();
  for (const rep of repairRows) {
    if (rep.budget_request_id !== null) {
      repairByRequest.set(rep.budget_request_id, {
        repairId: rep.repair_id,
        title: rep.title,
        facilityName: rep.facility_name,
        completionDocsUrl: rep.completion_docs_url,
      });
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

  return rows.map((row) => {
    const repair = repairByRequest.get(row.request_id) ?? null;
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
      linkedRepairId: repair?.repairId ?? null,
      linkedRepairTitle: repair?.title ?? null,
      linkedFacilityName: repair?.facilityName ?? null,
      linkedRepairCompletionDocsUrl: repair?.completionDocsUrl ?? null,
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

function buildSummary(
  actor: CommitteeActorDTO,
  items: readonly BudgetApprovalItemDTO[],
  nowMs: number,
): BudgetApprovalSummaryDTO {
  let pendingTreasurer = 0;
  let tier1SlaUrgent = 0;
  let pendingPresident = 0;
  let pendingCoApproval = 0;
  let assignedToMeCoApproval = 0;
  let approved = 0;
  let rejected = 0;
  let awaitingReceipt = 0;
  let overdueReceipt = 0;
  let approvedTotalAmount = 0;
  let pendingActionAmount = 0;

  for (const item of items) {
    if (item.status === "PENDING") {
      pendingTreasurer += 1;
      if (actor.position === "เหรัญญิก") {
        pendingActionAmount = roundCurrency(
          pendingActionAmount + item.totalEstimatedAmount,
        );
      }
      const tier = getApprovalTierByAmount(item.totalEstimatedAmount);
      if (tier.tier === 1) {
        const sla = getTier1SlaStatus(item.createdAt, nowMs);
        if (sla.isUrgent) {
          tier1SlaUrgent += 1;
        }
      }
    } else if (item.status === "TREASURER_VERIFIED") {
      pendingPresident += 1;
      if (actor.position === "ประธาน") {
        pendingActionAmount = roundCurrency(
          pendingActionAmount + item.totalEstimatedAmount,
        );
      }
    } else if (item.status === "PENDING_CO_APPROVAL") {
      pendingCoApproval += 1;
      const assignedPendingToMe = item.coApprovers.some(
        (c) => c.decision === "PENDING" && c.assignedUserId === actor.userId,
      );
      if (assignedPendingToMe) {
        assignedToMeCoApproval += 1;
        pendingActionAmount = roundCurrency(
          pendingActionAmount + item.totalEstimatedAmount,
        );
      }
    } else if (item.status === "APPROVED") {
      approved += 1;
      approvedTotalAmount = roundCurrency(
        approvedTotalAmount + item.totalEstimatedAmount,
      );
      const hasEvidence = Boolean(
        item.docsUrl || item.linkedRepairCompletionDocsUrl,
      );
      if (!hasEvidence) {
        awaitingReceipt += 1;
        const receiptStatus = getReceiptDeadlineStatus(
          item.approvedDate,
          false,
          nowMs,
        );
        if (receiptStatus.state === "overdue") {
          overdueReceipt += 1;
        }
      }
    } else if (item.status === "REJECTED") {
      rejected += 1;
    }
  }

  return {
    totalVisible: items.length,
    pendingTreasurer,
    tier1SlaUrgent,
    pendingPresident,
    pendingCoApproval,
    assignedToMeCoApproval,
    approved,
    rejected,
    awaitingReceipt,
    overdueReceipt,
    approvedTotalAmount,
    pendingActionAmount,
  };
}

/**
 * ดึงคิวอนุมัติงบประมาณทั้งหมดตามสิทธิ์ตำแหน่ง
 * บังคับด่านกั้นเหรัญญิกระดับ SQL ผ่าน EXISTS ในตาราง tb_budget_request_approvals
 */
export async function listBudgetApprovalsForCommittee(
  userId: string,
): Promise<ServiceResult<BudgetApprovalWorkspaceDTO>> {
  const actor = await resolveCommitteeActor(userId);
  if (!actor) {
    return {
      ok: false,
      status: 403,
      message: "บัญชีนี้ไม่มีสิทธิ์เข้าถึงระบบอนุมัติงบประมาณ",
    };
  }

  const isTreasurer = actor.position === "เหรัญญิก";

  const baseQuery = db
    .select(APPROVAL_SELECT_COLUMNS)
    .from(tb_budget_requests)
    .innerJoin(
      tb_budgets,
      eq(tb_budget_requests.budget_id, tb_budgets.budget_id),
    )
    .innerJoin(tb_users, eq(tb_budget_requests.requester_id, tb_users.user_id));

  const rowsPromise = isTreasurer
    ? baseQuery.orderBy(desc(tb_budget_requests.created_at))
    : baseQuery
        .where(buildTreasurerPassedSqlCondition())
        .orderBy(desc(tb_budget_requests.created_at));

  const [budgetHealth, rows, eligibleCoApprovers] = await Promise.all([
    computeBudgetApprovalHealth(),
    rowsPromise,
    listEligibleCoApprovers([actor.userId]),
  ]);

  const nowMs = Date.now();
  const items = await hydrateApprovalItems(rows);
  const summary = buildSummary(actor, items, nowMs);

  return {
    ok: true,
    data: {
      serverTimeMs: nowMs,
      actor,
      budgetHealth,
      summary,
      eligibleCoApprovers,
      items,
    },
  };
}

/**
 * ดึงรายละเอียดคำขออนุมัติงบประมาณ 1 รายการพร้อม Audit Trail ครบทุกรอบ
 * คืน 404 ทันทีหากผู้เรียกไม่ใช่เหรัญญิกและรอบปัจจุบันยังไม่ผ่านการตรวจงบจากเหรัญญิก
 */
export async function getBudgetApprovalDetailForCommittee(
  userId: string,
  requestId: number,
): Promise<ServiceResult<BudgetApprovalDetailDTO>> {
  const actor = await resolveCommitteeActor(userId);
  if (!actor) {
    return {
      ok: false,
      status: 403,
      message: "บัญชีนี้ไม่มีสิทธิ์เข้าถึงระบบอนุมัติงบประมาณ",
    };
  }

  const isTreasurer = actor.position === "เหรัญญิก";

  const whereClause = isTreasurer
    ? eq(tb_budget_requests.request_id, requestId)
    : and(
        eq(tb_budget_requests.request_id, requestId),
        buildTreasurerPassedSqlCondition(),
      );

  const rows = await db
    .select(APPROVAL_SELECT_COLUMNS)
    .from(tb_budget_requests)
    .innerJoin(
      tb_budgets,
      eq(tb_budget_requests.budget_id, tb_budgets.budget_id),
    )
    .innerJoin(tb_users, eq(tb_budget_requests.requester_id, tb_users.user_id))
    .where(whereClause)
    .limit(1);

  if (rows.length === 0) {
    return { ok: false, status: 404, message: "ไม่พบคำขอเบิกงบประมาณนี้" };
  }

  const hydrated = await hydrateApprovalItems(rows);
  const request = hydrated[0];
  if (!request) {
    return { ok: false, status: 404, message: "ไม่พบคำขอเบิกงบประมาณนี้" };
  }

  const excludeIds = new Set<string>([actor.userId]);
  if (request.treasurerCheckedBy) {
    excludeIds.add(request.treasurerCheckedBy);
  }

  const [budgetHealth, otherCommittedAgg, eligibleCoApprovers] =
    await Promise.all([
      computeBudgetApprovalHealth(request.budgetId),
      db
        .select({
          total: sql<number>`COALESCE(SUM(${tb_budget_requests.total_estimated_amount}), 0)`,
        })
        .from(tb_budget_requests)
        .where(
          and(
            eq(tb_budget_requests.budget_id, request.budgetId),
            ne(tb_budget_requests.request_id, request.requestId),
            inArray(tb_budget_requests.status, [
              "APPROVED",
              "PENDING_CO_APPROVAL",
            ]),
            sql`${tb_budget_requests.actual_paid_amount} IS NULL`,
          ),
        ),
      listEligibleCoApprovers(Array.from(excludeIds)),
    ]);

  const otherCommittedAmount = roundCurrency(
    Number(otherCommittedAgg[0]?.total ?? 0),
  );
  const remainingAmount = budgetHealth?.remainingAmount ?? 0;
  const effectiveAvailableForRequest = roundCurrency(
    remainingAmount - otherCommittedAmount,
  );

  return {
    ok: true,
    data: {
      serverTimeMs: Date.now(),
      actor,
      budgetHealth,
      otherCommittedAmount,
      effectiveAvailableForRequest,
      eligibleCoApprovers,
      request,
    },
  };
}

/**
 * ดำเนินการตรวจงบ / อนุมัติ / มอบหมายผู้ร่วมอนุมัติหลายคน / ลงนามร่วม / ตีกลับ
 * บันทึกทุกขั้นตอนลงตาราง tb_budget_request_approvals ภายใน db.transaction เดียว
 */
export async function executeBudgetApprovalAction(
  userId: string,
  requestId: number,
  rawBody: unknown,
): Promise<ServiceResult<BudgetApprovalDetailDTO>> {
  const actor = await resolveCommitteeActor(userId);
  if (!actor) {
    return {
      ok: false,
      status: 403,
      message: "บัญชีนี้ไม่มีสิทธิ์ดำเนินการอนุมัติงบประมาณ",
    };
  }

  if (!actor.position) {
    return {
      ok: false,
      status: 403,
      message:
        "บัญชีของคุณยังไม่ได้ระบุตำแหน่งคณะกรรมการ กรุณากำหนดตำแหน่งที่หน้าจัดการคณะกรรมการก่อนดำเนินการ",
    };
  }

  const parsed = parseApprovalActionPayload(rawBody);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  const payload = parsed.data;
  const now = new Date();

  const txResult = await db.transaction(
    async (
      tx,
    ): Promise<
      | { readonly ok: true }
      | { readonly ok: false; readonly status: number; readonly message: string }
    > => {
      const [row] = await tx
        .select({
          request_id: tb_budget_requests.request_id,
          budget_id: tb_budget_requests.budget_id,
          total_estimated_amount: tb_budget_requests.total_estimated_amount,
          status: tb_budget_requests.status,
          current_round: tb_budget_requests.current_round,
          approved_by: tb_budget_requests.approved_by,
          approval_docs_url: tb_budget_requests.approval_docs_url,
        })
        .from(tb_budget_requests)
        .where(eq(tb_budget_requests.request_id, requestId))
        .limit(1);

      if (!row) {
        return { ok: false, status: 404, message: "ไม่พบคำขอเบิกงบประมาณนี้" };
      }

      const currentStatus = normalizeBudgetStatus(row.status);
      const roundNo = row.current_round;

      const roundLogs = await tx
        .select({
          approval_id: tb_budget_request_approvals.approval_id,
          step_type: tb_budget_request_approvals.step_type,
          assigned_user_id: tb_budget_request_approvals.assigned_user_id,
          acted_by: tb_budget_request_approvals.acted_by,
          decision: tb_budget_request_approvals.decision,
        })
        .from(tb_budget_request_approvals)
        .where(
          and(
            eq(tb_budget_request_approvals.request_id, requestId),
            eq(tb_budget_request_approvals.round_no, roundNo),
          ),
        );

      const treasurerApprovedRow =
        roundLogs.find(
          (l) =>
            l.step_type === "TREASURER_CHECK" && l.decision === "APPROVED",
        ) ?? null;

      const isPreTreasurer =
        currentStatus === "PENDING" || treasurerApprovedRow === null;

      // ด่านกั้นเหรัญญิก: ห้ามผู้ที่ไม่ใช่เหรัญญิกเข้าถึงหรือดำเนินการกับรายการที่ยังไม่ผ่านเหรัญญิกในรอบปัจจุบัน
      if (isPreTreasurer && actor.position !== "เหรัญญิก") {
        return { ok: false, status: 404, message: "ไม่พบคำขอเบิกงบประมาณนี้" };
      }

      const requestAmount = roundCurrency(
        Number(row.total_estimated_amount ?? 0),
      );
      const tier = getApprovalTierByAmount(requestAmount);

      const checkAvailableBudget = async (): Promise<
        | { readonly ok: true }
        | { readonly ok: false; readonly status: number; readonly message: string }
      > => {
        const [budgetRow] = await tx
          .select({
            remaining_amout: tb_budgets.remaining_amout,
          })
          .from(tb_budgets)
          .where(eq(tb_budgets.budget_id, row.budget_id))
          .limit(1);

        if (!budgetRow) {
          return {
            ok: false,
            status: 400,
            message: "ไม่พบข้อมูลงบประมาณประจำปีที่ผูกกับคำขอนี้",
          };
        }

        const [otherCommittedAgg] = await tx
          .select({
            total: sql<number>`COALESCE(SUM(${tb_budget_requests.total_estimated_amount}), 0)`,
          })
          .from(tb_budget_requests)
          .where(
            and(
              eq(tb_budget_requests.budget_id, row.budget_id),
              ne(tb_budget_requests.request_id, row.request_id),
              inArray(tb_budget_requests.status, [
                "APPROVED",
                "PENDING_CO_APPROVAL",
              ]),
              sql`${tb_budget_requests.actual_paid_amount} IS NULL`,
            ),
          );

        const remainingAmount = roundCurrency(
          Number(budgetRow.remaining_amout ?? 0),
        );
        const otherCommitted = roundCurrency(
          Number(otherCommittedAgg?.total ?? 0),
        );
        const effectiveAvailable = roundCurrency(
          remainingAmount - otherCommitted,
        );

        if (requestAmount > effectiveAvailable) {
          return {
            ok: false,
            status: 409,
            message:
              "ยอดคำขอเกินงบประมาณใช้ได้สุทธิ (หลังหักยอดผูกพันที่อนุมัติแล้วรอเบิกจ่าย) ไม่สามารถเสนอเรื่องหรืออนุมัติได้",
          };
        }
        return { ok: true };
      };

      const syncLinkedRepair = async (
        nextRepairStatus: "IN_PROGRESS" | "REPORTED",
      ) => {
        await tx
          .update(tb_repairs)
          .set({ status: nextRepairStatus })
          .where(
            and(
              eq(tb_repairs.budget_request_id, requestId),
              ne(tb_repairs.status, "COMPLETED"),
            ),
          );
      };

      // --- ขั้นที่ 1: เหรัญญิกตรวจงบและเสนอเรื่อง ---
      if (payload.action === "treasurer_verify") {
        if (actor.position !== "เหรัญญิก") {
          return {
            ok: false,
            status: 403,
            message: "เฉพาะเหรัญญิกเท่านั้นที่สามารถตรวจงบและเสนอเรื่องได้",
          };
        }
        if (currentStatus !== "PENDING") {
          return {
            ok: false,
            status: 409,
            message: "คำขอนี้ไม่อยู่ในสถานะรอเหรัญญิกตรวจงบแล้ว",
          };
        }

        const budgetCheck = await checkAvailableBudget();
        if (!budgetCheck.ok) return budgetCheck;

        await tx.insert(tb_budget_request_approvals).values({
          request_id: requestId,
          round_no: roundNo,
          step_type: "TREASURER_CHECK",
          step_order: 1,
          assigned_user_id: actor.userId,
          acted_by: actor.userId,
          decision: "APPROVED",
          note: payload.treasurerNote ?? null,
          acted_at: now,
        });

        await tx
          .update(tb_budget_requests)
          .set({ status: "TREASURER_VERIFIED" })
          .where(eq(tb_budget_requests.request_id, requestId));

        return { ok: true };
      }

      // --- ขั้นที่ 2: ประธานชมรมพิจารณาอนุมัติตามเกณฑ์ข้อ 11 ---
      if (payload.action === "president_approve") {
        if (actor.position !== "ประธาน") {
          return {
            ok: false,
            status: 403,
            message: "เฉพาะประธานชมรมเท่านั้นที่สามารถพิจารณาอนุมัติในขั้นนี้ได้",
          };
        }
        if (
          currentStatus !== "TREASURER_VERIFIED" ||
          treasurerApprovedRow === null
        ) {
          return {
            ok: false,
            status: 409,
            message:
              "คำขอนี้ยังไม่ผ่านการตรวจงบจากเหรัญญิกหรือถูกดำเนินการไปแล้ว",
          };
        }

        const budgetCheck = await checkAvailableBudget();
        if (!budgetCheck.ok) return budgetCheck;

        const nextDocsUrl = payload.approvalDocsUrl ?? row.approval_docs_url;
        const treasurerUserId = treasurerApprovedRow.acted_by;

        // ระดับ 3 (2,001 - 5,000 บาท): ประธานลงนาม + มอบหมายผู้ร่วมอนุมัติ (1 คนขึ้นไป)
        if (tier.requiresCoApprover) {
          const requestedIds = payload.coApproverIds ?? [];
          if (requestedIds.length === 0) {
            return {
              ok: false,
              status: 400,
              message:
                "วงเงิน 2,001 – 5,000 บาท (ระดับที่ 3) ต้องเลือกกรรมการผู้ร่วมอนุมัติอย่างน้อย 1 คน",
            };
          }
          if (requestedIds.includes(actor.userId)) {
            return {
              ok: false,
              status: 400,
              message: "ไม่สามารถเลือกตนเองเป็นผู้ร่วมอนุมัติได้",
            };
          }
          if (treasurerUserId && requestedIds.includes(treasurerUserId)) {
            return {
              ok: false,
              status: 400,
              message:
                "ไม่สามารถเลือกเหรัญญิกผู้ตรวจงบรายการนี้เป็นผู้ร่วมอนุมัติได้",
            };
          }

          const validCoApprovers = await tx
            .select({
              user_id: tb_users.user_id,
              role: tb_users.role,
              status: tb_users.status,
              committee_position: tb_users.committee_position,
            })
            .from(tb_users)
            .where(inArray(tb_users.user_id, [...requestedIds]));

          const eligibleSet = new Set(
            validCoApprovers
              .filter(
                (u) =>
                  u.role === "admin" &&
                  u.status &&
                  parseCommitteePosition(u.committee_position) !== null,
              )
              .map((u) => u.user_id),
          );

          if (eligibleSet.size !== requestedIds.length) {
            return {
              ok: false,
              status: 400,
              message:
                "มีรายชื่อกรรมการผู้ร่วมอนุมัติบางคนไม่พร้อมใช้งานในระบบ กรุณาตรวจสอบอีกครั้ง",
            };
          }

          // บันทึกแถวประธานลงนาม (APPROVED) + แถวผู้ร่วมอนุมัติทุกคนที่เลือก (PENDING)
          await tx.insert(tb_budget_request_approvals).values([
            {
              request_id: requestId,
              round_no: roundNo,
              step_type: "PRESIDENT_APPROVE",
              step_order: 2,
              assigned_user_id: actor.userId,
              acted_by: actor.userId,
              decision: "APPROVED",
              note: null,
              acted_at: now,
            },
            ...requestedIds.map((coId, index) => ({
              request_id: requestId,
              round_no: roundNo,
              step_type: "CO_APPROVER",
              step_order: 3 + index,
              assigned_user_id: coId,
              acted_by: null,
              decision: "PENDING",
              note: null,
              acted_at: null,
            })),
          ]);

          await tx
            .update(tb_budget_requests)
            .set({
              status: "PENDING_CO_APPROVAL",
              approved_by: actor.userId,
              approval_docs_url: nextDocsUrl,
            })
            .where(eq(tb_budget_requests.request_id, requestId));

          return { ok: true };
        }

        // ระดับ 4 (> 5,000 บาท): บังคับกรอกเลขอ้างอิงมติ (resolution_ref)
        if (tier.requiresResolutionRef) {
          const ref = payload.resolutionRef?.trim() ?? "";
          if (ref.length < MIN_RESOLUTION_REF_LENGTH) {
            return {
              ok: false,
              status: 400,
              message:
                "วงเงินมากกว่า 5,000 บาท (ระดับที่ 4) ต้องกรอกเลขอ้างอิงมติคณะกรรมการบริหาร (resolution_ref)",
            };
          }

          await tx.insert(tb_budget_request_approvals).values({
            request_id: requestId,
            round_no: roundNo,
            step_type: "PRESIDENT_APPROVE",
            step_order: 2,
            assigned_user_id: actor.userId,
            acted_by: actor.userId,
            decision: "APPROVED",
            note: `อ้างอิงมติ: ${ref}`,
            acted_at: now,
          });

          await tx
            .update(tb_budget_requests)
            .set({
              status: "APPROVED",
              approved_by: actor.userId,
              approved_date: now,
              resolution_ref: ref,
              approval_docs_url: nextDocsUrl,
            })
            .where(eq(tb_budget_requests.request_id, requestId));

          await syncLinkedRepair("IN_PROGRESS");
          return { ok: true };
        }

        // ระดับ 1 & 2 (ไม่เกิน 2,000 บาท): ประธานอนุมัติได้ทันทีหลังเหรัญญิกตรวจงบ
        await tx.insert(tb_budget_request_approvals).values({
          request_id: requestId,
          round_no: roundNo,
          step_type: "PRESIDENT_APPROVE",
          step_order: 2,
          assigned_user_id: actor.userId,
          acted_by: actor.userId,
          decision: "APPROVED",
          note: null,
          acted_at: now,
        });

        await tx
          .update(tb_budget_requests)
          .set({
            status: "APPROVED",
            approved_by: actor.userId,
            approved_date: now,
            approval_docs_url: nextDocsUrl,
          })
          .where(eq(tb_budget_requests.request_id, requestId));

        await syncLinkedRepair("IN_PROGRESS");
        return { ok: true };
      }

      // --- ขั้นที่ 3: กรรมการที่ได้รับมอบหมายร่วมลงนาม (ระดับ 3 รองรับกี่คนก็ได้) ---
      if (payload.action === "co_approve") {
        if (
          currentStatus !== "PENDING_CO_APPROVAL" ||
          treasurerApprovedRow === null
        ) {
          return {
            ok: false,
            status: 409,
            message: "คำขอนี้ไม่อยู่ในสถานะรอลงนามร่วมอนุมัติ",
          };
        }

        const myPendingRow =
          roundLogs.find(
            (l) =>
              l.step_type === "CO_APPROVER" &&
              l.decision === "PENDING" &&
              l.assigned_user_id === actor.userId,
          ) ?? null;

        if (!myPendingRow) {
          return {
            ok: false,
            status: 403,
            message:
              "คุณไม่ได้เป็นผู้ร่วมอนุมัติที่รอลงนามสำหรับคำขอรายการนี้",
          };
        }

        const presidentRow = roundLogs.find(
          (l) =>
            l.step_type === "PRESIDENT_APPROVE" && l.decision === "APPROVED",
        );
        if (
          actor.userId === presidentRow?.acted_by ||
          actor.userId === treasurerApprovedRow.acted_by
        ) {
          return {
            ok: false,
            status: 403,
            message:
              "ผู้ร่วมอนุมัติต้องเป็นกรรมการคนละคนกับประธานและเหรัญญิกผู้ตรวจงบ",
          };
        }

        const budgetCheck = await checkAvailableBudget();
        if (!budgetCheck.ok) return budgetCheck;

        await tx
          .update(tb_budget_request_approvals)
          .set({
            decision: "APPROVED",
            acted_by: actor.userId,
            acted_at: now,
          })
          .where(
            eq(tb_budget_request_approvals.approval_id, myPendingRow.approval_id),
          );

        const nextDocsUrl = payload.approvalDocsUrl ?? row.approval_docs_url;

        // ตรวจว่ายังมีผู้ร่วมอนุมัติคนอื่นที่ยัง PENDING ในรอบนี้เหลืออยู่หรือไม่
        const [remainingAgg] = await tx
          .select({ count: sql<number>`COUNT(*)` })
          .from(tb_budget_request_approvals)
          .where(
            and(
              eq(tb_budget_request_approvals.request_id, requestId),
              eq(tb_budget_request_approvals.round_no, roundNo),
              eq(tb_budget_request_approvals.step_type, "CO_APPROVER"),
              eq(tb_budget_request_approvals.decision, "PENDING"),
            ),
          );

        const remainingPending = Number(remainingAgg?.count ?? 0);

        if (remainingPending === 0) {
          await tx
            .update(tb_budget_requests)
            .set({
              status: "APPROVED",
              approved_date: now,
              approval_docs_url: nextDocsUrl,
            })
            .where(eq(tb_budget_requests.request_id, requestId));
          await syncLinkedRepair("IN_PROGRESS");
        } else if (payload.approvalDocsUrl) {
          await tx
            .update(tb_budget_requests)
            .set({ approval_docs_url: nextDocsUrl })
            .where(eq(tb_budget_requests.request_id, requestId));
        }

        return { ok: true };
      }

      // --- การตีกลับ / ไม่อนุมัติ ---
      if (payload.action === "reject") {
        if (currentStatus === "PENDING" && actor.position === "เหรัญญิก") {
          await tx.insert(tb_budget_request_approvals).values({
            request_id: requestId,
            round_no: roundNo,
            step_type: "TREASURER_CHECK",
            step_order: 1,
            assigned_user_id: actor.userId,
            acted_by: actor.userId,
            decision: "REJECTED",
            note: payload.rejectionReason,
            acted_at: now,
          });
        } else if (
          currentStatus === "TREASURER_VERIFIED" &&
          treasurerApprovedRow !== null &&
          actor.position === "ประธาน"
        ) {
          await tx.insert(tb_budget_request_approvals).values({
            request_id: requestId,
            round_no: roundNo,
            step_type: "PRESIDENT_APPROVE",
            step_order: 2,
            assigned_user_id: actor.userId,
            acted_by: actor.userId,
            decision: "REJECTED",
            note: payload.rejectionReason,
            acted_at: now,
          });
        } else if (
          currentStatus === "PENDING_CO_APPROVAL" &&
          treasurerApprovedRow !== null
        ) {
          const myPendingRow =
            roundLogs.find(
              (l) =>
                l.step_type === "CO_APPROVER" &&
                l.decision === "PENDING" &&
                l.assigned_user_id === actor.userId,
            ) ?? null;
          if (!myPendingRow) {
            return {
              ok: false,
              status: 403,
              message: "คุณไม่มีสิทธิ์ตีกลับหรือไม่อนุมัติคำขอในขั้นตอนนี้",
            };
          }
          await tx
            .update(tb_budget_request_approvals)
            .set({
              decision: "REJECTED",
              acted_by: actor.userId,
              note: payload.rejectionReason,
              acted_at: now,
            })
            .where(
              eq(
                tb_budget_request_approvals.approval_id,
                myPendingRow.approval_id,
              ),
            );
        } else {
          return {
            ok: false,
            status: 403,
            message: "คุณไม่มีสิทธิ์ตีกลับหรือไม่อนุมัติคำขอในขั้นตอนนี้",
          };
        }

        await tx
          .update(tb_budget_requests)
          .set({ status: "REJECTED" })
          .where(eq(tb_budget_requests.request_id, requestId));

        await syncLinkedRepair("REPORTED");
        return { ok: true };
      }

      return { ok: false, status: 400, message: "คำสั่งดำเนินการไม่ถูกต้อง" };
    },
  );

  if (!txResult.ok) {
    return txResult;
  }

  return getBudgetApprovalDetailForCommittee(userId, requestId);
}

/**
 * นับจำนวนคำขอที่รอให้กรรมการคนนี้ดำเนินการ สำหรับแสดง badge บน Sidebar
 */
export async function countAdminActionableBudgetApprovals(
  userId: string,
): Promise<number> {
  const actor = await resolveCommitteeActor(userId);
  if (!actor || !actor.position) return 0;

  if (actor.position === "เหรัญญิก") {
    const [res] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(tb_budget_requests)
      .where(eq(tb_budget_requests.status, "PENDING"));
    return Number(res?.count ?? 0);
  }

  if (actor.position === "ประธาน") {
    const [res] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(tb_budget_requests)
      .where(
        and(
          eq(tb_budget_requests.status, "TREASURER_VERIFIED"),
          buildTreasurerPassedSqlCondition(),
        ),
      );
    return Number(res?.count ?? 0);
  }

  const [res] = await db
    .select({
      count: sql<number>`COUNT(DISTINCT ${tb_budget_requests.request_id})`,
    })
    .from(tb_budget_requests)
    .innerJoin(
      tb_budget_request_approvals,
      and(
        eq(
          tb_budget_request_approvals.request_id,
          tb_budget_requests.request_id,
        ),
        eq(
          tb_budget_request_approvals.round_no,
          tb_budget_requests.current_round,
        ),
        eq(tb_budget_request_approvals.step_type, "CO_APPROVER"),
        eq(tb_budget_request_approvals.decision, "PENDING"),
        eq(tb_budget_request_approvals.assigned_user_id, actor.userId),
      ),
    )
    .where(
      and(
        eq(tb_budget_requests.status, "PENDING_CO_APPROVAL"),
        buildTreasurerPassedSqlCondition(),
      ),
    );
  return Number(res?.count ?? 0);
}
