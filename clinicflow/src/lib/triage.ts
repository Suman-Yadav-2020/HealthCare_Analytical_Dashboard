// Symptom → department routing. Deterministic keyword matching — the model
// narrates this result, it never decides it. This is routing, not diagnosis.

const EMERGENCY_PHRASES = [
  "chest pain",
  "can't breathe",
  "cannot breathe",
  "not breathing",
  "difficulty breathing",
  "unconscious",
  "passed out",
  "stroke",
  "face drooping",
  "slurred speech",
  "severe bleeding",
  "overdose",
  "suicidal",
];

const DEPARTMENT_SIGNALS: Record<string, string[]> = {
  Cardiology: [
    "heart",
    "palpitations",
    "irregular heartbeat",
    "blood pressure",
    "hypertension",
    "swollen ankles",
    "chest tightness",
  ],
  Dermatology: ["rash", "skin", "itch", "mole", "acne", "eczema", "hives"],
  Neurology: [
    "headache",
    "migraine",
    "numbness",
    "tingling",
    "seizure",
    "dizziness",
    "memory",
    "tremor",
  ],
  Orthopedics: [
    "bone",
    "joint",
    "fracture",
    "sprain",
    "back pain",
    "knee",
    "shoulder",
    "wrist",
  ],
  Pediatrics: ["child", "baby", "kid", "toddler", "ear infection", "vaccination"],
};

export type TriageResult = {
  emergency: boolean;
  emergencySignals: string[];
  matches: { department: string; signals: string[] }[];
  guidance: string;
};

const NON_DIAGNOSIS =
  "This routes to a department — it is not a diagnosis.";

export function routeSymptoms(text: string): TriageResult {
  const lower = ` ${text.toLowerCase()} `; // pad so phrase hits at the edges match

  const emergencySignals = EMERGENCY_PHRASES.filter((p) =>
    lower.includes(p)
  );

  const matches = Object.entries(DEPARTMENT_SIGNALS)
    .map(([department, signals]) => ({
      department,
      signals: signals.filter((s) => lower.includes(s)),
    }))
    .filter((m) => m.signals.length > 0)
    .sort((a, b) => b.signals.length - a.signals.length);

  if (emergencySignals.length > 0) {
    return {
      emergency: true,
      emergencySignals,
      matches,
      guidance: `Possible emergency signals detected (${emergencySignals.join(
        ", "
      )}). Recommend emergency services or an ER — do not wait for a clinic appointment. ${NON_DIAGNOSIS}`,
    };
  }
  if (matches.length === 0) {
    return {
      emergency: false,
      emergencySignals,
      matches,
      guidance: `No matching department found — suggest booking a general consultation or calling the clinic. ${NON_DIAGNOSIS}`,
    };
  }
  return {
    emergency: false,
    emergencySignals,
    matches,
    guidance: `Best fit: ${matches[0].department}. ${NON_DIAGNOSIS}`,
  };
}
