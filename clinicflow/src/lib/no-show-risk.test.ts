import { describe, it, expect } from "vitest";
import { scoreNoShow } from "./no-show-risk";

describe("scoreNoShow", () => {
  it("flags a flaky patient booked far ahead in a late slot as high", () => {
    const risk = scoreNoShow({
      patientNoShowRate: 0.6,
      baselineRate: 0.1,
      leadDays: 30,
      hour: 16,
    });
    expect(risk.band).toBe("high");
    expect(risk.reason).toBe("history of missed visits");
  });

  it("flags a reliable patient with a near-term morning slot as low", () => {
    const risk = scoreNoShow({
      patientNoShowRate: 0,
      baselineRate: 0.1,
      leadDays: 2,
      hour: 10,
    });
    expect(risk.band).toBe("low");
  });

  it("falls back to the baseline rate for patients with no history", () => {
    const noHistory = scoreNoShow({
      patientNoShowRate: null,
      baselineRate: 0.4,
      leadDays: 5,
      hour: 10,
    });
    const withRate = scoreNoShow({
      patientNoShowRate: 0.4,
      baselineRate: 0,
      leadDays: 5,
      hour: 10,
    });
    expect(noHistory.score).toBeCloseTo(withRate.score);
  });
});
