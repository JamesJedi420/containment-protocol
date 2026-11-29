/**
 * SPE-1369 Trigger-counted duration system (slice 1)
 * Pure deterministic registry for durations keyed to discrete triggers
 * rather than wall-clock time. Distinguishes trigger-counted from time-counted.
 * No persistence, no runtime effect application.
 */

export type TriggerType = 'attack' | 'activation' | 'round' | 'mission_phase' | 'scene_transition' | 'other';

export type DurationKind = 'trigger_counted' | 'time_counted';

export interface TriggerCountedDurationRecord {
  id: string;
  label: string;
  kind: DurationKind;
  triggerType: TriggerType;
  maxTriggers: number;
  notes?: string;
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

const VALID_TRIGGERS: TriggerType[] = ['attack', 'activation', 'round', 'mission_phase', 'scene_transition', 'other'];
const VALID_KINDS: DurationKind[] = ['trigger_counted', 'time_counted'];

export function validateTriggerCountedDuration(record: TriggerCountedDurationRecord): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!record.id || record.id.trim() === '') errors.push('missing_id');
  if (!record.label || record.label.trim() === '') errors.push('missing_label');
  if (!VALID_KINDS.includes(record.kind)) errors.push('invalid_kind');
  if (!VALID_TRIGGERS.includes(record.triggerType)) errors.push('invalid_trigger_type');
  if (typeof record.maxTriggers !== 'number' || record.maxTriggers < 1) errors.push('invalid_max_triggers');

  if (record.kind === 'time_counted' && record.triggerType !== 'other') {
    warnings.push('time_counted_with_specific_trigger');
  }

  return { ok: errors.length === 0, errors, warnings };
}

export function isExpired(record: TriggerCountedDurationRecord, currentTriggerCount: number): boolean {
  if (record.kind !== 'trigger_counted') return false;
  return currentTriggerCount >= record.maxTriggers;
}

export const exampleRecords: TriggerCountedDurationRecord[] = [
  {
    id: 'buff-haste-3attacks',
    label: 'Haste after 3 attacks',
    kind: 'trigger_counted',
    triggerType: 'attack',
    maxTriggers: 3,
  },
  {
    id: 'shield-5rounds',
    label: 'Shield for 5 rounds',
    kind: 'trigger_counted',
    triggerType: 'round',
    maxTriggers: 5,
  },
  {
    id: 'time-based-example',
    label: 'Ordinary time duration',
    kind: 'time_counted',
    triggerType: 'other',
    maxTriggers: 1,
  },
];
