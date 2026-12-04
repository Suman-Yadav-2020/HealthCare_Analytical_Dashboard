"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { RiskBadge, StatusBadge } from "@/components/dashboard/status-badge";

type PatientDetail = {
  id: number;
  name: string;
  phone: string | null;
  stats: {
    visits: number;
    upcoming: number;
    noShows: number;
    noShowRate: number | null;
  };
  appointments: {
    id: number;
    department: string;
    date: string;
    status: string;
    waitTimeMinutes: number;
    bookedVia: string;
    noShowRisk?: { band: string; score: number; reason: string };
  }[];
  notes: {
    id: number;
    author: string;
    department: string;
    createdAt: string;
    body: string;
  }[];
};

function PatientDetailView() {
  const { id } = useParams<{ id: string }>();
  const { data, isPending, isError, error } = useQuery<PatientDetail>({
    queryKey: ["patients", id],
    queryFn: async () => {
      const res = await fetch(`/api/patients/${id}`);
      if (!res.ok) throw new Error(`Failed to load patient (${res.status})`);
      return res.json();
    },
    staleTime: 60 * 1000,
  });

  if (isPending) {
    return (
      <section className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
        Loading patient...
      </section>
    );
  }
  if (isError) {
    return (
      <section className="rounded-xl border bg-card p-6 text-sm text-destructive">
        {error.message}
      </section>
    );
  }
  if (!data) return null;

  const { stats } = data;
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border bg-card p-6">
        <Link
          href="/patients"
          className="text-sm text-muted-foreground hover:underline"
        >
          ← Patients
        </Link>
        <div className="mt-2 flex flex-wrap items-baseline gap-3">
          <h2 className="text-lg font-medium">{data.name}</h2>
          <span className="text-sm text-muted-foreground">
            {data.phone ?? "no phone on file"}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          {(
            [
              ["Visits", String(stats.visits)],
              ["Upcoming", String(stats.upcoming)],
              [
                "No-show rate",
                stats.noShowRate === null
                  ? "—"
                  : `${Math.round(stats.noShowRate * 100)}%`,
              ],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="rounded-lg border px-3 py-2">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="font-semibold">{value}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border bg-card p-6">
        <h3 className="font-medium">Appointments</h3>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="border-b text-muted-foreground">
            <tr>
              <th className="py-2 font-medium">ID</th>
              <th className="py-2 font-medium">Department</th>
              <th className="py-2 font-medium">Date</th>
              <th className="py-2 font-medium">Status</th>
              <th className="py-2 font-medium">Via</th>
              <th className="py-2 font-medium">No-show risk</th>
            </tr>
          </thead>
          <tbody>
            {data.appointments.map((a) => (
              <tr key={a.id} className="border-b last:border-0">
                <td className="py-2">{a.id}</td>
                <td className="py-2">{a.department}</td>
                <td className="py-2">{new Date(a.date).toLocaleString()}</td>
                <td className="py-2">
                  <StatusBadge status={a.status} />
                </td>
                <td className="py-2 capitalize text-muted-foreground">
                  {a.bookedVia}
                </td>
                <td className="py-2">
                  <RiskBadge risk={a.noShowRisk} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-xl border bg-card p-6">
        <h3 className="font-medium">Clinical notes</h3>
        {data.notes.length === 0 && (
          <p className="mt-2 text-sm text-muted-foreground">No notes yet.</p>
        )}
        <div className="mt-3 flex flex-col gap-3">
          {data.notes.map((n) => (
            <article key={n.id} className="rounded-lg border p-3 text-sm">
              <header className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{n.author}</span>
                <span>{n.department}</span>
                <span>{new Date(n.createdAt).toLocaleDateString()}</span>
              </header>
              <p className="mt-2 whitespace-pre-wrap">{n.body}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function PatientDetailPage() {
  return (
    <Suspense>
      <PatientDetailView />
    </Suspense>
  );
}
