/**
 * Unstable Salvage Decay Registry (SPE-299 slice 1)
 * Pure deterministic post-recovery decay clocks for unstable salvage.
 * Distinguishes unstable from stable recovered material.
 * No GameState, no universal spoilage.
 */

export type SalvageStability = 'unstable' | 'stable';

export type HandlingPath = 'stabilize' | 'process' | 'discard' | 'none';

export interface UnstableSalvageRecord {
  id: string;
  resourceId: string;
  stability: SalvageStability;
  recoveredAtTick: number;
  decayTicks: number; // ticks until value collapse if unstable and unhandled
  apparentValue: number;
  handling: HandlingPath;
  handledAtTick?: number;
  finalValue?: number;
  collapsed: boolean;
}

export interface DecayProjection {
  remainingTicks: number;
  currentValue: number;
  willCollapse: boolean;
  status: 'decaying' | 'stabilized' | 'processed' | 'collapsed' | 'stable';
}

const FRANCHISE_TOKENS = new Set(['franchise', 'brand', 'ip']);

export function validateRecord(record: Partial<UnstableSalvageRecord>): string[] {
  const errors: string[] = [];
  if (!record.id || typeof record.id !== 'string') errors.push('missing_id');
  if (!record.resourceId || typeof record.resourceId !== 'string') errors.push('missing_resourceId');
  if (record.stability !== 'unstable' && record.stability !== 'stable') errors.push('invalid_stability');
  if (typeof record.recoveredAtTick !== 'number' || record.recoveredAtTick < 0) errors.push('invalid_recoveredAtTick');
  if (record.stability === 'unstable' && (typeof record.decayTicks !== 'number' || record.decayTicks <= 0)) errors.push('invalid_decayTicks');
  if (typeof record.apparentValue !== 'number' || record.apparentValue < 0) errors.push('invalid_apparentValue');
  if (record.resourceId && FRANCHISE_TOKENS.has(record.resourceId.toLowerCase())) errors.push('franchise_token_rejected');
  return errors;
}

export function projectDecay(record: UnstableSalvageRecord, currentTick: number): DecayProjection {
  if (record.stability === 'stable') {
    return { remainingTicks: Infinity, currentValue: record.apparentValue, willCollapse: false, status: 'stable' };
  }
  if (record.handling === 'stabilize') {
    return { remainingTicks: 0, currentValue: record.apparentValue, willCollapse: false, status: 'stabilized' };
  }
  if (record.handling === 'process') {
    return { remainingTicks: 0, currentValue: Math.floor(record.apparentValue * 0.8), willCollapse: false, status: 'processed' };
  }
  if (record.handling === 'discard' || record.collapsed) {
    return { remainingTicks: 0, currentValue: 0, willCollapse: true, status: 'collapsed' };
  }
  const elapsed = Math.max(0, currentTick - record.recoveredAtTick);
  const remaining = Math.max(0, record.decayTicks - elapsed);
  const collapsed = remaining === 0;
  return {
    remainingTicks: remaining,
    currentValue: collapsed ? 0 : record.apparentValue,
    willCollapse: remaining > 0,
    status: collapsed ? 'collapsed' : 'decaying',
  };
}

export function advanceRecord(record: UnstableSalvageRecord, currentTick: number, handling?: HandlingPath): UnstableSalvageRecord {
  const next = { ...record };
  if (handling && handling !== 'none') {
    next.handling = handling;
    next.handledAtTick = currentTick;
  }
  const proj = projectDecay(next, currentTick);
  next.finalValue = proj.currentValue;
  next.collapsed = proj.status === 'collapsed';
  return next;
}

export function createUnstableRecord(
  id: string,
  resourceId: string,
  recoveredAtTick: number,
  decayTicks: number,
  apparentValue: number,
): UnstableSalvageRecord {
  return {
    id,
    resourceId,
    stability: 'unstable',
    recoveredAtTick,
    decayTicks,
    apparentValue,
    handling: 'none',
    collapsed: false,
  };
}

export function createStableRecord(
  id: string,
  resourceId: string,
  recoveredAtTick: number,
  apparentValue: number,
): UnstableSalvageRecord {
  return {
    id,
    resourceId,
    stability: 'stable',
    recoveredAtTick,
    decayTicks: 0,
    apparentValue,
    handling: 'none',
    collapsed: false,
  };
}
