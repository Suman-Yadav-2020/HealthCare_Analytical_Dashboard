import type { NextRequest } from "next/server";
import { getMockAppointments } from "@/lib/mock-data";

export async function GET(request: NextRequest) {
  const department = request.nextUrl.searchParams.get("department");
  const appointments = getMockAppointments();

  const filtered = department
    ? appointments.filter(
        (appointment) =>
          appointment.department.toLowerCase() === department.toLowerCase()
      )
    : appointments;

  return Response.json(filtered);
}
