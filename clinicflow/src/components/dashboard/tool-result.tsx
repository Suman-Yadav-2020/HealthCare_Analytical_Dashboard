"use client";

import type { ReactNode } from "react";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { StatusBadge } from "./status-badge";

type Send = (msg: { text: string }) => void;
export type ToolPart = { type: string; output?: unknown };

const obj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" ? v : 0);
const arr = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter(obj) : [];

function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="mt-1 block rounded-lg border bg-background p-3">
      <span className="mb-2 block text-xs italic text-muted-foreground">
        [{label}]
      </span>
      {children}
    </span>
  );
}

function DepartmentsSelect({
  output,
  send,
  busy,
}: {
  output: unknown;
  send: Send;
  busy: boolean;
}) {
  if (!Array.isArray(output)) return null;
  const names = output.filter((d): d is string => typeof d === "string");
  return (
    <span className="mt-1 flex items-center gap-2">
      <span className="text-xs italic text-muted-foreground">
        [listDepartments]
      </span>
      <select
        aria-label="Choose a department"
        className="h-8 rounded-lg border bg-background px-2 text-sm"
        defaultValue=""
        disabled={busy}
        onChange={(e) => {
          const dept = e.currentTarget.value;
          if (dept) send({ text: dept });
        }}
      >
        <option value="" disabled>
          Choose a department...
        </option>
        {names.map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
    </span>
  );
}

function StatsResult({ output }: { output: unknown }) {
  if (!obj(output) || !obj(output.byStatus)) return null;
  return (
    <Frame label="getAppointmentStats">
      <span className="text-xs text-muted-foreground">
        {str(output.department)}
      </span>
      <span className="mt-1 block text-sm">
        <b>{num(output.total)}</b> appointments · avg wait{" "}
        {num(output.avgWaitMinutes)}m
      </span>
      <span className="mt-2 flex flex-wrap gap-3">
        {Object.entries(output.byStatus).map(([s, c]) => (
          <span key={s} className="flex items-center gap-1 text-sm">
            <StatusBadge status={s} />
            <b>{num(c)}</b>
          </span>
        ))}
      </span>
    </Frame>
  );
}

function RevenueResult({ output }: { output: unknown }) {
  if (!obj(output) || !Array.isArray(output.series) || !obj(output.kpis))
    return null;
  const kpis = output.kpis;
  return (
    <Frame label="getRevenueSummary">
      <span className="flex flex-wrap gap-3 text-sm">
        <span>
          Billed <b>${num(kpis.billed).toLocaleString()}</b>
        </span>
        <span>
          Collected <b>${num(kpis.collected).toLocaleString()}</b>
        </span>
        <span>
          Rate <b>{num(kpis.collectionRate)}%</b>
        </span>
      </span>
      <span className="mt-2 block h-36">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={output.series}>
            <XAxis dataKey="month" fontSize={11} />
            <YAxis fontSize={11} tickFormatter={(v) => `$${v / 1000}k`} />
            <Tooltip
              formatter={(v) =>
                typeof v === "number" ? `$${v.toLocaleString()}` : v
              }
            />
            <Bar dataKey="billed" name="Billed" fill="#3b82f6" />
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
      </span>
    </Frame>
  );
}

function SlotsResult({
  output,
  send,
  busy,
}: {
  output: unknown;
  send: Send;
  busy: boolean;
}) {
  if (!obj(output) || !Array.isArray(output.free)) return null;
  const dept = str(output.department);
  const date = str(output.date);
  const times = output.free.filter(
    (t): t is string => typeof t === "string"
  );
  return (
    <Frame label="getAvailableSlots">
      <span className="text-xs text-muted-foreground">
        {dept} · {date}
      </span>
      {times.length === 0 ? (
        <span className="mt-1 block text-sm">No free slots this day.</span>
      ) : (
        <span className="mt-2 flex flex-wrap gap-1.5">
          {times.map((t) => (
            <button
              key={t}
              type="button"
              disabled={busy}
              onClick={() =>
                send({ text: `Book ${dept} on ${date} at ${t}` })
              }
              className="rounded-md border bg-muted px-2 py-1 text-xs font-medium hover:bg-accent disabled:opacity-50"
            >
              {t}
            </button>
          ))}
        </span>
      )}
    </Frame>
  );
}

function NotesResult({
  output,
  send,
  busy,
}: {
  output: unknown;
  send: Send;
  busy: boolean;
}) {
  const notes = arr(output);
  if (notes.length === 0) return null;
  return (
    <Frame label="listClinicalNotes">
      <span className="block space-y-2">
        {notes.map((n) => (
          <span key={num(n.id)} className="flex items-start gap-2 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block font-medium">
                #{num(n.id)} {str(n.patient)} · {str(n.department)}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {str(n.preview)}
              </span>
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                send({ text: `Summarize clinical note ${num(n.id)}` })
              }
              className="shrink-0 rounded-md border px-2 py-1 text-xs hover:bg-accent disabled:opacity-50"
            >
              Summarize
            </button>
          </span>
        ))}
      </span>
    </Frame>
  );
}

function NoteResult({ output }: { output: unknown }) {
  if (!obj(output) || !str(output.body)) return null;
  return (
    <Frame label="summarizeNote">
      <span className="text-xs text-muted-foreground">
        {str(output.patient)} · {str(output.department)} · {str(output.author)} ·{" "}
        {str(output.createdAt)}
      </span>
      <span className="mt-1 block text-xs text-muted-foreground">
        {str(output.body)}
      </span>
    </Frame>
  );
}

function TriageResult({ output }: { output: unknown }) {
  if (!obj(output) || typeof output.emergency !== "boolean") return null;
  const emergency = output.emergency;
  const best = arr(output.matches)[0];
  return (
    <span
      className={`mt-1 block rounded-lg border-l-4 p-3 ${
        emergency
          ? "border-destructive bg-red-50"
          : "border-blue-500 bg-blue-50"
      }`}
    >
      <span className="block text-sm font-medium">
        {emergency
          ? "Emergency signals detected"
          : best
            ? `Best fit: ${str(best.department)}`
            : "No matching department"}
      </span>
      <span className="mt-1 block text-xs text-muted-foreground">
        {str(output.guidance)}
      </span>
    </span>
  );
}

function BookedResult({ output }: { output: unknown }) {
  if (!obj(output) || output.booked !== true) return null;
  return (
    <span className="mt-1 block rounded-lg border-l-4 border-green-500 bg-green-50 p-3 text-sm">
      Booked #{num(output.appointmentId)} — {str(output.patient)} ·{" "}
      {str(output.department)} ·{" "}
      {new Date(str(output.scheduledAt)).toLocaleString()}
    </span>
  );
}

export function ToolResult({
  part,
  sendMessage,
  busy,
}: {
  part: ToolPart;
  sendMessage: Send;
  busy: boolean;
}) {
  const name = part.type.slice(5);
  // Still executing — show the muted marker until output arrives.
  if (part.output === undefined) {
    return (
      <span className="text-xs italic text-muted-foreground">[{name}]</span>
    );
  }
  if (obj(part.output) && typeof part.output.error === "string") {
    return (
      <span className="text-xs text-destructive">
        [{name}] {part.output.error}
      </span>
    );
  }
  switch (part.type) {
    case "tool-listDepartments":
      return (
        <DepartmentsSelect output={part.output} send={sendMessage} busy={busy} />
      );
    case "tool-getAppointmentStats":
      return <StatsResult output={part.output} />;
    case "tool-getRevenueSummary":
      return <RevenueResult output={part.output} />;
    case "tool-getAvailableSlots":
      return <SlotsResult output={part.output} send={sendMessage} busy={busy} />;
    case "tool-listClinicalNotes":
      return <NotesResult output={part.output} send={sendMessage} busy={busy} />;
    case "tool-summarizeNote":
      return <NoteResult output={part.output} />;
    case "tool-routeSymptoms":
      return <TriageResult output={part.output} />;
    case "tool-bookAppointment":
      return <BookedResult output={part.output} />;
    default:
      return (
        <span className="text-xs italic text-muted-foreground">[{name}]</span>
      );
  }
}
