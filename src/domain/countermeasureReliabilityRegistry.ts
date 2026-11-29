/**
 * SPE-645 Countermeasure reliability and bypass states — pure registry (slice 1).
 *
 * Represents reliability classes and bypass states for protective countermeasures
 * without runtime resolution or folklore truth ownership.
 *
 * Deterministic only. No GameState mutation. No new dependencies.
 */

export type CountermeasureReliabilityClass =
  | "false"
  | "partial"
  | "operative"
  | "narrow-context"
  | "high-confidence";

export type CountermeasureBypassState =
  | "none"
  | "insider-compromise"
  | "victim-subversion"
  | "coercion"
  | "invitation"
  | "tolerance-adapted";

export interface CountermeasureReliabilityRecord {
  readonly id: string;
  readonly reliabilityClass: CountermeasureReliabilityClass;
  readonly bypassState: CountermeasureBypassState;
  readonly label: string;
  readonly notes?: string;
}

const REGISTRY: ReadonlyMap<string, CountermeasureReliabilityRecord> = new Map([
  [
    "ward-false",
    {
      id: "ward-false",
      reliabilityClass: "false",
      bypassState: "none",
      label: "False ward (example)",
      notes: "Fully unreliable; no protective effect.",
    },
  ],
  [
    "ward-partial",
    {
      id: "ward-partial",
      reliabilityClass: "partial",
      bypassState: "insider-compromise",
      label: "Partial ward (example)",
      notes: "Limited protection; vulnerable to insider routes.",
    },
  ],
  [
    "ward-operative",
    {
      id: "ward-operative",
      reliabilityClass: "operative",
      bypassState: "none",
      label: "Operative ward (example)",
      notes: "Reliable under authored conditions.",
    },
  ],
]);

export function getCountermeasureReliability(
  id: string,
): CountermeasureReliabilityRecord | undefined {
  return REGISTRY.get(id);
}

export function listCountermeasureReliabilities(): readonly CountermeasureReliabilityRecord[] {
  return Array.from(REGISTRY.values());
}

export function validateCountermeasureReliabilityRecord(
  record: unknown,
): record is CountermeasureReliabilityRecord {
  if (typeof record !== "object" || record === null) return false;
  const r = record as Record<string, unknown>;
  return (
    typeof r.id === "string" &&
    r.id.length > 0 &&
    typeof r.reliabilityClass === "string" &&
    ["false", "partial", "operative", "narrow-context", "high-confidence"].includes(
      r.reliabilityClass as string,
    ) &&
    typeof r.bypassState === "string" &&
    [
      "none",
      "insider-compromise",
      "victim-subversion",
      "coercion",
      "invitation",
      "tolerance-adapted",
    ].includes(r.bypassState as string) &&
    typeof r.label === "string" &&
    (r.notes === undefined || typeof r.notes === "string")
  );
}
