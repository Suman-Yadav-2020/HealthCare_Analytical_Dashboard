import { describe, it, expect } from "vitest";
import { routeSymptoms } from "./triage";

describe("routeSymptoms", () => {
  it("flags red-flag phrases as emergencies instead of routing", () => {
    const result = routeSymptoms("I have chest pain radiating to my arm");
    expect(result.emergency).toBe(true);
    expect(result.emergencySignals).toContain("chest pain");
    expect(result.guidance).toMatch(/emergency/);
  });

  it("routes keyword matches to the best-fit department", () => {
    const result = routeSymptoms("my toddler has an ear infection");
    expect(result.emergency).toBe(false);
    expect(result.matches[0].department).toBe("Pediatrics");
  });

  it("ranks the department with the most matching signals first", () => {
    const result = routeSymptoms("headache, dizziness and tingling");
    expect(result.matches[0].department).toBe("Neurology");
    expect(result.matches[0].signals).toHaveLength(3);
  });

  it("returns a fallback suggestion when nothing matches", () => {
    const result = routeSymptoms("I feel a bit off lately");
    expect(result.emergency).toBe(false);
    expect(result.matches).toHaveLength(0);
    expect(result.guidance).toMatch(/general consultation/);
  });

  it("always states it is not a diagnosis", () => {
    for (const text of ["chest pain", "rash on my arm", "nothing familiar"]) {
      expect(routeSymptoms(text).guidance).toContain("not a diagnosis");
    }
  });
});
