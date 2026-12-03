import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { AskPanel } from "@/components/dashboard/ask-panel";

async function DepartmentList() {
  // auth() uses crypto before it reads cookies, so opt out of prerendering first.
  await connection();
  const session = await auth();
  // Doctors only see their own department; admins see all.
  const departments = await prisma.department.findMany({
    where:
      session?.user.role === "DOCTOR"
        ? { id: session.user.departmentId ?? -1 }
        : undefined,
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return (
    <ul aria-labelledby="departments-heading" className="mt-3 space-y-1 text-sm">
      {departments.map((department) => (
        <li key={department.id}>{department.name}</li>
      ))}
    </ul>
  );
}

export default function OverviewPage() {
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border bg-card p-6 text-muted-foreground">
        Key clinic stats will go here.
      </section>
      <section className="rounded-xl border bg-card p-6">
        <h2 id="departments-heading" className="font-medium">
          Departments
        </h2>
        <Suspense
          fallback={<p className="mt-3 text-sm text-muted-foreground">Loading departments...</p>}
        >
          <DepartmentList />
        </Suspense>
      </section>
      <AskPanel />
    </div>
  );
}
