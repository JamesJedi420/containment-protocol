import { describe, expect, it } from "vitest";
import {
  type FalseAnomalyDiagnosticRecord,
  validateFalseAnomalyDiagnosticRecord,
  normalizeFalseAnomalyDiagnosticRecord,
} from "../domain/falseAnomalyDiagnosticRegistry";

describe("SPE-671 falseAnomalyDiagnosticRegistry", () => {
  const valid: FalseAnomalyDiagnosticRecord = {
    id: "fa-001",
    subjectId: "subj-42",
    apparentClass: "shapeshifter",
    status: "presenting",
    origin: "pathology",
    evidenceRefs: ["ev-1", "ev-2"],
    socialConsequenceRefs: ["panic-incident-7"],
    notes: "subject reports animal form but medical exam shows delusion",
  };

  it("accepts a valid record", () => {
    const result = validateFalseAnomalyDiagnosticRecord(valid);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("rejects missing required fields", () => {
    const result = validateFalseAnomalyDiagnosticRecord({ id: "" });
    expect(result.ok).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("rejects invalid status", () => {
    const bad = { ...valid, status: "not-a-status" as never };
    const result = validateFalseAnomalyDiagnosticRecord(bad);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("status"))).toBe(true);
  });

  it("rejects invalid origin", () => {
    const bad = { ...valid, origin: "magic" as never };
    const result = validateFalseAnomalyDiagnosticRecord(bad);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes("origin"))).toBe(true);
  });

  it("normalizes whitespace and empty refs", () => {
    const raw: FalseAnomalyDiagnosticRecord = {
      ...valid,
      id: "  fa-001  ",
      evidenceRefs: [" ev-1 ", "", "ev-2"],
      notes: "  trimmed  ",
    };
    const norm = normalizeFalseAnomalyDiagnosticRecord(raw);
    expect(norm.id).toBe("fa-001");
    expect(norm.evidenceRefs).toEqual(["ev-1", "ev-2"]);
    expect(norm.notes).toBe("trimmed");
  });

  it("supports recategorization statuses", () => {
    const recat: FalseAnomalyDiagnosticRecord = {
      ...valid,
      status: "recategorized_false",
    };
    expect(validateFalseAnomalyDiagnosticRecord(recat).ok).toBe(true);
  });
});
