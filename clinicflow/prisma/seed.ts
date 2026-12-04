import { config } from "dotenv";
// Next.js keeps secrets in .env.local; load it for standalone runs.
config({ path: ".env.local" });

import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const DEPARTMENTS = [
  "Cardiology",
  "Dermatology",
  "Neurology",
  "Orthopedics",
  "Pediatrics",
];
// Outcomes for past appointments; future ones are always "scheduled".
const OUTCOMES = ["checked-in", "completed", "cancelled", "no-show"];
const APPOINTMENT_COUNT = 200;
const PATIENT_COUNT = 40;
// Department visit fee in cents, used for invoices.
const FEE_CENTS: Record<string, number> = {
  Cardiology: 18000,
  Dermatology: 12000,
  Neurology: 20000,
  Orthopedics: 15000,
  Pediatrics: 10000,
};
const NOTE_TEMPLATES: Record<string, string> = {
  Cardiology:
    "S: chest tightness on exertion for 2 weeks. O: BP 138/88, ECG normal sinus rhythm. A: possible stable angina. P: stress test ordered, review in 2 weeks.",
  Dermatology:
    "S: itchy rash on forearms for a month. O: erythematous patches, no infection. A: eczema flare. P: topical steroid, follow-up if no improvement.",
  Neurology:
    "S: recurring headaches, worse in mornings. O: neuro exam normal, no papilledema. A: tension-type headache likely. P: diary, hydration, review in 4 weeks.",
  Orthopedics:
    "S: knee pain after running. O: mild swelling, full range of motion. A: patellofemoral pain. P: physio referral, reduce mileage.",
  Pediatrics:
    "S: fever and ear tugging for 2 days. O: red tympanic membrane left ear. A: otitis media. P: analgesia, safety-net advice given.",
};
const AUTHORS = ["Dr. Rao", "Dr. Chen", "Dr. Okafor", "Dr. Novak"];

// Deterministic RNG so reseeds produce the same data.
function mulberry32(seed: number) {
  return () => {
    seed = Math.imul(seed, 1);
    seed = Math.imul(seed + 0x6d2b79f5, 1);
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.clinicalNote.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.user.deleteMany();
  await prisma.department.deleteMany();

  const departments = await prisma.department.createManyAndReturn({
    data: DEPARTMENTS.map((name) => ({ name })),
  });

  const rand = mulberry32(42);

  // ~10% of patients are "flaky" so the risk model has signal to find.
  const patients = await prisma.patient.createManyAndReturn({
    data: Array.from({ length: PATIENT_COUNT }, (_, i) => ({
      name: `Patient ${String(i + 1).padStart(3, "0")}`,
      phone: `555-01${String(i).padStart(2, "0")}`,
    })),
  });
  const noShowPropensity = patients.map((_, i) => {
    const bucket = i % 10;
    if (bucket === 9) return 0.3 + rand() * 0.3; // flaky: 30-60%
    if (bucket >= 7) return 0.1 + rand() * 0.15; // moderate: 10-25%
    return rand() * 0.08; // reliable: 0-8%
  });
  const outcomeFor = (patientIndex: number) => {
    const r = rand();
    if (r < noShowPropensity[patientIndex]) return "no-show";
    return OUTCOMES[Math.floor(rand() * (OUTCOMES.length - 1))];
  };

  // ~75% of appointments in the past (history for predictions and revenue),
  // ~25% in the future (the upcoming list and chatbot bookings).
  const PAST_MS = Date.UTC(2026, 9, 15, 8, 0); // Oct 15
  const FUTURE_MS = Date.UTC(2026, 11, 5, 8, 0); // Dec 5
  const appointments = await prisma.appointment.createManyAndReturn({
    data: Array.from({ length: APPOINTMENT_COUNT }, (_, i) => {
      const isPast = i % 4 !== 0;
      const base = isPast ? PAST_MS : FUTURE_MS;
      const spanDays = isPast ? 50 : 25;
      const scheduledAt = new Date(
        base +
          Math.floor(rand() * spanDays * 24) * 3_600_000 +
          Math.floor(rand() * 60) * 60_000
      );
      const patientIndex = Math.floor(rand() * patients.length);
      return {
        departmentId: departments[i % departments.length].id,
        patientId: patients[patientIndex].id,
        scheduledAt,
        createdAt: new Date(
          scheduledAt.getTime() - Math.floor(rand() * 21 + 1) * 86_400_000
        ),
        status: isPast ? outcomeFor(patientIndex) : "scheduled",
        waitMinutes: 5 + Math.floor(rand() * 40),
        bookedVia: rand() < 0.15 ? "chatbot" : "staff",
      };
    }),
  });

  // Invoice every completed/checked-in appointment; notes on ~30% of them.
  const completed = appointments.filter(
    (a) => a.status === "completed" || a.status === "checked-in"
  );
  const deptName = new Map(departments.map((d) => [d.id, d.name]));
  const now = Date.now();
  await prisma.invoice.createMany({
    data: completed.map((a) => {
      const daysOld = (now - a.scheduledAt.getTime()) / 86_400_000;
      const paid = rand() < 0.75;
      let status = "pending";
      if (paid) status = "paid";
      else if (daysOld > 14) status = "overdue";
      return {
        appointmentId: a.id,
        amountCents:
          (FEE_CENTS[deptName.get(a.departmentId) ?? ""] ?? 10000) +
          Math.floor(rand() * 40) * 100,
        issuedAt: a.scheduledAt,
        status,
        paidAt: paid
          ? new Date(a.scheduledAt.getTime() + Math.floor(rand() * 10) * 86_400_000)
          : null,
      };
    }),
  });
  const noted = completed.filter(() => rand() < 0.3);
  await prisma.clinicalNote.createMany({
    data: noted.map((a) => ({
      appointmentId: a.id,
      patientId: a.patientId,
      author: AUTHORS[Math.floor(rand() * AUTHORS.length)],
      body: NOTE_TEMPLATES[deptName.get(a.departmentId) ?? ""] ?? "",
      createdAt: a.scheduledAt,
    })),
  });

  // Demo users — fake credentials, bcrypt-hashed. See README.
  const [adminHash, doctorHash] = await Promise.all([
    bcrypt.hash("admin123", 10),
    bcrypt.hash("doctor123", 10),
  ]);
  await prisma.user.createMany({
    data: [
      {
        email: "admin@clinicflow.test",
        name: "Demo Admin",
        passwordHash: adminHash,
        role: "ADMIN",
      },
      {
        email: "doctor@clinicflow.test",
        name: "Demo Doctor",
        passwordHash: doctorHash,
        role: "DOCTOR",
        departmentId: departments[0].id,
      },
    ],
  });

  console.log(
    `Seeded ${departments.length} departments, ${patients.length} patients, ` +
      `${appointments.length} appointments, ${completed.length} invoices, ` +
      `${noted.length} notes, 2 users`
  );
}

main()
  .finally(() => prisma.$disconnect())
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
