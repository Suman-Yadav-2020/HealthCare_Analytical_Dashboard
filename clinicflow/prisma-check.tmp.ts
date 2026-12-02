import prisma from "./src/lib/prisma";

const [departments, appointments] = await Promise.all([
  prisma.department.count(),
  prisma.appointment.count(),
]);
console.log({ departments, appointments });
await prisma.$disconnect();
