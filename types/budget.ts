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

export interface BudgetTranche {
  readonly id: string;
  readonly amount: number;
  readonly receivedDate: string; // YYYY-MM-DD (Gregorian ISO)
  readonly source: string;
  readonly description: string;
  readonly recordedBy: string;
}

export interface FiscalYearRecord {
  readonly id: string;
  readonly fiscalYear: string; // Thai Buddhist Era, e.g. "2569"
  readonly startDate: string; // YYYY-MM-DD (Gregorian ISO)
  readonly endDate: string; // YYYY-MM-DD (Gregorian ISO)
  readonly status: "active" | "closed";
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

export interface AddBudgetTrancheInput {
  readonly fiscalYearId: string;
  readonly amount: number;
  readonly receivedDate: string;
  readonly source: string;
  readonly description: string;
}
