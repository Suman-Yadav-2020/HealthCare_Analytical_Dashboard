const STATUS_STYLES: Record<string, string> = {
  completed: "bg-green-100 text-green-700",
  "checked-in": "bg-amber-100 text-amber-700",
  scheduled: "bg-blue-100 text-blue-700",
  cancelled: "bg-muted text-muted-foreground",
  "no-show": "bg-red-100 text-red-700",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[status] ?? "bg-muted"}`}
    >
      {status}
    </span>
  );
}

export function RiskBadge({
  risk,
}: {
  risk?: { band: string; score: number; reason: string } | null;
}) {
  if (!risk) return <span className="text-muted-foreground">—</span>;
  return (
    <span
      title={risk.reason}
      className={
        risk.band === "high"
          ? "font-medium text-destructive"
          : risk.band === "medium"
            ? "text-amber-600"
            : "text-muted-foreground"
      }
    >
      {risk.band} ({risk.score})
    </span>
  );
}
