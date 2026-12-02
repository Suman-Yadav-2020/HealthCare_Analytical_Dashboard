import { config } from "dotenv";
// Next.js keeps secrets in .env.local; load it for standalone runs.
config({ path: ".env.local" });

import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const DEPARTMENTS = [
  "Cardiology",
  "Dermatology",
  "Neurology",
  "Orthopedics",
  "Pediatrics",
];
const STATUSES = ["scheduled", "checked-in", "completed", "cancelled"];
const APPOINTMENT_COUNT = 200;
// Same anchor as mock-data.ts so dates land in the dashboard's range.
const START_MS = Date.UTC(2026, 11, 1, 8, 0);

// Deterministic RNG so reseeds produce the same data.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.appointment.deleteMany();
  await prisma.department.deleteMany();

  const departments = await prisma.department.createManyAndReturn({
    data: DEPARTMENTS.map((name) => ({ name })),
  });

  const rand = mulberry32(42);
  const data = Array.from({ length: APPOINTMENT_COUNT }, (_, i) => ({
    departmentId: departments[i % departments.length].id,
    scheduledAt: new Date(
      START_MS +
        Math.floor(rand() * 30 * 24) * 3_600_000 +
        Math.floor(rand() * 60) * 60_000
    ),
    status: STATUSES[Math.floor(rand() * STATUSES.length)],
    waitMinutes: 5 + Math.floor(rand() * 40),
  }));
  await prisma.appointment.createMany({ data });

  console.log(`Seeded ${departments.length} departments, ${data.length} appointments`);
}

main().finally(() => prisma.$disconnect());
