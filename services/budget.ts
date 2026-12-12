import "server-only"
import { desc, eq } from "drizzle-orm"
import { db } from "@/db/drizzle"
import { tb_budgets,tb_budgets_detail } from "@/db/schema/budgets";
import { tb_users } from "@/db/schema/users";
import type { ServiceResult } from "@/types/auth";
import type {
  BudgetTranche,
  CreateFiscalYearInput,
  FiscalYearRecord,
} from "@/types/budget";


const YEAR_REGEX = /^25[0-9]{2}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// แปลงเวลาจาก ISO to UTC
function parseIsoDateToUtcStart(dateStr: string): Date | null {
    if (!ISO_DATE_REGEX.test(dateStr)) return null;
    const parsed = new Date(`${dateStr}T00:00:00.000Z`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}


function toIsoDateString(date: Date): string {
    return date.toISOString().slice(0, 10);
}



function parseCreateFiscalYearInput(
    raw: unknown
): { ok: true; data: CreateFiscalYearInput } | { ok: false; message: string } {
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

    const [result] = await db.insert(tb_budgets).values({
        year: fiscalYear,
        allocated_amount: 0,
        remaining_amout: 0,
        start,
        end,
        status: true,
    });

    return {
        ok: true,
        data: {
            fiscalYear: {
                id: String(result.insertId),
                fiscalYear,
                startDate,
                endDate,
                status: "active",
                usedAmount: 0,
                tranches: [],
            },
        },
    }
}