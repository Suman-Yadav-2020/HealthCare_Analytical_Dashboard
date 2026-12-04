"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";

type PatientRow = {
  id: number;
  name: string;
  phone: string | null;
  visits: number;
  upcoming: number;
  noShows: number;
  noShowRate: number | null;
};

function RateBadge({ rate }: { rate: number | null }) {
  if (rate === null) return <span className="text-muted-foreground">—</span>;
  const pct = Math.round(rate * 100);
  const color =
    rate >= 0.3
      ? "font-medium text-destructive"
      : rate >= 0.15
        ? "text-amber-600"
        : "text-muted-foreground";
  return <span className={color}>{pct}%</span>;
}

export default function PatientsPage() {
  const [search, setSearch] = useState("");
  const { data, isPending, isError, error } = useQuery<PatientRow[]>({
    queryKey: ["patients"],
    queryFn: async () => {
      const res = await fetch("/api/patients");
      if (!res.ok) throw new Error(`Failed to load patients (${res.status})`);
      return res.json();
    },
    staleTime: 60 * 1000,
  });

  const filtered = data?.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-6">
      <div className="flex items-center gap-3">
        <h2 className="font-medium">Patients</h2>
        {data && (
          <span className="text-sm text-muted-foreground">
            {filtered?.length} of {data.length}
          </span>
        )}
        <input
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          placeholder="Search by name..."
          aria-label="Search patients"
          className="ml-auto h-8 rounded-lg border bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>

      {isPending && (
        <p className="text-sm text-muted-foreground">Loading patients...</p>
      )}
      {isError && <p className="text-sm text-destructive">{error.message}</p>}

      {filtered && (
        <table className="w-full text-left text-sm">
          <thead className="border-b text-muted-foreground">
            <tr>
              <th className="py-2 font-medium">Patient</th>
              <th className="py-2 font-medium">Phone</th>
              <th className="py-2 font-medium">Visits</th>
              <th className="py-2 font-medium">Upcoming</th>
              <th className="py-2 font-medium">No-shows</th>
              <th className="py-2 font-medium">No-show rate</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} className="border-b last:border-0">
                <td className="py-2">
                  <Link
                    href={`/patients/${p.id}`}
                    className="font-medium text-primary hover:underline"
                  >
                    {p.name}
                  </Link>
                </td>
                <td className="py-2 text-muted-foreground">{p.phone ?? "—"}</td>
                <td className="py-2">{p.visits}</td>
                <td className="py-2">{p.upcoming}</td>
                <td className="py-2">{p.noShows}</td>
                <td className="py-2">
                  <RateBadge rate={p.noShowRate} />
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-muted-foreground">
                  No patients match &quot;{search}&quot;.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </section>
  );
}
