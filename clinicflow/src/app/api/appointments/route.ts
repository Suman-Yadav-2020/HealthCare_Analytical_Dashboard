import type { NextRequest } from "next/server";
import prisma from "@/lib/prisma";
import { appointmentsQuery } from "@/lib/schemas";

export async function GET(request: NextRequest) {
  const parsed = appointmentsQuery.safeParse(
    Object.fromEntries(request.nextUrl.searchParams)
  );
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid query parameters", issues: parsed.error.issues },
      { status: 400 }
    );
  }
  const { department, limit } = parsed.data;

  const appointments = await prisma.appointment.findMany({
    where: department
      ? { department: { name: { equals: department, mode: "insensitive" } } }
      : undefined,
    include: { department: true },
    orderBy: { scheduledAt: "asc" },
    take: limit,
  });

  // Keep the same response shape the UI got from mock-data.ts.
  return Response.json(
    appointments.map((appointment) => ({
      id: `apt-${String(appointment.id).padStart(3, "0")}`,
      department: appointment.department.name,
      date: appointment.scheduledAt.toISOString(),
      status: appointment.status,
      waitTimeMinutes: appointment.waitMinutes,
    }))
  );
}
