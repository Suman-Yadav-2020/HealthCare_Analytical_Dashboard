// Clinic hours: 9:00-17:00, 30-minute slots.
const START_HOUR = 9;
const END_HOUR = 17;
const SLOT_MS = 30 * 60_000;

export function slotsForDate(date: Date): Date[] {
  const start = new Date(date);
  start.setHours(START_HOUR, 0, 0, 0);
  const end = new Date(date);
  end.setHours(END_HOUR, 0, 0, 0);
  const slots: Date[] = [];
  for (let t = start.getTime(); t < end.getTime(); t += SLOT_MS) {
    slots.push(new Date(t));
  }
  return slots;
}

export function freeSlots(date: Date, booked: Date[]): Date[] {
  const taken = new Set(booked.map((b) => b.getTime()));
  return slotsForDate(date).filter((s) => !taken.has(s.getTime()));
}
