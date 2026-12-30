/**
 * Unstable Salvage Decay Registry (SPE-299 slice 1).
 * Bounded deterministic decay clocks for unstable recovered materials.
 * Pure data + lookup; no mutation, no GameState, no persistence.
 */

export interface UnstableSalvageEntry {
  id: string;
  resourceId: string;
  initialValue: number;
  decayTicks: number;
  decayedValue: number;
  stabilizationAction?: string;
}

const REGISTRY: ReadonlyArray<UnstableSalvageEntry> = Object.freeze([
  {
    id: 'unstable-ore-alpha',
    resourceId: 'salvage.ore.unstable',
    initialValue: 100,
    decayTicks: 5,
    decayedValue: 10,
    stabilizationAction: 'stabilize.ore',
  },
]);

export function listUnstableSalvageEntries(): ReadonlyArray<UnstableSalvageEntry> {
  return REGISTRY;
}

export function getUnstableSalvageById(id: string): UnstableSalvageEntry | undefined {
  return REGISTRY.find((e) => e.id === id);
}

export function resolveValueAfterTicks(
  entry: UnstableSalvageEntry,
  ticksElapsed: number,
  stabilized: boolean,
): number {
  if (stabilized || ticksElapsed < entry.decayTicks) {
    return entry.initialValue;
  }
  return entry.decayedValue;
}
