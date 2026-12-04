import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { scoreNoShow } from "@/lib/no-show-risk";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) {
    return Response.json({ error: "Invalid patient id" }, { status: 400 });
  }

  const scope =
    session.user.role === "DOCTOR"
      ? { departmentId: session.user.departmentId ?? -1 }
      : null;

  const patient = await prisma.patient.findFirst({
    // Doctors can only open patients who visited their department.
    where: { id, ...(scope ? { appointments: { some: scope } } : {}) },
    include: {
      appointments: {
        where: scope ?? undefined,
        orderBy: { scheduledAt: "desc" },
        include: { department: { select: { name: true } } },
      },
      notes: {
        where: scope ? { appointment: scope } : undefined,
        orderBy: { createdAt: "desc" },
        include: {
          appointment: { select: { department: { select: { name: true } } } },
        },
      },
    },
  });
  if (!patient) {
    return Response.json({ error: "Patient not found" }, { status: 404 });
  }

  const now = new Date();
  const past = patient.appointments.filter(
    (a) => a.scheduledAt < now && a.status !== "cancelled"
  );
  const noShows = past.filter((a) => a.status === "no-show").length;
  const rate = past.length ? noShows / past.length : null;

  return Response.json({
    id: patient.id,
    name: patient.name,
    phone: patient.phone,
    stats: {
      visits: past.length,
      upcoming: patient.appointments.filter(
        (a) => a.scheduledAt >= now && a.status === "scheduled"
      ).length,
      noShows,
      noShowRate: rate,
    },
    appointments: patient.appointments.map((a) => ({
      id: a.id,
      department: a.department.name,
      date: a.scheduledAt.toISOString(),
      status: a.status,
      waitTimeMinutes: a.waitMinutes,
      bookedVia: a.bookedVia,
      noShowRisk:
        a.status === "scheduled" && a.scheduledAt > now
          ? scoreNoShow({
              patientNoShowRate: rate,
              baselineRate: rate ?? 0.1,
              leadDays:
                (a.scheduledAt.getTime() - a.createdAt.getTime()) / 86_400_000,
              hour: a.scheduledAt.getHours(),
            })
          : undefined,
    })),
    notes: patient.notes.map((n) => ({
      id: n.id,
      author: n.author,
      department: n.appointment.department.name,
      createdAt: n.createdAt.toISOString(),
      body: n.body,
    })),
  });
}
