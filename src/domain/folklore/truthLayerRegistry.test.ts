import { describe, expect, it } from "vitest";
import {
  getFolkloreTruthLayer,
  listFolkloreTruthLayers,
} from "./truthLayerRegistry";

describe("folklore truth-layer registry", () => {
  it("returns a partial mixed-truth record", () => {
    const record = getFolkloreTruthLayer("example-mixed-protection");
    expect(record).toBeDefined();
    expect(record?.reliability).toBe("partial");
    expect(record?.mixedTruthNote).toContain("Partly useful");
  });

  it("lists at least one layered record", () => {
    const all = listFolkloreTruthLayers();
    expect(all.length).toBeGreaterThan(0);
    expect(all[0].publicExplanation).toBeTruthy();
    expect(all[0].hiddenExplanation).toBeTruthy();
  });

  it("returns undefined for unknown id", () => {
    expect(getFolkloreTruthLayer("missing")).toBeUndefined();
  });
});
