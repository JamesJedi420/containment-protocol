/**
 * Pure registry for SPE-299 Unstable Salvage Decay and Stabilization (slice 1).
 * Deterministic post-recovery decay clocks and handling outcomes.
 * No persistence, no side effects, no new dependencies.
 */

export type SalvageStability = 'stable' | 'unstable';

export interface UnstableSalvageRecord {
  resourceId: string;
  stability: SalvageStability;
  recoveredAtTick: number;
  decayTicks: number; // ticks until value collapse if unstable
  currentValue: number;
  stabilized: boolean;
}

export interface DecayOutcome {
  resourceId: string;
  finalValue: number;
  status: 'preserved' | 'stabilized' | 'decayed' | 'stable';
  elapsedTicks: number;
}

const UNSTABLE_DECAY_TICKS = 10;
const BASE_VALUE = 100;

export function createUnstableSalvage(
  resourceId: string,
  recoveredAtTick: number,
  isUnstable: boolean = true
): UnstableSalvageRecord {
  return {
    resourceId,
    stability: isUnstable ? 'unstable' : 'stable',
    recoveredAtTick,
    decayTicks: isUnstable ? UNSTABLE_DECAY_TICKS : 0,
    currentValue: BASE_VALUE,
    stabilized: false,
  };
}

export function applyHandling(
  record: UnstableSalvageRecord,
  handling: 'stabilize' | 'process' | 'ignore',
  currentTick: number
): UnstableSalvageRecord {
  if (record.stability === 'stable') {
    return { ...record };
  }
  const elapsed = currentTick - record.recoveredAtTick;
  if (elapsed >= record.decayTicks && !record.stabilized) {
    return { ...record, currentValue: 0 };
  }
  if (handling === 'stabilize') {
    return { ...record, stabilized: true, currentValue: BASE_VALUE };
  }
  if (handling === 'process') {
    return { ...record, stabilized: true, currentValue: BASE_VALUE * 0.8 };
  }
  return { ...record };
}

export function resolveDecay(
  record: UnstableSalvageRecord,
  currentTick: number
): DecayOutcome {
  const elapsed = currentTick - record.recoveredAtTick;
  if (record.stability === 'stable') {
    return {
      resourceId: record.resourceId,
      finalValue: record.currentValue,
      status: 'stable',
      elapsedTicks: elapsed,
    };
  }
  if (record.stabilized) {
    return {
      resourceId: record.resourceId,
      finalValue: record.currentValue,
      status: 'stabilized',
      elapsedTicks: elapsed,
    };
  }
  if (elapsed >= record.decayTicks) {
    return {
      resourceId: record.resourceId,
      finalValue: 0,
      status: 'decayed',
      elapsedTicks: elapsed,
    };
  }
  return {
    resourceId: record.resourceId,
    finalValue: record.currentValue,
    status: 'preserved',
    elapsedTicks: elapsed,
  };
}

export function getDebugSurface(record: UnstableSalvageRecord, currentTick: number): string {
  const outcome = resolveDecay(record, currentTick);
  return `Salvage ${record.resourceId}: ${outcome.status} value=${outcome.finalValue} after ${outcome.elapsedTicks} ticks`;
}
