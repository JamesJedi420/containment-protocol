/**
 * SPE-671 False-anomaly diagnostic class (slice 1)
 * Pure deterministic registry for subjects that present as an anomaly class
 * but are driven by pathology, staged deception, or false diagnosis.
 *
 * No persistence, no GameState mutation, no UI.
 */

export type FalseAnomalyDiagnosticStatus =
  | "presenting"
  | "recategorized_false"
  | "recategorized_true"
  | "ambiguous"
  | "resolved_false"
  | "resolved_true";

export type FalseAnomalyOrigin =
  | "pathology"
  | "staged_deception"
  | "false_diagnosis"
  | "imitation"
  | "unknown";

export interface FalseAnomalyDiagnosticRecord {
  readonly id: string;
  readonly subjectId: string;
  readonly apparentClass: string;
  readonly status: FalseAnomalyDiagnosticStatus;
  readonly origin: FalseAnomalyOrigin;
  readonly evidenceRefs: readonly string[];
  readonly socialConsequenceRefs: readonly string[];
  readonly notes?: string;
}

export interface ValidationResult {
  readonly ok: boolean;
  readonly errors: readonly string[];
}

const VALID_STATUSES: ReadonlySet<FalseAnomalyDiagnosticStatus> = new Set([
  "presenting",
  "recategorized_false",
  "recategorized_true",
  "ambiguous",
  "resolved_false",
  "resolved_true",
]);

const VALID_ORIGINS: ReadonlySet<FalseAnomalyOrigin> = new Set([
  "pathology",
  "staged_deception",
  "false_diagnosis",
  "imitation",
  "unknown",
]);

export function validateFalseAnomalyDiagnosticRecord(
  record: unknown,
): ValidationResult {
  const errors: string[] = [];
  if (record == null || typeof record !== "object") {
    return { ok: false, errors: ["record must be an object"] };
  }
  const r = record as Partial<FalseAnomalyDiagnosticRecord>;

  if (typeof r.id !== "string" || r.id.trim() === "") {
    errors.push("id must be a non-empty string");
  }
  if (typeof r.subjectId !== "string" || r.subjectId.trim() === "") {
    errors.push("subjectId must be a non-empty string");
  }
  if (typeof r.apparentClass !== "string" || r.apparentClass.trim() === "") {
    errors.push("apparentClass must be a non-empty string");
  }
  if (typeof r.status !== "string" || !VALID_STATUSES.has(r.status as FalseAnomalyDiagnosticStatus)) {
    errors.push("status must be a valid FalseAnomalyDiagnosticStatus");
  }
  if (typeof r.origin !== "string" || !VALID_ORIGINS.has(r.origin as FalseAnomalyOrigin)) {
    errors.push("origin must be a valid FalseAnomalyOrigin");
  }
  if (!Array.isArray(r.evidenceRefs) || r.evidenceRefs.some((e) => typeof e !== "string")) {
    errors.push("evidenceRefs must be an array of strings");
  }
  if (!Array.isArray(r.socialConsequenceRefs) || r.socialConsequenceRefs.some((e) => typeof e !== "string")) {
    errors.push("socialConsequenceRefs must be an array of strings");
  }
  if (r.notes !== undefined && typeof r.notes !== "string") {
    errors.push("notes must be a string if present");
  }

  return { ok: errors.length === 0, errors };
}

export function normalizeFalseAnomalyDiagnosticRecord(
  record: FalseAnomalyDiagnosticRecord,
): FalseAnomalyDiagnosticRecord {
  return {
    id: record.id.trim(),
    subjectId: record.subjectId.trim(),
    apparentClass: record.apparentClass.trim(),
    status: record.status,
    origin: record.origin,
    evidenceRefs: [...record.evidenceRefs].map((e) => e.trim()).filter(Boolean),
    socialConsequenceRefs: [...record.socialConsequenceRefs].map((e) => e.trim()).filter(Boolean),
    ...(record.notes !== undefined ? { notes: record.notes.trim() } : {}),
  };
}
