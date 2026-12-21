import "server-only"
import { and, desc, eq, ne, sql } from "drizzle-orm"
import { db } from "@/db/drizzle"
import { tb_budgets,tb_budgets_detail } from "@/db/schema/budgets";
import { tb_users } from "@/db/schema/users";
import type { ServiceResult } from "@/types/auth";
import type {
  BudgetTranche,
  CreateBudgetTranchePayload,
  CreateFiscalYearInput,
  FiscalYearRecord,
  FiscalYearStatus,
  UpdatedFiscalYearDTO,
  UpdateFiscalYearInput,
} from "@/types/budget";


const YEAR_REGEX = /^2[5-9][0-9]{2}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// แปลงเวลาจาก ISO to UTC
function parseIsoDateToUtcStart(dateStr: string): Date | null {
    // แปลงข้อความวันที่ YYYY-MM-DD เป็น Date เวลาเริ่มต้นวันแบบ UTC
    if (!ISO_DATE_REGEX.test(dateStr)) return null;
    const parsed = new Date(`${dateStr}T00:00:00.000Z`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}


function toIsoDateString(date: Date): string {
    // แปลง Date เป็นข้อความวันที่รูปแบบ YYYY-MM-DD
    return date.toISOString().slice(0, 10);
}

// คืนวันที่ปัจจุบันในรูปแบบ YYYY-MM-DD ตามเวลาประเทศไทย (Asia/Bangkok)
function getTodayIsoBangkok(): string {
    // ดึงวันที่ปัจจุบันในรูปแบบ YYYY-MM-DD ตามเวลาประเทศไทย
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Bangkok",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

// ตรวจว่าวันสิ้นสุดปีงบประมาณผ่านพ้นวันปัจจุบันไปแล้วหรือไม่
function isPastEndDate(endDateIso: string): boolean {
    // ตรวจสอบว่าวันสิ้นสุดเลยวันปัจจุบันแล้วหรือไม่
    return endDateIso < getTodayIsoBangkok();
}



function parseCreateFiscalYearInput(
    raw: unknown
): { ok: true; data: CreateFiscalYearInput } | { ok: false; message: string } {
    // ตรวจสอบความถูกต้องของข้อมูลสำหรับสร้างปีงบประมาณใหม่
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
        return { ok: false, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
    }

    const obj = raw as Record<string, unknown>;
    if (
        typeof obj.fiscalYear !== "string" ||
        typeof obj.startDate !== "string" ||
        typeof obj.endDate !== "string"
    ) {
        return { ok: false, message: "กรุณากรอกข้อมูลให้ครบถ้วน" };
    }

    const fiscalYear = obj.fiscalYear.trim();
    const startDate = obj.startDate.trim();
    const endDate = obj.endDate.trim();

    if (!YEAR_REGEX.test(fiscalYear)) {
        return { ok: false, message: "รูปแบบปีงบประมาณไม่ถูกต้อง (เช่น 2569)" };
    }

    const start = parseIsoDateToUtcStart(startDate);
    const end = parseIsoDateToUtcStart(endDate);
    if (!start || !end) {
        return { ok: false, message: "รูปแบบวันที่ไม่ถูกต้อง (YYYY-MM-DD)" };
    }

    if (end <= start) {
        return { ok: false, message: "วันสิ้นสุดต้องอยู่หลังวันเริ่มต้น" };
    }

    return { ok: true, data: { fiscalYear, startDate, endDate } };
}



//  ดึงข้อมูลปีงบประมาณ
export async function listFiscalYears(): Promise<
  ServiceResult<{ fiscalYears: FiscalYearRecord[] }>
> {
  // ดึงรายการปีงบประมาณทั้งหมดพร้อมก้อนงบประมาณย่อยแต่ละรายการ
  const rows = await db
    .select({
      budget: tb_budgets,
      detail: tb_budgets_detail,
      creatorName: tb_users.full_name,
    })
    .from(tb_budgets)
    .leftJoin(
      tb_budgets_detail,
      eq(tb_budgets_detail.budget_id, tb_budgets.budget_id)
    )
    .leftJoin(tb_users, eq(tb_users.user_id, tb_budgets_detail.create_by))
    .orderBy(desc(tb_budgets.year), desc(tb_budgets_detail.earn_amount));

  const grouped = new Map<
    number,
    Omit<FiscalYearRecord, "tranches"> & { tranches: BudgetTranche[] }
  >();

  for (const row of rows) {
    const b = row.budget;
    let entry = grouped.get(b.budget_id);

    if (!entry) {
      entry = {
        id: String(b.budget_id),
        fiscalYear: b.year,
        startDate: toIsoDateString(b.start),
        endDate: toIsoDateString(b.end),
        status: b.status ? "active" : "closed",
        usedAmount: Math.max(0, b.allocated_amount - b.remaining_amout),
        tranches: [],
      };
      grouped.set(b.budget_id, entry);
    }

    // ถ้าปีนั้นมีรายละเอียดงบ (leftJoin ไม่เป็น null) ค่อยดันเข้า tranches
    if (row.detail) {
      entry.tranches.push({
        id: String(row.detail.detail_id),
        amount: row.detail.Amount,
        receivedDate: toIsoDateString(row.detail.earn_amount),
        source: row.detail.Source ?? "",
        description: row.detail.descriptions ?? "",
        recordedBy: row.creatorName ?? "-",
      });
    }
  }

  return { ok: true, data: { fiscalYears: Array.from(grouped.values()) } };
}

export async function createFiscalYear(
    rawInput: unknown
): Promise<ServiceResult<{ fiscalYear: FiscalYearRecord }>> {
    // สร้างปีงบประมาณใหม่และปิดปีอื่นอัตโนมัติหากปีใหม่เปิดใช้งาน

    const parsed = parseCreateFiscalYearInput(rawInput);
    if (!parsed.ok) {
        return { ok: false, status: 400, message: parsed.message };
    }


    const { fiscalYear, startDate, endDate } = parsed.data;

    //   ตรวจค่าซ้ำในระบบ

    const [exitsting] = await db
        .select({ budget_id: tb_budgets.budget_id })
        .from(tb_budgets)
        .where(eq(tb_budgets.year, fiscalYear))
        .limit(1)

    if (exitsting) {
        return {
            ok: false,
            status: 400,
            message: `มีปีงบประมาณ ${fiscalYear} อยู่ในระบบแล้ว`,
        };
    }

    const start = parseIsoDateToUtcStart(startDate)!;
    const end = parseIsoDateToUtcStart(endDate)!;
    // ถ้าวันสิ้นสุดเลยวันปัจจุบันไปแล้ว ให้ปิดปีงบประมาณอัตโนมัติทันที
    const isActive = !isPastEndDate(endDate);

    // ถ้าปีใหม่นี้เปิดใช้งาน (status = true) ให้ปิดปีงบประมาณอื่นทั้งหมดใน transaction เดียว
    // เพื่อให้มีปีที่เปิดใช้งาน (status = 1) ได้เพียง 1 รายการเท่านั้น
    const insertedId = await db.transaction(async (tx) => {
        // ปิดปีงบที่เปิดอยู่เดิม (ถ้ามี) แล้วบันทึกปีงบประมาณใหม่
        if (isActive) {
            await tx
                .update(tb_budgets)
                .set({ status: false })
                .where(eq(tb_budgets.status, true));
        }

        const [result] = await tx.insert(tb_budgets).values({
            year: fiscalYear,
            allocated_amount: 0,
            remaining_amout: 0,
            start,
            end,
            status: isActive,
        });

        return result.insertId;
    });

    return {
        ok: true,
        data: {
            fiscalYear: {
                id: String(insertedId),
                fiscalYear,
                startDate,
                endDate,
                status: isActive ? "active" : "closed",
                usedAmount: 0,
                tranches: [],
            },
        },
    }
}

// แปลงและตรวจความถูกต้องของ budget_id จาก URL parameter
function parseBudgetId(rawId: string): number | null {
  // ตรวจสอบและแปลงรหัสปีงบประมาณหรือรหัสรายการให้เป็นจำนวนเต็มบวก
  if (!/^[1-9]\d*$/.test(rawId.trim())) return null;
  const parsed = Number.parseInt(rawId.trim(), 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

// ตรวจข้อมูลสำหรับอัปเดตสถานะและ/หรือช่วงวันเปิด-ปิดปีงบประมาณ
function parseUpdateFiscalYearInput(
  raw: unknown
): { ok: true; data: UpdateFiscalYearInput } | { ok: false; message: string } {
  // ตรวจสอบความถูกต้องของข้อมูลสำหรับแก้ไขปีงบประมาณ
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
  }

  const obj = raw as Record<string, unknown>;
  const hasStart = obj.startDate !== undefined;
  const hasEnd = obj.endDate !== undefined;
  const hasStatus = obj.status !== undefined;

  if (!hasStart && !hasEnd && !hasStatus) {
    return { ok: false, message: "กรุณาระบุข้อมูลที่ต้องการอัปเดตอย่างน้อย 1 รายการ" };
  }

  let startDate: string | undefined;
  let endDate: string | undefined;
  let status: FiscalYearStatus | undefined;

  if (hasStart || hasEnd) {
    if (typeof obj.startDate !== "string" || typeof obj.endDate !== "string") {
      return { ok: false, message: "กรุณาระบุทั้งวันเริ่มต้นและวันสิ้นสุด" };
    }
    startDate = obj.startDate.trim();
    endDate = obj.endDate.trim();
    const start = parseIsoDateToUtcStart(startDate);
    const end = parseIsoDateToUtcStart(endDate);
    if (!start || !end) {
      return { ok: false, message: "รูปแบบวันที่ไม่ถูกต้อง (YYYY-MM-DD)" };
    }
    if (end <= start) {
      return { ok: false, message: "วันสิ้นสุดต้องอยู่หลังวันเริ่มต้น" };
    }
  }

  if (hasStatus) {
    if (obj.status !== "active" && obj.status !== "closed") {
      return { ok: false, message: "สถานะปีงบประมาณไม่ถูกต้อง (active หรือ closed)" };
    }
    status = obj.status;
  }

  return { ok: true, data: { startDate, endDate, status } };
}

// อัปเดตสถานะและ/หรือวันเปิด-ปิดของปีงบประมาณ
export async function updateFiscalYear(
  rawId: string,
  rawInput: unknown
): Promise<ServiceResult<{ fiscalYear: UpdatedFiscalYearDTO }>> {
  // อัปเดตช่วงวันที่หรือสถานะเปิด-ปิดของปีงบประมาณ
  const budgetId = parseBudgetId(rawId);
  if (!budgetId) {
    return { ok: false, status: 400, message: "รหัสปีงบประมาณไม่ถูกต้อง" };
  }

  const parsed = parseUpdateFiscalYearInput(rawInput);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  // ตรวจว่ามีปีงบประมาณนี้อยู่จริงหรือไม่
  const [existing] = await db
    .select()
    .from(tb_budgets)
    .where(eq(tb_budgets.budget_id, budgetId))
    .limit(1);

  if (!existing) {
    return { ok: false, status: 404, message: "ไม่พบข้อมูลปีงบประมาณนี้" };
  }

  const nextStart = parsed.data.startDate
    ? parseIsoDateToUtcStart(parsed.data.startDate)!
    : existing.start;
  const nextEnd = parsed.data.endDate
    ? parseIsoDateToUtcStart(parsed.data.endDate)!
    : existing.end;
  // ถ้าระบุ status มาโดยตรง (เช่น กดเปิด/ปิดเอง) ให้ยึดตามนั้น;
  // ถ้าแก้แค่วันที่และวันสิ้นสุดใหม่เลยวันปัจจุบันไปแล้ว ให้ปิดปีงบอัตโนมัติ
  const nextStatusBool =
    parsed.data.status !== undefined
      ? parsed.data.status === "active"
      : parsed.data.endDate && isPastEndDate(parsed.data.endDate)
        ? false
        : existing.status;

  // อัปเดตปีนี้ และหากเปลี่ยนเป็นเปิดใช้งาน (status = true) ให้ปิดปีอื่นทั้งหมดใน transaction เดียว
  await db.transaction(async (tx) => {
    // ปิดปีงบอื่นหากเปิดใช้งานปีนี้ แล้วอัปเดตข้อมูลปีงบประมาณ
    if (nextStatusBool) {
      await tx
        .update(tb_budgets)
        .set({ status: false })
        .where(and(eq(tb_budgets.status, true), ne(tb_budgets.budget_id, budgetId)));
    }

    await tx
      .update(tb_budgets)
      .set({
        start: nextStart,
        end: nextEnd,
        status: nextStatusBool,
      })
      .where(eq(tb_budgets.budget_id, budgetId));
  });

  return {
    ok: true,
    data: {
      fiscalYear: {
        id: String(budgetId),
        startDate: toIsoDateString(nextStart),
        endDate: toIsoDateString(nextEnd),
        status: nextStatusBool ? "active" : "closed",
      },
    },
  };
}

// ตรวจข้อมูลสำหรับเพิ่มรายละเอียดก้อนงบประมาณ
function parseCreateBudgetTrancheInput(
  raw: unknown
): { ok: true; data: CreateBudgetTranchePayload } | { ok: false; message: string } {
  // ตรวจสอบความถูกต้องของข้อมูลก้อนงบประมาณที่เพิ่มหรือแก้ไข
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, message: "รูปแบบข้อมูลไม่ถูกต้อง" };
  }

  const obj = raw as Record<string, unknown>;
  const rawAmount = obj.amount;
  const amount =
    typeof rawAmount === "number" ? rawAmount : Number.NaN;

  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, message: "จำนวนเงินต้องมากกว่า 0 บาท" };
  }
  if (amount > 999_999_999) {
    return { ok: false, message: "จำนวนเงินสูงเกินกำหนด กรุณาตรวจสอบอีกครั้ง" };
  }

  if (typeof obj.receivedDate !== "string") {
    return { ok: false, message: "กรุณาระบุวันที่ได้รับงบประมาณ" };
  }
  const receivedDate = obj.receivedDate.trim();
  if (!parseIsoDateToUtcStart(receivedDate)) {
    return { ok: false, message: "รูปแบบวันที่ไม่ถูกต้อง (YYYY-MM-DD)" };
  }

  if (typeof obj.source !== "string" || !obj.source.trim()) {
    return { ok: false, message: "กรุณาระบุแหล่งที่มาของงบประมาณ" };
  }
  const source = obj.source.trim();
  if (source.length > 255) {
    return { ok: false, message: "แหล่งที่มาต้องไม่เกิน 255 ตัวอักษร" };
  }

  const description =
    typeof obj.description === "string" ? obj.description.trim() : "";
  if (description.length > 255) {
    return { ok: false, message: "รายละเอียดต้องไม่เกิน 255 ตัวอักษร" };
  }

  return {
    ok: true,
    data: {
      amount: Math.round(amount * 100) / 100,
      receivedDate,
      source,
      description,
    },
  };
}

// เพิ่มรายละเอียดก้อนงบประมาณและบวกยอดรวม/ยอดคงเหลือแบบ atomic transaction
export async function addBudgetTranche(
  rawBudgetId: string,
  rawInput: unknown,
  creatorUserId: string
): Promise<ServiceResult<{ tranche: BudgetTranche }>> {
  // เพิ่มก้อนงบประมาณใหม่และอัปเดตยอดรวมกับยอดคงเหลือของปีงบประมาณ
  const budgetId = parseBudgetId(rawBudgetId);
  if (!budgetId) {
    return { ok: false, status: 400, message: "รหัสปีงบประมาณไม่ถูกต้อง" };
  }

  const parsed = parseCreateBudgetTrancheInput(rawInput);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  // ตรวจว่าปีงบประมาณมีอยู่จริงและยังเปิดใช้งานอยู่
  const [budget] = await db
    .select({ budget_id: tb_budgets.budget_id, status: tb_budgets.status })
    .from(tb_budgets)
    .where(eq(tb_budgets.budget_id, budgetId))
    .limit(1);

  if (!budget) {
    return { ok: false, status: 404, message: "ไม่พบข้อมูลปีงบประมาณนี้" };
  }
  if (!budget.status) {
    return {
      ok: false,
      status: 400,
      message: "ปีงบประมาณนี้ปิดใช้งานแล้ว ไม่สามารถเพิ่มก้อนงบประมาณได้",
    };
  }

  const { amount, receivedDate, source, description } = parsed.data;
  const earnDate = parseIsoDateToUtcStart(receivedDate)!;

  // บันทึกรายละเอียดงบและบวกยอดใน tb_budgets พร้อมกันใน transaction เดียว
  const insertedId = await db.transaction(async (tx) => {
    // บันทึกรายการก้อนงบประมาณและบวกยอดรวมกับยอดคงเหลือพร้อมกัน
    const [inserted] = await tx.insert(tb_budgets_detail).values({
      budget_id: budgetId,
      create_by: creatorUserId,
      Amount: amount,
      Source: source,
      earn_amount: earnDate,
      descriptions: description || null,
    });

    await tx
      .update(tb_budgets)
      .set({
        allocated_amount: sql`${tb_budgets.allocated_amount} + ${amount}`,
        remaining_amout: sql`${tb_budgets.remaining_amout} + ${amount}`,
      })
      .where(eq(tb_budgets.budget_id, budgetId));

    return inserted.insertId;
  });

  // ดึงชื่อผู้บันทึกเพื่อส่งกลับให้หน้าเว็บแสดงได้ทันที
  const [creator] = await db
    .select({ full_name: tb_users.full_name })
    .from(tb_users)
    .where(eq(tb_users.user_id, creatorUserId))
    .limit(1);

  return {
    ok: true,
    data: {
      tranche: {
        id: String(insertedId),
        amount,
        receivedDate,
        source,
        description,
        recordedBy: creator?.full_name ?? "-",
      },
    },
  };
}

// แก้ไขรายละเอียดก้อนงบประมาณและปรับยอดรวม/ยอดคงเหลือตามส่วนต่างแบบ atomic transaction
export async function updateBudgetTranche(
  rawBudgetId: string,
  rawTrancheId: string,
  rawInput: unknown
): Promise<ServiceResult<{ tranche: BudgetTranche }>> {
  // แก้ไขก้อนงบประมาณและปรับยอดรวมกับยอดคงเหลือตามส่วนต่าง
  const budgetId = parseBudgetId(rawBudgetId);
  const trancheId = parseBudgetId(rawTrancheId);
  if (!budgetId || !trancheId) {
    return { ok: false, status: 400, message: "รหัสปีงบประมาณหรือรายการไม่ถูกต้อง" };
  }

  const parsed = parseCreateBudgetTrancheInput(rawInput);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.message };
  }

  // ตรวจว่าปีงบประมาณมีอยู่จริงและยังเปิดใช้งานอยู่
  const [budget] = await db
    .select({
      budget_id: tb_budgets.budget_id,
      status: tb_budgets.status,
      remaining_amout: tb_budgets.remaining_amout,
    })
    .from(tb_budgets)
    .where(eq(tb_budgets.budget_id, budgetId))
    .limit(1);

  if (!budget) {
    return { ok: false, status: 404, message: "ไม่พบข้อมูลปีงบประมาณนี้" };
  }
  if (!budget.status) {
    return {
      ok: false,
      status: 400,
      message: "ปีงบประมาณนี้ปิดใช้งานแล้ว ไม่สามารถแก้ไขก้อนงบประมาณได้",
    };
  }

  // ดึงรายการเดิมพร้อมชื่อผู้บันทึก
  const [existingRow] = await db
    .select({
      detail: tb_budgets_detail,
      creatorName: tb_users.full_name,
    })
    .from(tb_budgets_detail)
    .leftJoin(tb_users, eq(tb_users.user_id, tb_budgets_detail.create_by))
    .where(
      and(
        eq(tb_budgets_detail.detail_id, trancheId),
        eq(tb_budgets_detail.budget_id, budgetId)
      )
    )
    .limit(1);

  if (!existingRow) {
    return { ok: false, status: 404, message: "ไม่พบรายการก้อนงบประมาณนี้" };
  }

  const { amount, receivedDate, source, description } = parsed.data;
  const delta = Math.round((amount - existingRow.detail.Amount) * 100) / 100;

  // ป้องกันการลดงบจนยอดคงเหลือติดลบ (กรณีก้อนงบนี้ถูกใช้จ่ายไปแล้วบางส่วน)
  if (budget.remaining_amout + delta < 0) {
    return {
      ok: false,
      status: 400,
      message: "ไม่สามารถลดจำนวนเงินต่ำกว่ายอดงบประมาณที่ถูกใช้จ่ายไปแล้วได้",
    };
  }

  const earnDate = parseIsoDateToUtcStart(receivedDate)!;

  await db.transaction(async (tx) => {
    // อัปเดตรายละเอียดก้อนงบและปรับยอดรวมกับยอดคงเหลือตามส่วนต่าง
    await tx
      .update(tb_budgets_detail)
      .set({
        Amount: amount,
        Source: source,
        earn_amount: earnDate,
        descriptions: description || null,
      })
      .where(
        and(
          eq(tb_budgets_detail.detail_id, trancheId),
          eq(tb_budgets_detail.budget_id, budgetId)
        )
      );

    if (delta !== 0) {
      await tx
        .update(tb_budgets)
        .set({
          allocated_amount: sql`${tb_budgets.allocated_amount} + ${delta}`,
          remaining_amout: sql`${tb_budgets.remaining_amout} + ${delta}`,
        })
        .where(eq(tb_budgets.budget_id, budgetId));
    }
  });

  return {
    ok: true,
    data: {
      tranche: {
        id: String(trancheId),
        amount,
        receivedDate,
        source,
        description,
        recordedBy: existingRow.creatorName ?? "-",
      },
    },
  };
}

// ลบรายละเอียดก้อนงบประมาณและหักยอดรวม/ยอดคงเหลือออกแบบ atomic transaction
export async function deleteBudgetTranche(
  rawBudgetId: string,
  rawTrancheId: string
): Promise<ServiceResult<{ deletedId: string }>> {
  // ลบก้อนงบประมาณและหักยอดรวมกับยอดคงเหลือออก
  const budgetId = parseBudgetId(rawBudgetId);
  const trancheId = parseBudgetId(rawTrancheId);
  if (!budgetId || !trancheId) {
    return { ok: false, status: 400, message: "รหัสปีงบประมาณหรือรายการไม่ถูกต้อง" };
  }

  const [budget] = await db
    .select({
      budget_id: tb_budgets.budget_id,
      status: tb_budgets.status,
      remaining_amout: tb_budgets.remaining_amout,
    })
    .from(tb_budgets)
    .where(eq(tb_budgets.budget_id, budgetId))
    .limit(1);

  if (!budget) {
    return { ok: false, status: 404, message: "ไม่พบข้อมูลปีงบประมาณนี้" };
  }
  if (!budget.status) {
    return {
      ok: false,
      status: 400,
      message: "ปีงบประมาณนี้ปิดใช้งานแล้ว ไม่สามารถลบรายการก้อนงบประมาณได้",
    };
  }

  const [existing] = await db
    .select({
      detail_id: tb_budgets_detail.detail_id,
      Amount: tb_budgets_detail.Amount,
    })
    .from(tb_budgets_detail)
    .where(
      and(
        eq(tb_budgets_detail.detail_id, trancheId),
        eq(tb_budgets_detail.budget_id, budgetId)
      )
    )
    .limit(1);

  if (!existing) {
    return { ok: false, status: 404, message: "ไม่พบรายการก้อนงบประมาณนี้" };
  }

  if (budget.remaining_amout < existing.Amount) {
    return {
      ok: false,
      status: 400,
      message: "ไม่สามารถลบรายการนี้ได้ เนื่องจากงบประมาณส่วนนี้ถูกนำไปใช้จ่ายแล้ว",
    };
  }

  await db.transaction(async (tx) => {
    // ลบรายการก้อนงบและหักยอดรวมกับยอดคงเหลือใน transaction เดียว
    await tx
      .delete(tb_budgets_detail)
      .where(
        and(
          eq(tb_budgets_detail.detail_id, trancheId),
          eq(tb_budgets_detail.budget_id, budgetId)
        )
      );

    await tx
      .update(tb_budgets)
      .set({
        allocated_amount: sql`${tb_budgets.allocated_amount} - ${existing.Amount}`,
        remaining_amout: sql`${tb_budgets.remaining_amout} - ${existing.Amount}`,
      })
      .where(eq(tb_budgets.budget_id, budgetId));
  });

  return { ok: true, data: { deletedId: String(trancheId) } };
}