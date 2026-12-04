import type { NextRequest } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { appointmentsQuery } from "@/lib/schemas";
import { scoreNoShow } from "@/lib/no-show-risk";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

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

  // Doctors only see their own department; admins can filter or see all.
  const where =
    session.user.role === "DOCTOR"
      ? { departmentId: session.user.departmentId ?? -1 }
      : department
        ? { department: { name: { equals: department, mode: "insensitive" as const } } }
        : undefined;

  const appointments = await prisma.appointment.findMany({
    where,
    include: {
      department: true,
      patient: { select: { id: true, name: true } },
    },
    orderBy: { scheduledAt: "desc" },
    take: limit,
  });

  // No-show risk applies only to upcoming scheduled appointments.
  const now = new Date();
  const patientIds = [
    ...new Set(
      appointments
        .filter((a) => a.status === "scheduled" && a.scheduledAt > now)
        .map((a) => a.patientId)
        .filter((id): id is number => id != null)
    ),
  ];
  const [historyByPatient, baselineRows] = await Promise.all([
    patientIds.length
      ? prisma.appointment.groupBy({
          by: ["patientId", "status"],
          where: {
            patientId: { in: patientIds },
            scheduledAt: { lt: now },
            // Doctors' history lookups stay inside their own department.
            ...(session.user.role === "DOCTOR"
              ? { departmentId: session.user.departmentId ?? -1 }
              : {}),
          },
          _count: { _all: true },
        })
      : [],
    prisma.appointment.groupBy({
      by: ["status"],
      where: { scheduledAt: { lt: now } },
      _count: { _all: true },
    }),
  ]);

  const history = new Map<number, { total: number; noShows: number }>();
  for (const row of historyByPatient) {
    const entry = history.get(row.patientId ?? -1) ?? { total: 0, noShows: 0 };
    entry.total += row._count._all;
    if (row.status === "no-show") entry.noShows += row._count._all;
    history.set(row.patientId ?? -1, entry);
  }
  const baselineTotal = baselineRows.reduce((s, r) => s + r._count._all, 0);
  const baselineNoShows =
    baselineRows.find((r) => r.status === "no-show")?._count._all ?? 0;
  const baselineRate = baselineTotal ? baselineNoShows / baselineTotal : 0.1;

  // Keep the same response shape the UI got from mock-data.ts.
  return Response.json(
    appointments.map((appointment) => {
      const patient = appointment.patientId
        ? history.get(appointment.patientId)
        : undefined;
      const upcoming =
        appointment.status === "scheduled" && appointment.scheduledAt > now;
      const noShowRisk =
        upcoming && appointment.patientId
          ? scoreNoShow({
              patientNoShowRate: patient
                ? patient.noShows / patient.total
                : null,
              baselineRate,
              leadDays:
                (appointment.scheduledAt.getTime() -
                  appointment.createdAt.getTime()) /
                86_400_000,
              hour: appointment.scheduledAt.getHours(),
            })
          : undefined;
      return {
        id: `apt-${String(appointment.id).padStart(3, "0")}`,
        patient: appointment.patient,
        department: appointment.department.name,
        date: appointment.scheduledAt.toISOString(),
        status: appointment.status,
        waitTimeMinutes: appointment.waitMinutes,
        noShowRisk,
      };
    })
  );
}
