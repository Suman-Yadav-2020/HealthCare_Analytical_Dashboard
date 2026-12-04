import { auth } from "@/auth";
import prisma from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Doctors only see patients who visited their department, and counts are
  // computed on in-scope appointments only.
  const scope =
    session.user.role === "DOCTOR"
      ? { departmentId: session.user.departmentId ?? -1 }
      : null;

  const patients = await prisma.patient.findMany({
    where: scope ? { appointments: { some: scope } } : undefined,
    orderBy: { name: "asc" },
    include: {
      appointments: {
        where: scope ?? undefined,
        select: { status: true, scheduledAt: true },
      },
    },
  });

  const now = new Date();
  return Response.json(
    patients.map((p) => {
      const past = p.appointments.filter(
        (a) => a.scheduledAt < now && a.status !== "cancelled"
      );
      const upcoming = p.appointments.filter(
        (a) => a.scheduledAt >= now && a.status === "scheduled"
      ).length;
      const noShows = past.filter((a) => a.status === "no-show").length;
      return {
        id: p.id,
        name: p.name,
        phone: p.phone,
        visits: past.length,
        upcoming,
        noShows,
        noShowRate: past.length ? noShows / past.length : null,
      };
    })
  );
}
