import { describe, expect, it } from "vitest";
import {
  assignBand,
  getResponsibilityRecord,
  listResponsibilityRecords,
  validateResponsibilityRecord,
} from "./responsibilityConfidenceBandsRegistry";

describe("responsibilityConfidenceBandsRegistry", () => {
  it("lists records with contested and unassigned bands", () => {
    const records = listResponsibilityRecords();
    expect(records.some((r) => r.band === "contested")).toBe(true);
    expect(records.some((r) => r.band === "unassigned")).toBe(true);
  });

  it("assigns unassigned when evidence is absent", () => {
    const band = assignBand({
      id: "test",
      intentEvidenceQuality: "absent",
      awarenessQuality: "absent",
      outcomeVisibility: "clear",
    });
    expect(band).toBe("unassigned");
  });

  it("assigns contested when intent evidence is degraded", () => {
    const band = assignBand({
      id: "test",
      intentEvidenceQuality: "degraded",
      awarenessQuality: "full",
      outcomeVisibility: "clear",
    });
    expect(band).toBe("contested");
  });

  it("validates missing id", () => {
    const errors = validateResponsibilityRecord({
      id: "",
      band: "suspected",
      intentEvidenceQuality: "available",
      awarenessQuality: "full",
      outcomeVisibility: "clear",
    });
    expect(errors).toContain("missing id");
  });

  it("retrieves known record", () => {
    expect(getResponsibilityRecord("case-contested-example")?.band).toBe("contested");
  });
});
