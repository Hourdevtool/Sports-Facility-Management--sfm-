export const BUDGET_SOURCE_OTHER = "อื่นๆ" as const;

export const BUDGET_SOURCE_OPTIONS = [
  "เงินสนับสนุนจากร้านค้าและบริษัท",
  "เงินสนับสนุนจากบุคคลทั่วไป",
  "เงินสมทบจากสมาชิก",
  "รายได้จากกิจกรรมของชมรม",
  "เงินสนับสนุนจากหน่วยงานต่าง ๆ",
  "เงินหรือทรัพย์สินที่ได้รับโดยชอบด้วยกฎหมาย",
  BUDGET_SOURCE_OTHER,
] as const;

export type BudgetSourceOption = (typeof BUDGET_SOURCE_OPTIONS)[number];

// ป้ายสั้นสำหรับแสดงใน Segmented Control แนวนอน (ยังคงบันทึกค่าเต็มตาม BUDGET_SOURCE_OPTIONS)
export const BUDGET_SOURCE_SHORT_LABELS: Readonly<
  Record<BudgetSourceOption, string>
> = {
  "เงินสนับสนุนจากร้านค้าและบริษัท": "ร้านค้า / บริษัท",
  "เงินสนับสนุนจากบุคคลทั่วไป": "บุคคลทั่วไป",
  "เงินสมทบจากสมาชิก": "สมทบสมาชิก",
  "รายได้จากกิจกรรมของชมรม": "กิจกรรมชมรม",
  "เงินสนับสนุนจากหน่วยงานต่าง ๆ": "หน่วยงานต่าง ๆ",
  "เงินหรือทรัพย์สินที่ได้รับโดยชอบด้วยกฎหมาย": "รับตามกฎหมาย",
  อื่นๆ: "อื่นๆ",
};

export interface BudgetTranche {
  readonly id: string;
  readonly amount: number;
  readonly receivedDate: string; // YYYY-MM-DD (Gregorian ISO)
  readonly source: string;
  readonly description: string;
  readonly recordedBy: string;
}

export type FiscalYearStatus = "active" | "closed";

export interface FiscalYearRecord {
  readonly id: string;
  readonly fiscalYear: string; // Thai Buddhist Era, e.g. "2569"
  readonly startDate: string; // YYYY-MM-DD (Gregorian ISO)
  readonly endDate: string; // YYYY-MM-DD (Gregorian ISO)
  readonly status: FiscalYearStatus;
  readonly usedAmount: number;
  readonly tranches: readonly BudgetTranche[];
}

export interface CreateFiscalYearInput {
  readonly fiscalYear: string;
  readonly startDate: string;
  readonly endDate: string;
}

export interface UpdateFiscalYearDatesInput {
  readonly fiscalYearId: string;
  readonly startDate: string;
  readonly endDate: string;
}

// ข้อมูลสำหรับอัปเดตสถานะและ/หรือช่วงวันเปิด-ปิดปีงบประมาณ
export interface UpdateFiscalYearInput {
  readonly startDate?: string;
  readonly endDate?: string;
  readonly status?: FiscalYearStatus;
}

// ข้อมูลที่ส่งกลับหลังอัปเดตปีงบประมาณ
export type UpdatedFiscalYearDTO = Pick<
  FiscalYearRecord,
  "id" | "startDate" | "endDate" | "status"
>;

export interface AddBudgetTrancheInput {
  readonly fiscalYearId: string;
  readonly amount: number;
  readonly receivedDate: string;
  readonly source: string;
  readonly description: string;
}

// ข้อมูลสำหรับเพิ่ม/แก้ไขรายละเอียดก้อนงบประมาณ (ไม่รวม fiscalYearId เพราะส่งผ่าน URL param)
export type CreateBudgetTranchePayload = Omit<
  AddBudgetTrancheInput,
  "fiscalYearId"
>;

// ข้อมูลสำหรับแก้ไขรายละเอียดก้อนงบประมาณ
export interface UpdateBudgetTrancheInput extends CreateBudgetTranchePayload {
  readonly fiscalYearId: string;
  readonly trancheId: string;
}

// ระดับความเร่งด่วนของการแจ้งเตือนปีงบประมาณ
export type FiscalYearExpiryUrgency = "expiring_soon" | "expired" | "no_active";

// ข้อมูลแจ้งเตือนสถานะวันสิ้นสุดปีงบประมาณ (ผูกกับข้อมูลจริงของปีที่เปิดใช้งาน)
export interface FiscalYearExpiryAlert {
  readonly urgency: FiscalYearExpiryUrgency;
  readonly fiscalYear: string | null;
  readonly endDate: string | null;
  readonly daysRemaining: number | null;
}
