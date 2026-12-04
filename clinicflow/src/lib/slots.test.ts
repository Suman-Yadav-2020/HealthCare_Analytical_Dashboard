import { describe, it, expect } from "vitest";
import { freeSlots, slotsForDate } from "./slots";

const DAY = new Date("2026-12-10T00:00:00");

describe("slotsForDate", () => {
  it("generates 16 half-hour slots from 09:00 to 16:30", () => {
    const slots = slotsForDate(DAY);
    expect(slots).toHaveLength(16);
    expect(slots[0].getHours()).toBe(9);
    expect(slots.at(-1)?.getHours()).toBe(16);
    expect(slots.at(-1)?.getMinutes()).toBe(30);
  });
});

describe("freeSlots", () => {
  it("removes booked slots", () => {
    const booked = [new Date("2026-12-10T09:00:00"), new Date("2026-12-10T09:30:00")];
    const free = freeSlots(DAY, booked);
    expect(free).toHaveLength(14);
    expect(free[0].getHours()).toBe(10);
  });
});
