export function formatThaiCurrency(amount: number): string {
  if (!Number.isFinite(amount)) {
    return "฿0";
  }

  const rounded = Math.round(amount);
  if (Object.is(rounded, -0) || rounded === 0) {
    return "฿0";
  }

  const sign = rounded < 0 ? "-" : "";
  const formatted = new Intl.NumberFormat("th-TH", {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));

  return `${sign}฿${formatted}`;
}

export function formatThaiCompactNumber(value: number): string {
  if (!Number.isFinite(value) || value === 0) {
    return "0";
  }

  const abs = Math.abs(value);

  if (abs >= 999_950) {
    const compact = (value / 1_000_000).toFixed(1).replace(/\.0$/, "");
    return `${compact} ล้าน`;
  }

  if (abs >= 10_000) {
    const compact = (value / 1_000).toFixed(1).replace(/\.0$/, "");
    return `${compact} พัน`;
  }

  return new Intl.NumberFormat("th-TH").format(value);
}

export function formatThaiTodayLabel(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("th-TH", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatPercent(
  value: number,
  total?: number,
  decimals = 0
): string {
  let pct = value;

  if (total !== undefined) {
    if (!Number.isFinite(total) || total <= 0) {
      return "0%";
    }
    pct = (value / total) * 100;
  }

  if (!Number.isFinite(pct)) {
    return "0%";
  }

  const safeDecimals = Math.max(0, Math.min(4, Math.trunc(decimals)));
  return `${Number(pct.toFixed(safeDecimals))}%`;
}
