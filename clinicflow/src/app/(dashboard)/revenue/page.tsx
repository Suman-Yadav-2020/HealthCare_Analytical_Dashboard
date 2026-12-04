"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";

type RevenuePoint = {
  month: string;
  billed?: number;
  collected?: number;
  outstanding?: number;
  forecast: number | null;
};
type RevenueReport = {
  series: RevenuePoint[];
  kpis: {
    billed: number;
    collected: number;
    outstanding: number;
    collectionRate: number;
  };
};

const dollars = (v: number) => `$${v.toLocaleString()}`;

export default function RevenuePage() {
  const { data, isPending, isError, error } = useQuery<RevenueReport>({
    queryKey: ["revenue"],
    queryFn: async () => {
      const res = await fetch("/api/revenue");
      if (!res.ok) throw new Error(`Failed to load revenue (${res.status})`);
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-6">
      <h2 className="font-medium">Revenue</h2>

      {isPending && (
        <p className="text-sm text-muted-foreground">Loading revenue...</p>
      )}
      {isError && <p className="text-sm text-destructive">{error.message}</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {(
              [
                ["Billed", dollars(data.kpis.billed)],
                ["Collected", dollars(data.kpis.collected)],
                ["Outstanding", dollars(data.kpis.outstanding)],
                ["Collection rate", `${data.kpis.collectionRate}%`],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-lg font-semibold">{value}</p>
              </div>
            ))}
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.series}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis tickFormatter={dollars} />
                <Tooltip formatter={(v) => (typeof v === "number" ? dollars(v) : v)} />
                <Legend />
                <Bar dataKey="billed" name="Billed" fill="var(--color-primary, #3b82f6)" />
                <Bar dataKey="collected" name="Collected" fill="#22c55e" />
                <Line
                  dataKey="forecast"
                  name="Forecast"
                  stroke="#f59e0b"
                  strokeDasharray="6 4"
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted-foreground">
            Forecast is a linear trend over billed revenue — computed, not
            guessed by the model.
          </p>
        </>
      )}
    </section>
  );
}
