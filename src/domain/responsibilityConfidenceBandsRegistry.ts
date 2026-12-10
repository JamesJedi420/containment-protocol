/**
 * Responsibility confidence bands registry (SPE-1137 slice 1).
 * Bounded deterministic bands for blame/accountability without perfect oracle.
 */

export type ResponsibilityBand =
  | "unassigned"
  | "suspected"
  | "contested"
  | "institutionally_assigned"
  | "morally_disputed"
  | "collectively_assigned"
  | "concealed";

export interface ResponsibilityRecord {
  id: string;
  band: ResponsibilityBand;
  intentEvidenceQuality: "available" | "degraded" | "absent";
  awarenessQuality: "full" | "partial" | "degraded" | "absent";
  outcomeVisibility: "clear" | "obscured";
  notes?: string;
}

const RECORDS: ResponsibilityRecord[] = [
  {
    id: "case-contested-example",
    band: "contested",
    intentEvidenceQuality: "degraded",
    awarenessQuality: "partial",
    outcomeVisibility: "clear",
  },
  {
    id: "case-unassigned-example",
    band: "unassigned",
    intentEvidenceQuality: "absent",
    awarenessQuality: "absent",
    outcomeVisibility: "obscured",
  },
];

export function listResponsibilityRecords(): readonly ResponsibilityRecord[] {
  return RECORDS;
}

export function getResponsibilityRecord(id: string): ResponsibilityRecord | undefined {
  return RECORDS.find((r) => r.id === id);
}

export function validateResponsibilityRecord(record: ResponsibilityRecord): string[] {
  const errors: string[] = [];
  if (!record.id) errors.push("missing id");
  if (!record.band) errors.push("missing band");
  return errors;
}

export function assignBand(input: Omit<ResponsibilityRecord, "band"> & { band?: ResponsibilityBand }): ResponsibilityBand {
  if (input.intentEvidenceQuality === "absent" && input.awarenessQuality === "absent") {
    return "unassigned";
  }
  if (input.intentEvidenceQuality === "degraded") {
    return "contested";
  }
  return input.band ?? "suspected";
}
