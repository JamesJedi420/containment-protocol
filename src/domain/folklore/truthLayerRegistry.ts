/**
 * SPE-642 Folklore truth-layer authoring — pure registry slice 1.
 * Deterministic records for layered folklore claims.
 * Does not own knowledge-state, confidence, or runtime causality.
 */
export type FolkloreReliabilityClass =
  | "false"
  | "unreliable"
  | "partial"
  | "operative"
  | "escalation-critical";

export interface FolkloreTruthLayerRecord {
  readonly id: string;
  readonly reliability: FolkloreReliabilityClass;
  readonly publicExplanation: string;
  readonly hiddenExplanation?: string;
  readonly mixedTruthNote?: string;
}

const REGISTRY: ReadonlyMap<string, FolkloreTruthLayerRecord> = new Map([
  [
    "example-mixed-protection",
    {
      id: "example-mixed-protection",
      reliability: "partial",
      publicExplanation: "The charm wards off the night visitor.",
      hiddenExplanation: "The charm only delays the visitor until the next moon.",
      mixedTruthNote: "Partly useful delay, false permanent protection.",
    },
  ],
]);

export function getFolkloreTruthLayer(
  id: string,
): FolkloreTruthLayerRecord | undefined {
  return REGISTRY.get(id);
}

export function listFolkloreTruthLayers(): readonly FolkloreTruthLayerRecord[] {
  return Array.from(REGISTRY.values());
}
