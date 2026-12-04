import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { buildReport } from "@/lib/revenue";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Doctors see revenue for their own department only.
  const invoices = await prisma.invoice.findMany({
    where:
      session.user.role === "DOCTOR"
        ? { appointment: { departmentId: session.user.departmentId ?? -1 } }
        : undefined,
    select: { amountCents: true, status: true, issuedAt: true },
  });

  return Response.json(buildReport(invoices));
}
