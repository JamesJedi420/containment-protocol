import { describe, expect, it } from 'vitest';
import {
  createUnstableSalvage,
  applyHandling,
  resolveDecay,
  getDebugSurface,
} from './unstableSalvageDecayRegistry';

describe('unstableSalvageDecayRegistry', () => {
  it('creates unstable salvage with decay clock', () => {
    const record = createUnstableSalvage('ore-1', 0);
    expect(record.stability).toBe('unstable');
    expect(record.decayTicks).toBe(10);
    expect(record.currentValue).toBe(100);
    expect(record.stabilized).toBe(false);
  });

  it('decays value after timer if not handled', () => {
    const record = createUnstableSalvage('ore-1', 0);
    const outcome = resolveDecay(record, 11);
    expect(outcome.status).toBe('decayed');
    expect(outcome.finalValue).toBe(0);
  });

  it('preserves value before timer', () => {
    const record = createUnstableSalvage('ore-1', 0);
    const outcome = resolveDecay(record, 5);
    expect(outcome.status).toBe('preserved');
    expect(outcome.finalValue).toBe(100);
  });

  it('stabilizes and preserves value', () => {
    let record = createUnstableSalvage('ore-1', 0);
    record = applyHandling(record, 'stabilize', 3);
    const outcome = resolveDecay(record, 15);
    expect(outcome.status).toBe('stabilized');
    expect(outcome.finalValue).toBe(100);
  });

  it('processes with reduced value', () => {
    let record = createUnstableSalvage('ore-1', 0);
    record = applyHandling(record, 'process', 2);
    const outcome = resolveDecay(record, 20);
    expect(outcome.status).toBe('stabilized');
    expect(outcome.finalValue).toBe(80);
  });

  it('stable material does not decay', () => {
    const record = createUnstableSalvage('stable-ore', 0, false);
    const outcome = resolveDecay(record, 100);
    expect(outcome.status).toBe('stable');
    expect(outcome.finalValue).toBe(100);
  });

  it('surfaces debug string', () => {
    const record = createUnstableSalvage('ore-1', 0);
    const surface = getDebugSurface(record, 12);
    expect(surface).toContain('decayed');
    expect(surface).toContain('value=0');
  });
});
