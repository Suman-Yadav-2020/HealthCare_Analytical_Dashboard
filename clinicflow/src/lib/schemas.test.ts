import { describe, it, expect } from "vitest";
import { appointmentsQuery } from "./schemas";

describe("appointmentsQuery", () => {
  it("applies the default limit", () => {
    expect(appointmentsQuery.parse({}).limit).toBe(20);
  });
  it("rejects a non-numeric limit", () => {
    expect(appointmentsQuery.safeParse({ limit: "abc" }).success).toBe(false);
  });
  it("rejects a limit above 100", () => {
    expect(appointmentsQuery.safeParse({ limit: "5000" }).success).toBe(false);
  });
});
