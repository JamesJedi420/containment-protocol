/** Pure registry for deterministic post-recovery unstable salvage decay clocks.
 * Slice 1 for SPE-299: validation, projection, advance, and handling paths only.
 * No GameState, no universal spoilage, no persistence.
 */

export type SalvageStability = 'stable' | 'unstable';

export type UnstableSalvageStatus = 'unstable' | 'stabilized' | 'decayed' | 'processed';

export interface UnstableSalvageRecord {
  id: string;
  resourceId: string;
  stability: SalvageStability;
  recoveredAtTick: number;
  decayTicks: number; // ticks until value collapse for unstable
  initialValue: number;
  status: UnstableSalvageStatus;
  lastAdvancedTick: number;
}

export interface HandlingResult {
  record: UnstableSalvageRecord;
  outcome: 'preserved' | 'stabilized' | 'decayed' | 'processed' | 'rejected';
  reason?: string;
}

const VALID_STABILITIES = new Set<SalvageStability>(['stable', 'unstable']);
const VALID_STATUSES = new Set<UnstableSalvageStatus>(['unstable', 'stabilized', 'decayed', 'processed']);

export function validateUnstableSalvageRecord(input: unknown): input is UnstableSalvageRecord {
  if (!input || typeof input !== 'object') return false;
  const r = input as Partial<UnstableSalvageRecord>;
  return (
    typeof r.id === 'string' && r.id.length > 0 &&
    typeof r.resourceId === 'string' && r.resourceId.length > 0 &&
    typeof r.stability === 'string' && VALID_STABILITIES.has(r.stability as SalvageStability) &&
    typeof r.recoveredAtTick === 'number' && Number.isInteger(r.recoveredAtTick) && r.recoveredAtTick >= 0 &&
    typeof r.decayTicks === 'number' && Number.isInteger(r.decayTicks) && r.decayTicks >= 0 &&
    typeof r.initialValue === 'number' && r.initialValue >= 0 &&
    typeof r.status === 'string' && VALID_STATUSES.has(r.status as UnstableSalvageStatus) &&
    typeof r.lastAdvancedTick === 'number' && Number.isInteger(r.lastAdvancedTick) && r.lastAdvancedTick >= 0
  );
}

export function projectCurrentValue(record: UnstableSalvageRecord, currentTick: number): number {
  if (record.stability === 'stable' || record.status === 'stabilized' || record.status === 'processed') {
    return record.initialValue;
  }
  if (record.status === 'decayed') return 0;
  const elapsed = Math.max(0, currentTick - record.recoveredAtTick);
  if (elapsed >= record.decayTicks) return 0;
  const remainingRatio = 1 - elapsed / record.decayTicks;
  return Math.max(0, Math.round(record.initialValue * remainingRatio));
}

export function advanceDecayClock(record: UnstableSalvageRecord, toTick: number): UnstableSalvageRecord {
  if (record.stability === 'stable' || record.status !== 'unstable') return { ...record, lastAdvancedTick: toTick };
  const elapsed = Math.max(0, toTick - record.recoveredAtTick);
  const nextStatus: UnstableSalvageStatus = elapsed >= record.decayTicks ? 'decayed' : 'unstable';
  return {
    ...record,
    status: nextStatus,
    lastAdvancedTick: toTick,
  };
}

export function applyHandling(
  record: UnstableSalvageRecord,
  action: 'stabilize' | 'process' | 'discard',
  currentTick: number,
): HandlingResult {
  if (!validateUnstableSalvageRecord(record)) {
    return { record, outcome: 'rejected', reason: 'invalid_record' };
  }
  const advanced = advanceDecayClock(record, currentTick);
  if (action === 'discard') {
    return { record: { ...advanced, status: 'decayed' }, outcome: 'decayed' };
  }
  if (advanced.status === 'decayed') {
    return { record: advanced, outcome: 'decayed', reason: 'already_decayed' };
  }
  if (action === 'stabilize') {
    return {
      record: { ...advanced, status: 'stabilized', stability: 'stable' },
      outcome: 'stabilized',
    };
  }
  if (action === 'process') {
    return {
      record: { ...advanced, status: 'processed' },
      outcome: 'processed',
    };
  }
  return { record: advanced, outcome: 'rejected', reason: 'unknown_action' };
}

export function createUnstableSalvageRecord(params: {
  id: string;
  resourceId: string;
  stability: SalvageStability;
  recoveredAtTick: number;
  decayTicks?: number;
  initialValue: number;
}): UnstableSalvageRecord {
  const decayTicks = params.stability === 'unstable' ? (params.decayTicks ?? 5) : 0;
  return {
    id: params.id,
    resourceId: params.resourceId,
    stability: params.stability,
    recoveredAtTick: params.recoveredAtTick,
    decayTicks,
    initialValue: params.initialValue,
    status: params.stability === 'unstable' ? 'unstable' : 'stabilized',
    lastAdvancedTick: params.recoveredAtTick,
  };
}
