import { describe, expect, it } from 'vitest';
import {
  validateTriggerCountedDuration,
  isExpired,
  exampleRecords,
  type TriggerCountedDurationRecord,
} from '../domain/triggerCountedDurationRegistry';

describe('triggerCountedDurationRegistry', () => {
  it('validates a well-formed trigger-counted record', () => {
    const record = exampleRecords[0]!;
    const result = validateTriggerCountedDuration(record);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects missing id', () => {
    const record: TriggerCountedDurationRecord = {
      id: '',
      label: 'test',
      kind: 'trigger_counted',
      triggerType: 'attack',
      maxTriggers: 2,
    };
    const result = validateTriggerCountedDuration(record);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('missing_id');
  });

  it('expires after maxTriggers', () => {
    const record = exampleRecords[0]!;
    expect(isExpired(record, 2)).toBe(false);
    expect(isExpired(record, 3)).toBe(true);
    expect(isExpired(record, 4)).toBe(true);
  });

  it('does not expire time-counted via trigger count', () => {
    const record = exampleRecords[2]!;
    expect(isExpired(record, 100)).toBe(false);
  });

  it('supports different trigger types', () => {
    const attack = exampleRecords.find((r) => r.triggerType === 'attack');
    const round = exampleRecords.find((r) => r.triggerType === 'round');
    expect(attack).toBeDefined();
    expect(round).toBeDefined();
    expect(attack!.triggerType).not.toBe(round!.triggerType);
  });

  it('is deterministic on repeated validation', () => {
    const record = exampleRecords[0]!;
    const a = validateTriggerCountedDuration(record);
    const b = validateTriggerCountedDuration(record);
    expect(a).toEqual(b);
  });
});
