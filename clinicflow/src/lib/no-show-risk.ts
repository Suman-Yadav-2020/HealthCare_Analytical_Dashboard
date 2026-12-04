export type NoShowRisk = {
  // 0..1 weighted score; not a calibrated probability.
  score: number;
  band: "low" | "medium" | "high";
  reason: string;
};

// Heuristic scorer: three weighted factors, chosen to be explainable.
// History dominates — a patient's own record is the best predictor.
const HISTORY_WEIGHT = 0.5;
const LEAD_WEIGHT = 0.3;
const SLOT_WEIGHT = 0.2;

export function scoreNoShow(input: {
  // Patient's past no-show rate (0..1); null when they have no history.
  patientNoShowRate: number | null;
  // Clinic-wide no-show rate, used as the prior for new patients.
  baselineRate: number;
  // Days between booking and the appointment (lead time).
  leadDays: number;
  // Hour the slot starts at (0-23).
  hour: number;
}): NoShowRisk {
  const history = input.patientNoShowRate ?? input.baselineRate;
  const lead = Math.min(1, Math.max(0, input.leadDays) / 30);
  // Late-afternoon slots no-show more; mid-morning least.
  const slot = input.hour >= 15 ? 1 : input.hour < 10 ? 0.5 : 0.3;

  const parts = [
    { weight: HISTORY_WEIGHT * history, reason: "history of missed visits" },
    { weight: LEAD_WEIGHT * lead, reason: "booked far ahead" },
    { weight: SLOT_WEIGHT * slot, reason: "late-day slot" },
  ];
  const score = Math.min(1, parts.reduce((sum, p) => sum + p.weight, 0));
  const reason = parts.reduce((a, b) => (b.weight > a.weight ? b : a)).reason;

  return {
    score: Math.round(score * 100) / 100,
    band: score >= 0.5 ? "high" : score >= 0.25 ? "medium" : "low",
    reason,
  };
}
