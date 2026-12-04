export const departments = [
  "Cardiology",
  "Dermatology",
  "Neurology",
  "Orthopedics",
  "Pediatrics",
] as const;

export const appointmentStatuses = [
  "scheduled",
  "checked-in",
  "completed",
  "cancelled",
  "no-show",
] as const;

export type Department = (typeof departments)[number];
export type AppointmentStatus = (typeof appointmentStatuses)[number];

export type NoShowRisk = {
  score: number;
  band: "low" | "medium" | "high";
  reason: string;
};

export type Appointment = {
  id: string;
  patient: { id: number; name: string } | null;
  department: Department;
  date: string;
  status: AppointmentStatus;
  waitTimeMinutes: number;
  noShowRisk?: NoShowRisk;
};

// Fixed start date so the fake data is the same on every request.
const START_DATE = Date.UTC(2026, 11, 1, 9, 0);
const HOUR_MS = 60 * 60 * 1000;

export function getMockAppointments(): Appointment[] {
  return Array.from({ length: 20 }, (_, i) => ({
    id: `apt-${String(i + 1).padStart(3, "0")}`,
    patient: null,
    department: departments[i % departments.length],
    date: new Date(START_DATE + i * 5 * HOUR_MS).toISOString(),
    status: appointmentStatuses[i % appointmentStatuses.length],
    waitTimeMinutes: 5 + ((i * 7) % 40),
  }));
}
