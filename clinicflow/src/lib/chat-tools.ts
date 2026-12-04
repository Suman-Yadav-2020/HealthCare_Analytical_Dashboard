import { tool } from "ai";
import { z } from "zod";
import type { Session } from "next-auth";
import prisma from "@/lib/prisma";
import { freeSlots } from "@/lib/slots";
import { buildReport } from "@/lib/revenue";
import { routeSymptoms } from "@/lib/triage";

const departmentName = z.string().min(1).max(50);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const CLOSED = ["cancelled", "no-show"];

// Tools run on the server, so the session scopes every query: doctors are
// locked to their own department exactly like the appointments API.
export function chatTools(session: Session) {
  const doctorScope =
    session.user.role === "DOCTOR" ? (session.user.departmentId ?? -1) : null;

  const resolveDepartment = (name?: string) => {
    if (doctorScope) {
      return prisma.department.findUnique({ where: { id: doctorScope } });
    }
    if (!name) return Promise.resolve(null);
    return prisma.department.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
    });
  };

  return {
    listDepartments: tool({
      description: "List the clinic's departments",
      inputSchema: z.object({}),
      execute: async () => {
        const departments = await prisma.department.findMany({
          where: doctorScope ? { id: doctorScope } : undefined,
          select: { name: true },
          orderBy: { name: "asc" },
        });
        return departments.map((d) => d.name);
      },
    }),

    getAppointmentStats: tool({
      description:
        "Appointment counts by status and average wait time, optionally filtered by department",
      inputSchema: z.object({ department: departmentName.optional() }),
      execute: async ({ department }) => {
        const dept = await resolveDepartment(department);
        if (department && !dept) {
          return { error: `No department named ${department}` };
        }
        const where = dept ? { departmentId: dept.id } : {};
        const grouped = await prisma.appointment.groupBy({
          by: ["status"],
          where,
          _count: { _all: true },
        });
        const aggregate = await prisma.appointment.aggregate({
          where,
          _avg: { waitMinutes: true },
          _count: true,
        });
        return {
          department: dept?.name ?? "all departments",
          total: aggregate._count,
          byStatus: Object.fromEntries(
            grouped.map((g) => [g.status, g._count._all])
          ),
          avgWaitMinutes: Math.round(aggregate._avg.waitMinutes ?? 0),
        };
      },
    }),

    getRevenueSummary: tool({
      description:
        "Monthly billed/collected/outstanding revenue totals and a 3-month forecast",
      inputSchema: z.object({}),
      execute: async () => {
        const invoices = await prisma.invoice.findMany({
          where: doctorScope
            ? { appointment: { departmentId: doctorScope } }
            : undefined,
          select: { amountCents: true, status: true, issuedAt: true },
        });
        return buildReport(invoices);
      },
    }),

    listClinicalNotes: tool({
      description:
        "List recent clinical notes (id, patient, department, author, date, preview). Call this first so the user can pick a note to summarize.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(20).default(10),
      }),
      execute: async ({ limit }) => {
        const notes = await prisma.clinicalNote.findMany({
          where: doctorScope
            ? { appointment: { departmentId: doctorScope } }
            : undefined,
          orderBy: { createdAt: "desc" },
          take: limit,
          include: {
            patient: { select: { name: true } },
            appointment: { select: { department: { select: { name: true } } } },
          },
        });
        return notes.map((n) => ({
          id: n.id,
          patient: n.patient?.name ?? "unknown",
          department: n.appointment.department.name,
          author: n.author,
          createdAt: n.createdAt.toISOString().slice(0, 10),
          preview: `${n.body.slice(0, 80)}…`,
        }));
      },
    }),

    summarizeNote: tool({
      description:
        "Fetch a clinical note's full text by id. After calling this, summarize the note for the user in 2-3 short bullets.",
      inputSchema: z.object({
        noteId: z.number().int().positive(),
      }),
      execute: async ({ noteId }) => {
        const note = await prisma.clinicalNote.findFirst({
          where: {
            id: noteId,
            ...(doctorScope
              ? { appointment: { departmentId: doctorScope } }
              : {}),
          },
          include: {
            patient: { select: { name: true } },
            appointment: { select: { department: { select: { name: true } } } },
          },
        });
        if (!note) return { error: "Note not found" };
        return {
          id: note.id,
          patient: note.patient?.name ?? "unknown",
          department: note.appointment.department.name,
          author: note.author,
          createdAt: note.createdAt.toISOString().slice(0, 10),
          body: note.body,
        };
      },
    }),

    routeSymptoms: tool({
      description:
        "Route described symptoms to the best-fit department. Always call this for symptom questions — never diagnose. Returns emergency flags, department matches, and required guidance text.",
      inputSchema: z.object({
        symptoms: z.string().min(3).max(1000).describe("What the user described"),
      }),
      execute: ({ symptoms }) => routeSymptoms(symptoms),
    }),

    getAvailableSlots: tool({
      description:
        "Free 30-minute appointment slots for a department on a date (YYYY-MM-DD)",
      inputSchema: z.object({ department: departmentName, date: isoDate }),
      execute: async ({ department, date }) => {
        const dept = await resolveDepartment(department);
        if (!dept) return { error: `No department named ${department}` };
        const day = new Date(`${date}T00:00:00`);
        const nextDay = new Date(day.getTime() + 86_400_000);
        const booked = await prisma.appointment.findMany({
          where: {
            departmentId: dept.id,
            scheduledAt: { gte: day, lt: nextDay },
            status: { notIn: CLOSED },
          },
          select: { scheduledAt: true },
        });
        const free = freeSlots(
          day,
          booked.map((b) => b.scheduledAt)
        ).filter((s) => s.getTime() > Date.now());
        if (free.length === 0) return { date, department: dept.name, free: [] };
        return {
          date,
          department: dept.name,
          free: free.map((s) => s.toTimeString().slice(0, 5)),
        };
      },
    }),

    bookAppointment: tool({
      description:
        "Book an appointment for a patient. Only call with confirmed=true after the user has explicitly confirmed the department, date, time, and patient name.",
      inputSchema: z.object({
        department: departmentName,
        date: isoDate,
        time: z.string().regex(/^\d{2}:\d{2}$/),
        patientName: z.string().min(1).max(100),
        confirmed: z.boolean(),
      }),
      execute: async ({ department, date, time, patientName, confirmed }) => {
        if (!confirmed) return { error: "Booking not confirmed by the user" };
        const dept = await resolveDepartment(department);
        if (!dept) return { error: `No department named ${department}` };

        const day = new Date(`${date}T00:00:00`);
        const nextDay = new Date(day.getTime() + 86_400_000);
        const booked = await prisma.appointment.findMany({
          where: {
            departmentId: dept.id,
            scheduledAt: { gte: day, lt: nextDay },
            status: { notIn: CLOSED },
          },
          select: { scheduledAt: true },
        });
        const requested = new Date(`${date}T${time}:00`);
        const isFree = freeSlots(
          day,
          booked.map((b) => b.scheduledAt)
        ).some((s) => s.getTime() === requested.getTime());
        if (requested.getTime() <= Date.now() || !isFree) {
          return { error: "That slot is unavailable — offer the free slots" };
        }

        const patient =
          (await prisma.patient.findFirst({ where: { name: patientName } })) ??
          (await prisma.patient.create({ data: { name: patientName } }));
        const appointment = await prisma.appointment.create({
          data: {
            departmentId: dept.id,
            patientId: patient.id,
            scheduledAt: requested,
            status: "scheduled",
            waitMinutes: 0,
            bookedVia: "chatbot",
          },
        });
        return {
          booked: true,
          appointmentId: appointment.id,
          department: dept.name,
          patient: patientName,
          scheduledAt: requested.toISOString(),
        };
      },
    }),
  };
}
