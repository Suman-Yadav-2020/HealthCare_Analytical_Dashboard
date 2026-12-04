"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { departments } from "@/lib/mock-data";
import { useAppointments } from "@/hooks/use-appointments";
import { RiskBadge, StatusBadge } from "@/components/dashboard/status-badge";

function AppointmentsView() {
  const searchParams = useSearchParams();
  const urlDepartment = searchParams.get("department") ?? "";
  // Match the param to a canonical option so the select reflects it.
  const initialDepartment =
    departments.find(
      (name) => name.toLowerCase() === urlDepartment.toLowerCase()
    ) ?? urlDepartment;
  const [department, setDepartment] = useState(initialDepartment);
  const limit = searchParams.get("limit") ?? "";
  const { data, isPending, isError, error, isFetching } = useAppointments(
    department,
    limit
  );

  return (
    <section className="flex flex-col gap-4 rounded-xl border bg-card p-6">
      <div className="flex items-center gap-3">
        <label htmlFor="department" className="text-sm font-medium">
          Department
        </label>
        <select
          id="department"
          value={department}
          onChange={(event) => setDepartment(event.target.value)}
          className="h-8 rounded-lg border bg-background px-2 text-sm"
        >
          <option value="">All departments</option>
          {departments.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        {isFetching && !isPending && (
          <span className="text-sm text-muted-foreground">Updating...</span>
        )}
      </div>

      {isPending && <p className="text-sm text-muted-foreground">Loading appointments...</p>}
      {isError && <p className="text-sm text-destructive">{error.message}</p>}

      {data && (
        <table className="w-full text-left text-sm">
          <thead className="border-b text-muted-foreground">
            <tr>
              <th className="py-2 font-medium">ID</th>
              <th className="py-2 font-medium">Patient</th>
              <th className="py-2 font-medium">Department</th>
              <th className="py-2 font-medium">Date</th>
              <th className="py-2 font-medium">Status</th>
              <th className="py-2 font-medium">Wait (min)</th>
              <th className="py-2 font-medium">No-show risk</th>
            </tr>
          </thead>
          <tbody>
            {data.map((appointment) => (
              <tr key={appointment.id} className="border-b last:border-0">
                <td className="py-2">{appointment.id}</td>
                <td className="py-2">
                  {appointment.patient ? (
                    <Link
                      href={`/patients/${appointment.patient.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {appointment.patient.name}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="py-2">{appointment.department}</td>
                <td className="py-2">{new Date(appointment.date).toLocaleString()}</td>
                <td className="py-2">
                  <StatusBadge status={appointment.status} />
                </td>
                <td className="py-2">{appointment.waitTimeMinutes}</td>
                <td className="py-2">
                  <RiskBadge risk={appointment.noShowRisk} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default function AppointmentsPage() {
  return (
    <Suspense>
      <AppointmentsView />
    </Suspense>
  );
}
