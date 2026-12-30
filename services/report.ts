import "server-only";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { tb_budgets } from "@/db/schema/budgets";
import { tb_facilties } from "@/db/schema/facilities";
import { tb_budget_requests, tb_repairs } from "@/db/schema/report";
import { tb_users } from "@/db/schema/users";
import { isSafeUploadPath } from "@/lib/uploads";
import type { ServiceResult } from "@/types/auth";
import type {
  BudgetRequestStatus,
  CreatedRepairDTO,
  RepairSeverity,
  RepairStatus,
  StaffMaintenanceListDTO,
  StaffRepairItemDTO,
} from "@/types/report";

const VALID_SEVERITIES: ReadonlySet<RepairSeverity> = new Set([
  "LOW",
  "MEDIUM",
  "HIGH",
  "URGENT",
]);

const VALID_STATUSES: ReadonlySet<RepairStatus> = new Set([
  "REPORTED",
  "PENDING_APPROVAL",
  "IN_PROGRESS",
  "COMPLETED",
]);

const VALID_BUDGET_STATUSES: ReadonlySet<BudgetRequestStatus> = new Set([
  "PENDING",
  "TREASURER_VERIFIED",
  "PENDING_CO_APPROVAL",
  "APPROVED",
  "REJECTED",
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// บันทึกเรื่องแจ้งปัญหา


export async function createRepairReport(
    reporterId:string|null,
    rawBody: unknown,
): Promise<ServiceResult<CreatedRepairDTO>> {

    if (!isPlainObject(rawBody)) {
    return { ok: false, status: 400, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
  }

//   กรณีที่ไม่ได้ล็อกอิน
  // กรณีไม่ได้ล็อกอิน ต้องยืนยันการส่งแบบไม่ระบุตัวตนก่อน
  if (reporterId === null && rawBody.confirmAnonymous !== true) {
    return {
      ok: false,
      status: 409,
      message:
        "ท่านส่งเรื่องแบบไม่ระบุตัวตน ระบบจะไม่สามารถแจ้งเตือนได้เมื่อเรื่องถูกดำเนินการเสร็จสิ้น",
    };
  }

   const facilityId =
    typeof rawBody.facilityId === "number" &&
    Number.isSafeInteger(rawBody.facilityId) &&
    rawBody.facilityId > 0
      ? rawBody.facilityId
      : null;

    if (!facilityId) {
    return { ok: false, status: 400, message: "กรุณาเลือกสถานที่สนามที่พบปัญหา" };
  }

  const title = typeof rawBody.title === "string" ? rawBody.title.trim() : "";
  const description =
    typeof rawBody.description === "string" ? rawBody.description.trim() : "";

   if (!title || title.length > 200) {
    return {
      ok: false,
      status: 400,
      message: "กรุณาระบุหัวข้อปัญหา (ไม่เกิน 200 ตัวอักษร)",
    };
  }

  if (!description) {
    return { ok: false, status: 400, message: "กรุณาระบุรายละเอียดปัญหา" };
  }

  const rawSeverity = rawBody.severityLevel;
  const severityLevel: RepairSeverity =
    typeof rawSeverity === "string" &&
    VALID_SEVERITIES.has(rawSeverity as RepairSeverity)
      ? (rawSeverity as RepairSeverity)
      : "MEDIUM";

  const rawImageUrl =
    typeof rawBody.imageUrl === "string" ? rawBody.imageUrl.trim() : "";

  if (rawImageUrl !== "" && !isSafeUploadPath("reports", rawImageUrl)) {
    return {
      ok: false,
      status: 400,
      message: "พาธไฟล์รูปภาพไม่ถูกต้อง",
    };
  }

  const imageUrl = rawImageUrl !== "" ? rawImageUrl : null;

  // ตรวจสอบว่ามี facility_id นี้ในฐานข้อมูลจริง
  const [facility] = await db
    .select({ facility_id: tb_facilties.facility_id })
    .from(tb_facilties)
    .where(eq(tb_facilties.facility_id, facilityId))
    .limit(1);

  if (!facility) {
    return { ok: false, status: 404, message: "ไม่พบข้อมูลสนามที่เลือก" };
  }


   const [inserted] = await db
    .insert(tb_repairs)
    .values({
      reporter_id: reporterId, // ล็อกอิน = user_id จาก session, ไม่ล็อกอิน = null
      facility_id: facility.facility_id,
      title,
      description,
      severity_level: severityLevel,
      image_url: imageUrl,
      status: "REPORTED",
    })
    .$returningId();

     const repairId = inserted?.repair_id;
  if (!repairId) {
    return { ok: false, status: 500, message: "ไม่สามารถบันทึกข้อมูลได้" };
  }

  return {
    ok: true,
    data: {
      repair_id: repairId,
      facility_id: facility.facility_id,
      title,
      status: "REPORTED",
      is_anonymous: reporterId === null,
      created_at: new Date(),
    },
  };
}

function normalizeSeverity(raw: string): RepairSeverity {
  return VALID_SEVERITIES.has(raw as RepairSeverity)
    ? (raw as RepairSeverity)
    : "MEDIUM";
}

function normalizeStatus(raw: string): RepairStatus {
  return VALID_STATUSES.has(raw as RepairStatus)
    ? (raw as RepairStatus)
    : "REPORTED";
}

function normalizeBudgetStatus(
  raw: string | null,
): BudgetRequestStatus | null {
  if (!raw) return null;
  return VALID_BUDGET_STATUSES.has(raw as BudgetRequestStatus)
    ? (raw as BudgetRequestStatus)
    : null;
}

interface StaffRepairRow {
  readonly repair_id: number;
  readonly facility_id: number;
  readonly facility_name: string;
  readonly sport_type: string;
  readonly title: string;
  readonly description: string;
  readonly severity_level: string;
  readonly status: string;
  readonly actual_cost: number;
  readonly image_url: string | null;
  readonly completion_docs_url: string | null;
  readonly completion_note: string | null;
  readonly reporter_name: string | null;
  readonly budget_request_id: number | null;
  readonly budget_request_status: string | null;
  readonly estimated_amount: number | null;
  readonly budget_approved_date: Date | null;
  readonly created_at: Date;
  readonly completed_at: Date | null;
}

function toStaffRepairDTO(row: StaffRepairRow): StaffRepairItemDTO {
  const budgetStatus = normalizeBudgetStatus(row.budget_request_status);
  let effectiveStatus = normalizeStatus(row.status);
  // ผูกสถานะกับคำขอใช้งบประมาณจริงหากได้รับอนุมัติแล้วแต่สถานะยังอยู่ที่รออนุมัติ
  if (effectiveStatus === "PENDING_APPROVAL" && budgetStatus === "APPROVED") {
    effectiveStatus = "IN_PROGRESS";
  }

  return {
    repairId: row.repair_id,
    facilityId: row.facility_id,
    facilityName: row.facility_name,
    sportType: row.sport_type,
    title: row.title,
    description: row.description,
    severityLevel: normalizeSeverity(row.severity_level),
    status: effectiveStatus,
    actualCost: Number(row.actual_cost ?? 0),
    imageUrl: row.image_url,
    completionDocsUrl: row.completion_docs_url,
    completionNote: row.completion_note,
    reporterName: row.reporter_name,
    budgetRequestId: row.budget_request_id,
    budgetRequestStatus: budgetStatus,
    estimatedAmount:
      row.estimated_amount !== null ? Number(row.estimated_amount) : null,
    budgetApprovedDate: row.budget_approved_date
      ? row.budget_approved_date.toISOString()
      : null,
    createdAt: row.created_at.toISOString(),
    completedAt: row.completed_at ? row.completed_at.toISOString() : null,
  };
}

const STAFF_REPAIR_COLUMNS = {
  repair_id: tb_repairs.repair_id,
  facility_id: tb_repairs.facility_id,
  facility_name: tb_facilties.facility_name,
  sport_type: tb_facilties.sport_type,
  title: tb_repairs.title,
  description: tb_repairs.description,
  severity_level: tb_repairs.severity_level,
  status: tb_repairs.status,
  actual_cost: tb_repairs.actual_cost,
  image_url: tb_repairs.image_url,
  completion_docs_url: tb_repairs.completion_docs_url,
  completion_note: tb_repairs.completion_note,
  reporter_name: tb_users.full_name,
  budget_request_id: tb_repairs.budget_request_id,
  budget_request_status: tb_budget_requests.status,
  estimated_amount: tb_budget_requests.total_estimated_amount,
  budget_approved_date: tb_budget_requests.approved_date,
  created_at: tb_repairs.created_at,
  completed_at: tb_repairs.completed_at,
} as const;

export async function countStaffActionableRepairs(
  staffId: string,
): Promise<number> {
  // นับจำนวนงานแจ้งซ่อมที่ต้องให้เจ้าหน้าที่ดำเนินการ (รอประเมิน, งบถูกตีกลับ, หรืออนุมัติแล้วพร้อมซ่อม)
  const rows = await db
    .select({
      status: tb_repairs.status,
      budget_request_status: tb_budget_requests.status,
    })
    .from(tb_repairs)
    .innerJoin(
      tb_facilties,
      eq(tb_repairs.facility_id, tb_facilties.facility_id),
    )
    .leftJoin(
      tb_budget_requests,
      eq(tb_repairs.budget_request_id, tb_budget_requests.request_id),
    )
    .where(
      and(
        eq(tb_facilties.staff_id, staffId),
        ne(tb_repairs.status, "COMPLETED"),
      ),
    );

  let count = 0;
  for (const row of rows) {
    const isActionable =
      row.status === "REPORTED" ||
      row.status === "IN_PROGRESS" ||
      row.budget_request_status === "APPROVED" ||
      row.budget_request_status === "REJECTED";
    if (isActionable) {
      count += 1;
    }
  }
  return count;
}

export async function listStaffRepairs(
  staffId: string,
  includeAllForAdmin = false,
): Promise<ServiceResult<StaffMaintenanceListDTO>> {
  // ดึงรายการแจ้งซ่อมเฉพาะสนามที่เจ้าหน้าที่ดูแลอยู่พร้อมข้อมูลคำขอใช้งบประมาณ
  let assignedFacilityName: string | null = null;
  if (!includeAllForAdmin) {
    const [assignedFacility] = await db
      .select({ facility_name: tb_facilties.facility_name })
      .from(tb_facilties)
      .where(eq(tb_facilties.staff_id, staffId))
      .limit(1);
    assignedFacilityName = assignedFacility?.facility_name ?? null;
  }

  const baseQuery = db
    .select(STAFF_REPAIR_COLUMNS)
    .from(tb_repairs)
    .innerJoin(
      tb_facilties,
      eq(tb_repairs.facility_id, tb_facilties.facility_id),
    )
    .leftJoin(tb_users, eq(tb_repairs.reporter_id, tb_users.user_id))
    .leftJoin(
      tb_budget_requests,
      eq(tb_repairs.budget_request_id, tb_budget_requests.request_id),
    );

  const rows = includeAllForAdmin
    ? await baseQuery.orderBy(desc(tb_repairs.created_at))
    : await baseQuery
        .where(eq(tb_facilties.staff_id, staffId))
        .orderBy(desc(tb_repairs.created_at));

  const items = rows.map(toStaffRepairDTO);
  const summary = {
    total: items.length,
    reported: items.filter((item) => item.status === "REPORTED").length,
    pendingApproval: items.filter((item) => item.status === "PENDING_APPROVAL")
      .length,
    inProgress: items.filter((item) => item.status === "IN_PROGRESS").length,
    completed: items.filter((item) => item.status === "COMPLETED").length,
  };

  return {
    ok: true,
    data: {
      facilityName: assignedFacilityName,
      summary,
      items,
    },
  };
}

export async function getStaffRepairById(
  staffId: string,
  repairId: number,
  includeAllForAdmin = false,
): Promise<ServiceResult<StaffRepairItemDTO>> {
  // ดึงรายละเอียดงานซ่อมตาม repairId พร้อมข้อมูลคำขอใช้งบและตรวจสิทธิ์สนาม
  const whereClause = includeAllForAdmin
    ? eq(tb_repairs.repair_id, repairId)
    : and(
        eq(tb_repairs.repair_id, repairId),
        eq(tb_facilties.staff_id, staffId),
      );

  const [row] = await db
    .select(STAFF_REPAIR_COLUMNS)
    .from(tb_repairs)
    .innerJoin(
      tb_facilties,
      eq(tb_repairs.facility_id, tb_facilties.facility_id),
    )
    .leftJoin(tb_users, eq(tb_repairs.reporter_id, tb_users.user_id))
    .leftJoin(
      tb_budget_requests,
      eq(tb_repairs.budget_request_id, tb_budget_requests.request_id),
    )
    .where(whereClause)
    .limit(1);

  if (!row) {
    return { ok: false, status: 404, message: "ไม่พบรายการแจ้งซ่อมที่ระบุ" };
  }

  return { ok: true, data: toStaffRepairDTO(row) };
}

export async function updateStaffRepair(
  staffId: string,
  repairId: number,
  rawBody: unknown,
  includeAllForAdmin = false,
): Promise<ServiceResult<StaffRepairItemDTO>> {
  // รองรับ 2 ขั้นตอนตามระเบียบ: (1) ประเมินความเสียหายและส่งคำขอใช้งบ (2) ปิดงานหลังได้รับอนุมัติแล้ว
  if (!isPlainObject(rawBody)) {
    return { ok: false, status: 400, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
  }

  const existing = await getStaffRepairById(
    staffId,
    repairId,
    includeAllForAdmin,
  );
  if (!existing.ok) return existing;

  const action = rawBody.action;

  if (action === "assess_and_request_budget") {
    const canSubmitAssessment =
      existing.data.status === "REPORTED" ||
      existing.data.budgetRequestStatus === "REJECTED";
    if (!canSubmitAssessment) {
      return {
        ok: false,
        status: 409,
        message: "รายการนี้ถูกส่งขออนุมัติงบประมาณไปแล้ว",
      };
    }

    const rawSeverity = rawBody.severityLevel;
    if (
      typeof rawSeverity !== "string" ||
      !VALID_SEVERITIES.has(rawSeverity as RepairSeverity)
    ) {
      return {
        ok: false,
        status: 400,
        message: "กรุณาเลือกระดับความเสียหายที่ประเมิน",
      };
    }

    const rawEstimated = rawBody.estimatedAmount;
    if (
      typeof rawEstimated !== "number" ||
      !Number.isFinite(rawEstimated) ||
      rawEstimated <= 0 ||
      rawEstimated > 10_000_000
    ) {
      return {
        ok: false,
        status: 400,
        message: "กรุณาระบุวงเงินประมาณการมากกว่า 0 บาทเพื่อส่งขออนุมัติงบประมาณ",
      };
    }

    // หางบประมาณประจำปีที่เปิดใช้งานอยู่ (หรือปีล่าสุด)
    const [activeBudget] = await db
      .select({ budget_id: tb_budgets.budget_id })
      .from(tb_budgets)
      .where(eq(tb_budgets.status, true))
      .orderBy(desc(tb_budgets.budget_id))
      .limit(1);

    let budgetId = activeBudget?.budget_id ?? null;
    if (!budgetId) {
      const [latestBudget] = await db
        .select({ budget_id: tb_budgets.budget_id })
        .from(tb_budgets)
        .orderBy(desc(tb_budgets.budget_id))
        .limit(1);
      budgetId = latestBudget?.budget_id ?? null;
    }

    if (!budgetId) {
      return {
        ok: false,
        status: 400,
        message: "ยังไม่มีงบประมาณประจำปีในระบบ กรุณาติดต่อผู้ดูแลระบบเพื่อเปิดปีงบประมาณ",
      };
    }

    const requestTitle = `[แจ้งซ่อม #${repairId}] ${existing.data.title}`.slice(
      0,
      200,
    );

    const txResult = await db.transaction(async (tx) => {
      // ตรวจสถานะล่าสุดภายใน transaction เพื่อป้องกันการสร้างคำขอใช้งบซ้ำซ้อน
      const [latestRepair] = await tx
        .select({
          status: tb_repairs.status,
          budget_request_id: tb_repairs.budget_request_id,
          budget_status: tb_budget_requests.status,
        })
        .from(tb_repairs)
        .leftJoin(
          tb_budget_requests,
          eq(tb_repairs.budget_request_id, tb_budget_requests.request_id),
        )
        .where(eq(tb_repairs.repair_id, repairId))
        .limit(1);

      if (!latestRepair) {
        return {
          ok: false as const,
          status: 404,
          message: "ไม่พบรายการแจ้งซ่อมที่ระบุ",
        };
      }

      const isAlreadySubmitted =
        latestRepair.status !== "REPORTED" &&
        latestRepair.budget_status !== "REJECTED";
      if (isAlreadySubmitted) {
        return {
          ok: false as const,
          status: 409,
          message: "รายการนี้ถูกส่งขออนุมัติงบประมาณไปแล้ว",
        };
      }

      const [createdRequest] = await tx
        .insert(tb_budget_requests)
        .values({
          budget_id: budgetId,
          requester_id: staffId,
          title: requestTitle,
          total_estimated_amount: Number(rawEstimated.toFixed(2)),
          status: "PENDING",
        })
        .$returningId();

      const requestId = createdRequest?.request_id;
      if (!requestId) {
        return {
          ok: false as const,
          status: 500,
          message: "ไม่สามารถสร้างคำขอใช้งบประมาณได้",
        };
      }

      await tx
        .update(tb_repairs)
        .set({
          severity_level: rawSeverity,
          budget_request_id: requestId,
          status: "PENDING_APPROVAL",
        })
        .where(eq(tb_repairs.repair_id, repairId));

      return { ok: true as const };
    });

    if (!txResult.ok) {
      return txResult;
    }

    return getStaffRepairById(staffId, repairId, includeAllForAdmin);
  }

  if (action === "complete_repair") {
    if (existing.data.status === "COMPLETED") {
      return {
        ok: false,
        status: 409,
        message: "งานซ่อมนี้ถูกบันทึกปิดงานเรียบร้อยแล้ว",
      };
    }

    const canComplete =
      existing.data.status === "IN_PROGRESS" ||
      existing.data.budgetRequestStatus === "APPROVED";
    if (!canComplete) {
      return {
        ok: false,
        status: 409,
        message: "ต้องได้รับอนุมัติงบประมาณก่อนจึงจะบันทึกปิดงานซ่อมได้",
      };
    }

    const rawCost = rawBody.actualCost;
    if (
      typeof rawCost !== "number" ||
      !Number.isFinite(rawCost) ||
      rawCost < 0 ||
      rawCost > 10_000_000
    ) {
      return {
        ok: false,
        status: 400,
        message: "กรุณาระบุค่าใช้จ่ายจริงเป็นตัวเลขตั้งแต่ 0 ขึ้นไป",
      };
    }

    const rawDocsUrl =
      typeof rawBody.completionDocsUrl === "string"
        ? rawBody.completionDocsUrl.trim()
        : "";
    if (rawDocsUrl !== "" && !isSafeUploadPath("reports", rawDocsUrl)) {
      return {
        ok: false,
        status: 400,
        message: "พาธไฟล์หลักฐานหลังซ่อมไม่ถูกต้อง",
      };
    }
    const completionDocsUrl = rawDocsUrl !== "" ? rawDocsUrl : null;

    const rawNote =
      typeof rawBody.completionNote === "string"
        ? rawBody.completionNote.trim()
        : "";
    if (rawNote.length > 2000) {
      return {
        ok: false,
        status: 400,
        message: "หมายเหตุการปิดงานต้องไม่เกิน 2,000 ตัวอักษร",
      };
    }
    const completionNote = rawNote !== "" ? rawNote : null;
    const normalizedCost = Number(rawCost.toFixed(2));

    await db.transaction(async (tx) => {
      await tx
        .update(tb_repairs)
        .set({
          status: "COMPLETED",
          actual_cost: normalizedCost,
          completion_docs_url: completionDocsUrl,
          completion_note: completionNote,
          completed_at: new Date(),
        })
        .where(eq(tb_repairs.repair_id, repairId));

      // ซิงก์ยอดจ่ายจริงกลับไปยังคำขอใช้งบประมาณและหัก remaining_amout แบบ atomic ครั้งแรกเท่านั้น
      if (existing.data.budgetRequestId !== null) {
        const [linkedRequest] = await tx
          .select({
            budget_id: tb_budget_requests.budget_id,
            actual_paid_amount: tb_budget_requests.actual_paid_amount,
          })
          .from(tb_budget_requests)
          .where(
            eq(tb_budget_requests.request_id, existing.data.budgetRequestId),
          )
          .limit(1);

        if (linkedRequest && linkedRequest.actual_paid_amount === null) {
          await tx
            .update(tb_budget_requests)
            .set({
              actual_paid_amount: normalizedCost,
            })
            .where(
              eq(tb_budget_requests.request_id, existing.data.budgetRequestId),
            );

          if (normalizedCost > 0) {
            await tx
              .update(tb_budgets)
              .set({
                remaining_amout: sql`GREATEST(0, ${tb_budgets.remaining_amout} - ${normalizedCost})`,
              })
              .where(eq(tb_budgets.budget_id, linkedRequest.budget_id));
          }
        }
      }
    });

    return getStaffRepairById(staffId, repairId, includeAllForAdmin);
  }

  if (action === "attach_completion_docs") {
    // อนุญาตให้แนบหลักฐานหลังปิดงานเพิ่มเติมได้ภายใน 7 วันหากยังไม่ได้แนบไฟล์
    if (existing.data.status !== "COMPLETED") {
      return {
        ok: false,
        status: 409,
        message: "สามารถแนบหลักฐานเพิ่มเติมได้เฉพาะงานที่ปิดงานแล้วเท่านั้น",
      };
    }

    if (existing.data.completionDocsUrl) {
      return {
        ok: false,
        status: 409,
        message: "งานซ่อมนี้แนบหลักฐานหลังซ่อมไว้เรียบร้อยแล้ว",
      };
    }

    const rawDocsUrl =
      typeof rawBody.completionDocsUrl === "string"
        ? rawBody.completionDocsUrl.trim()
        : "";
    if (rawDocsUrl === "" || !isSafeUploadPath("reports", rawDocsUrl)) {
      return {
        ok: false,
        status: 400,
        message: "กรุณาอัปโหลดไฟล์หลักฐานหลังซ่อมให้ถูกต้อง",
      };
    }

    await db
      .update(tb_repairs)
      .set({ completion_docs_url: rawDocsUrl })
      .where(eq(tb_repairs.repair_id, repairId));

    return getStaffRepairById(staffId, repairId, includeAllForAdmin);
  }

  return { ok: false, status: 400, message: "คำสั่งดำเนินการไม่ถูกต้อง" };
}
