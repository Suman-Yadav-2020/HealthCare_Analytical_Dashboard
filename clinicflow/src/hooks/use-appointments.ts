import { useQuery } from "@tanstack/react-query";
import type { Appointment } from "@/lib/mock-data";

const FIVE_MINUTES = 5 * 60 * 1000;

async function fetchAppointments(
  department: string,
  limit: string
): Promise<Appointment[]> {
  const params = new URLSearchParams();
  if (department) params.set("department", department);
  if (limit) params.set("limit", limit);
  const query = params.size ? `?${params}` : "";
  const response = await fetch(`/api/appointments${query}`);
  if (!response.ok) {
    throw new Error(`Failed to load appointments (${response.status})`);
  }
  return response.json();
}

export function useAppointments(department: string, limit: string = "") {
  return useQuery({
    // Each department/limit combo gets its own cache entry.
    queryKey: ["appointments", department, limit],
    queryFn: () => fetchAppointments(department, limit),
    staleTime: FIVE_MINUTES,
  });
}
