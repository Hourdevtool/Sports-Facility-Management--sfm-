export type BudgetSourceCategory =
  | "งบอุดหนุนเทศบาล"
  | "งบประมาณประจำปี"
  | "เงินบริจาค/สนับสนุน"
  | "งบเพิ่มเติม";

export const BUDGET_SOURCE_CATEGORIES: readonly BudgetSourceCategory[] = [
  "งบอุดหนุนเทศบาล",
  "งบประมาณประจำปี",
  "เงินบริจาค/สนับสนุน",
  "งบเพิ่มเติม",
];

export interface BudgetTranche {
  readonly id: string;
  readonly amount: number;
  readonly receivedDate: string; // YYYY-MM-DD (Gregorian ISO)
  readonly sourceCategory: BudgetSourceCategory;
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
