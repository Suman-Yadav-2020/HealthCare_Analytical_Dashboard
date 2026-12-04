export type InvoiceRow = {
  amountCents: number;
  status: string; // paid | pending | overdue
  issuedAt: Date;
};

export type RevenueMonth = {
  month: string; // "2026-10"
  billed: number; // dollars
  collected: number;
  outstanding: number;
};

export type RevenuePoint = Partial<RevenueMonth> & {
  month: string;
  forecast: number | null;
};

export type RevenueReport = {
  series: RevenuePoint[];
  kpis: {
    billed: number;
    collected: number;
    outstanding: number;
    collectionRate: number; // percent
  };
};

const toDollars = (cents: number) => Math.round(cents / 100);

// Buckets by billed month — collections count in the month the invoice was
// issued, not the month paid. Fine for a demo; real revenue-cycle reporting
// tracks both.
export function monthlyRevenue(invoices: InvoiceRow[]): RevenueMonth[] {
  const buckets = new Map<string, RevenueMonth>();
  for (const inv of invoices) {
    const key = inv.issuedAt.toISOString().slice(0, 7);
    const bucket =
      buckets.get(key) ?? { month: key, billed: 0, collected: 0, outstanding: 0 };
    bucket.billed += toDollars(inv.amountCents);
    if (inv.status === "paid") bucket.collected += toDollars(inv.amountCents);
    else bucket.outstanding += toDollars(inv.amountCents);
    buckets.set(key, bucket);
  }
  return [...buckets.values()].sort((a, b) => a.month.localeCompare(b.month));
}

export function addMonths(month: string, count: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + count, 1)).toISOString().slice(0, 7);
}

// Least-squares linear trend over the series; floored at zero since revenue
// can't go negative.
export function linearForecast(values: number[], futureCount: number): number[] {
  const n = values.length;
  if (n === 0) return new Array(futureCount).fill(0);
  if (n === 1) return new Array(futureCount).fill(values[0]);
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - meanX) * (values[i] - meanY);
    den += (i - meanX) ** 2;
  }
  const slope = den === 0 ? 0 : num / den;
  const intercept = meanY - slope * meanX;
  return Array.from({ length: futureCount }, (_, k) =>
    Math.max(0, Math.round(intercept + slope * (n + k)))
  );
}

export function buildReport(
  invoices: InvoiceRow[],
  forecastMonths = 3,
  asOfMonth = new Date().toISOString().slice(0, 7)
): RevenueReport {
  let months = monthlyRevenue(invoices);
  // The in-progress month is partial data; it drags the trend and misleads
  // the forecast, so drop it from the fit — the forecast overlays it anyway.
  if (months.at(-1)?.month === asOfMonth) {
    months = months.slice(0, -1);
  }
  const forecast = linearForecast(
    months.map((m) => m.billed),
    forecastMonths
  );
  const lastMonth = months.at(-1)?.month ?? new Date().toISOString().slice(0, 7);
  const series: RevenuePoint[] = [
    ...months.map((m) => ({ ...m, forecast: null })),
    ...forecast.map((billed, i) => ({
      month: addMonths(lastMonth, i + 1),
      forecast: billed,
    })),
  ];
  const billed = months.reduce((s, m) => s + m.billed, 0);
  const collected = months.reduce((s, m) => s + m.collected, 0);
  const outstanding = months.reduce((s, m) => s + m.outstanding, 0);
  return {
    series,
    kpis: {
      billed,
      collected,
      outstanding,
      collectionRate: billed ? Math.round((collected / billed) * 100) : 0,
    },
  };
}
