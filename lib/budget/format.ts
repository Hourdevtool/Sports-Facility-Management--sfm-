export const FISCAL_YEAR_OPTIONS: readonly string[] = [
  "2567",
  "2568",
  "2569",
  "2570",
  "2571",
  "2572",
];

export function formatThaiShortDate(isoDate: string): string {
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;

  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day)
  ) {
    return isoDate;
  }

  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return isoDate;

  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatBaht(amount: number): string {
  return `฿${new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

export function parseAmountInput(raw: string): number {
  const cleaned = raw.replace(/[,\s฿]/g, "");
  if (!cleaned) return Number.NaN;
  return Number(cleaned);
}

export function getDefaultDatesForThaiFiscalYear(thaiYear: string): {
  readonly startDate: string;
  readonly endDate: string;
} {
  if (!thaiYear) {
    return { startDate: "", endDate: "" };
  }
  const ceYear = Number(thaiYear) - 543;
  if (!Number.isFinite(ceYear)) {
    return { startDate: "", endDate: "" };
  }
  return {
    startDate: `${ceYear - 1}-10-01`,
    endDate: `${ceYear}-09-30`,
  };
}
