import { useQuery } from "@tanstack/react-query";
import type { Appointment } from "@/lib/mock-data";

const FIVE_MINUTES = 5 * 60 * 1000;

async function fetchAppointments(department: string): Promise<Appointment[]> {
  const query = department ? `?department=${encodeURIComponent(department)}` : "";
  const response = await fetch(`/api/appointments${query}`);
  if (!response.ok) {
    throw new Error(`Failed to load appointments (${response.status})`);
  }
  return response.json();
}

export function useAppointments(department: string) {
  return useQuery({
    // Each department gets its own cache entry.
    queryKey: ["appointments", department],
    queryFn: () => fetchAppointments(department),
    staleTime: FIVE_MINUTES,
  });
}
