import { describe, expect, it } from 'vitest';
import {
  applyHandling,
  advanceDecayClock,
  createUnstableSalvageRecord,
  projectCurrentValue,
  validateUnstableSalvageRecord,
} from './unstableSalvageDecayRegistry';

describe('unstableSalvageDecayRegistry', () => {
  it('validates a well-formed record', () => {
    const record = createUnstableSalvageRecord({
      id: 's1',
      resourceId: 'salvage.unstable.core',
      stability: 'unstable',
      recoveredAtTick: 10,
      decayTicks: 5,
      initialValue: 100,
    });
    expect(validateUnstableSalvageRecord(record)).toBe(true);
  });

  it('rejects malformed records', () => {
    expect(validateUnstableSalvageRecord(null)).toBe(false);
    expect(validateUnstableSalvageRecord({ id: '' })).toBe(false);
  });

  it('projects decaying value for unstable and preserves stable', () => {
    const unstable = createUnstableSalvageRecord({
      id: 'u1',
      resourceId: 'core',
      stability: 'unstable',
      recoveredAtTick: 0,
      decayTicks: 10,
      initialValue: 100,
    });
    expect(projectCurrentValue(unstable, 0)).toBe(100);
    expect(projectCurrentValue(unstable, 5)).toBe(50);
    expect(projectCurrentValue(unstable, 10)).toBe(0);

    const stable = createUnstableSalvageRecord({
      id: 's1',
      resourceId: 'ore',
      stability: 'stable',
      recoveredAtTick: 0,
      initialValue: 80,
    });
    expect(projectCurrentValue(stable, 100)).toBe(80);
  });

  it('advances clock to decayed when elapsed exceeds decayTicks', () => {
    const record = createUnstableSalvageRecord({
      id: 'u2',
      resourceId: 'core',
      stability: 'unstable',
      recoveredAtTick: 0,
      decayTicks: 3,
      initialValue: 50,
    });
    const advanced = advanceDecayClock(record, 4);
    expect(advanced.status).toBe('decayed');
    expect(projectCurrentValue(advanced, 4)).toBe(0);
  });

  it('stabilizes before decay and preserves value', () => {
    const record = createUnstableSalvageRecord({
      id: 'u3',
      resourceId: 'core',
      stability: 'unstable',
      recoveredAtTick: 0,
      decayTicks: 5,
      initialValue: 100,
    });
    const result = applyHandling(record, 'stabilize', 2);
    expect(result.outcome).toBe('stabilized');
    expect(result.record.status).toBe('stabilized');
    expect(result.record.stability).toBe('stable');
    expect(projectCurrentValue(result.record, 100)).toBe(100);
  });

  it('processes while still valuable', () => {
    const record = createUnstableSalvageRecord({
      id: 'u4',
      resourceId: 'core',
      stability: 'unstable',
      recoveredAtTick: 0,
      decayTicks: 5,
      initialValue: 60,
    });
    const result = applyHandling(record, 'process', 1);
    expect(result.outcome).toBe('processed');
    expect(result.record.status).toBe('processed');
  });

  it('rejects handling after full decay', () => {
    const record = createUnstableSalvageRecord({
      id: 'u5',
      resourceId: 'core',
      stability: 'unstable',
      recoveredAtTick: 0,
      decayTicks: 2,
      initialValue: 40,
    });
    const result = applyHandling(record, 'stabilize', 5);
    expect(result.outcome).toBe('decayed');
    expect(result.reason).toBe('already_decayed');
  });
});
