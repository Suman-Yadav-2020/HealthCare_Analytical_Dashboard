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
const STATUSES = ["scheduled", "checked-in", "completed", "cancelled"];
const APPOINTMENT_COUNT = 200;
// Same anchor as mock-data.ts so dates land in the dashboard's range.
const START_MS = Date.UTC(2026, 11, 1, 8, 0);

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
  await prisma.appointment.deleteMany();
  await prisma.user.deleteMany();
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
    `Seeded ${departments.length} departments, ${data.length} appointments, 2 users`
  );
}

main()
  .finally(() => prisma.$disconnect())
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
