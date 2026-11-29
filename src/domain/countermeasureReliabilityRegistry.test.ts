import { describe, expect, it } from "vitest";
import {
  getCountermeasureReliability,
  listCountermeasureReliabilities,
  validateCountermeasureReliabilityRecord,
  type CountermeasureReliabilityRecord,
} from "./countermeasureReliabilityRegistry";

describe("SPE-645 countermeasure reliability registry", () => {
  it("represents false, partial, and operative classes", () => {
    const falseWard = getCountermeasureReliability("ward-false");
    const partialWard = getCountermeasureReliability("ward-partial");
    const operativeWard = getCountermeasureReliability("ward-operative");

    expect(falseWard?.reliabilityClass).toBe("false");
    expect(partialWard?.reliabilityClass).toBe("partial");
    expect(operativeWard?.reliabilityClass).toBe("operative");
  });

  it("keeps reliability class and bypass state as separate properties", () => {
    const partial = getCountermeasureReliability("ward-partial");
    expect(partial?.reliabilityClass).toBe("partial");
    expect(partial?.bypassState).toBe("insider-compromise");
    expect(partial?.reliabilityClass).not.toBe(partial?.bypassState);
  });

  it("lists all authored records deterministically", () => {
    const all = listCountermeasureReliabilities();
    expect(all.length).toBe(3);
    expect(all.map((r) => r.id)).toEqual([
      "ward-false",
      "ward-partial",
      "ward-operative",
    ]);
  });

  it("validates well-formed records and rejects malformed ones", () => {
    const good: CountermeasureReliabilityRecord = {
      id: "test",
      reliabilityClass: "high-confidence",
      bypassState: "none",
      label: "Test",
    };
    expect(validateCountermeasureReliabilityRecord(good)).toBe(true);

    expect(validateCountermeasureReliabilityRecord(null)).toBe(false);
    expect(validateCountermeasureReliabilityRecord({ id: "" })).toBe(false);
    expect(
      validateCountermeasureReliabilityRecord({
        id: "bad",
        reliabilityClass: "unknown",
        bypassState: "none",
        label: "x",
      }),
    ).toBe(false);
  });
});
