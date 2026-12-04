import { describe, it, expect } from "vitest";
import { addMonths, linearForecast, monthlyRevenue, buildReport } from "./revenue";

describe("monthlyRevenue", () => {
  it("buckets invoices by issued month and splits collected vs outstanding", () => {
    const months = monthlyRevenue([
      { amountCents: 10000, status: "paid", issuedAt: new Date("2026-10-05") },
      { amountCents: 5000, status: "pending", issuedAt: new Date("2026-10-20") },
      { amountCents: 8000, status: "paid", issuedAt: new Date("2026-11-02") },
    ]);
    expect(months).toEqual([
      { month: "2026-10", billed: 150, collected: 100, outstanding: 50 },
      { month: "2026-11", billed: 80, collected: 80, outstanding: 0 },
    ]);
  });
});

describe("addMonths", () => {
  it("rolls over the year boundary", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
  });
});

describe("linearForecast", () => {
  it("projects a flat line for a constant series", () => {
    expect(linearForecast([100, 100, 100], 2)).toEqual([100, 100]);
  });
  it("projects growth for a rising series", () => {
    const [next] = linearForecast([100, 150, 200], 1);
    expect(next).toBe(250);
  });
  it("never goes negative", () => {
    expect(linearForecast([300, 100], 3).every((v) => v >= 0)).toBe(true);
  });
});

describe("buildReport", () => {
  it("appends forecast months after the real months", () => {
    const report = buildReport(
      [
        { amountCents: 10000, status: "paid", issuedAt: new Date("2026-10-05") },
        { amountCents: 20000, status: "paid", issuedAt: new Date("2026-11-05") },
        { amountCents: 30000, status: "paid", issuedAt: new Date("2026-12-05") },
      ],
      1,
      "2027-01"
    );
    expect(report.series).toHaveLength(4);
    expect(report.series[3].month).toBe("2027-01");
    expect(report.series[3].forecast).toBe(400);
    expect(report.kpis.collectionRate).toBe(100);
  });

  it("excludes the in-progress month from the trend fit", () => {
    const report = buildReport(
      [
        { amountCents: 10000, status: "paid", issuedAt: new Date("2026-10-05") },
        { amountCents: 20000, status: "paid", issuedAt: new Date("2026-11-05") },
        { amountCents: 30000, status: "paid", issuedAt: new Date("2026-12-05") },
      ],
      1,
      "2026-12"
    );
    // Dec is dropped from the fit; the forecast overlays it instead.
    expect(report.series).toHaveLength(3);
    expect(report.series[2].month).toBe("2026-12");
    expect(report.series[2].forecast).toBe(300);
  });
});
