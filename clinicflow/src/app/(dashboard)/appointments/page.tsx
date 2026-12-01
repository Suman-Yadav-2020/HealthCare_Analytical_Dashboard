"use client";

import { useState } from "react";
import { departments } from "@/lib/mock-data";
import { useAppointments } from "@/hooks/use-appointments";

export default function AppointmentsPage() {
  const [department, setDepartment] = useState("");
  const { data, isPending, isError, error, isFetching } = useAppointments(department);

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
              <th className="py-2 font-medium">Department</th>
              <th className="py-2 font-medium">Date</th>
              <th className="py-2 font-medium">Status</th>
              <th className="py-2 font-medium">Wait (min)</th>
            </tr>
          </thead>
          <tbody>
            {data.map((appointment) => (
              <tr key={appointment.id} className="border-b last:border-0">
                <td className="py-2">{appointment.id}</td>
                <td className="py-2">{appointment.department}</td>
                <td className="py-2">{new Date(appointment.date).toLocaleString()}</td>
                <td className="py-2 capitalize">{appointment.status}</td>
                <td className="py-2">{appointment.waitTimeMinutes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
