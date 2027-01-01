import { describe, expect, it } from 'vitest';
import {
  advanceRecord,
  createStableRecord,
  createUnstableRecord,
  projectDecay,
  validateRecord,
} from './unstableSalvageDecayRegistry';

describe('unstableSalvageDecayRegistry', () => {
  it('rejects franchise tokens and invalid fields', () => {
    const errors = validateRecord({
      id: 'x',
      resourceId: 'Franchise',
      stability: 'unstable',
      recoveredAtTick: 0,
      decayTicks: 10,
      apparentValue: 100,
    });
    expect(errors).toContain('franchise_token_rejected');
  });

  it('projects decay for unstable record', () => {
    const rec = createUnstableRecord('s1', 'anomalous-ore', 0, 5, 200);
    const early = projectDecay(rec, 2);
    expect(early.status).toBe('decaying');
    expect(early.remainingTicks).toBe(3);
    expect(early.currentValue).toBe(200);

    const late = projectDecay(rec, 6);
    expect(late.status).toBe('collapsed');
    expect(late.currentValue).toBe(0);
  });

  it('preserves value on stabilize', () => {
    const rec = createUnstableRecord('s2', 'ore', 0, 5, 150);
    const advanced = advanceRecord(rec, 3, 'stabilize');
    const proj = projectDecay(advanced, 10);
    expect(proj.status).toBe('stabilized');
    expect(proj.currentValue).toBe(150);
    expect(advanced.collapsed).toBe(false);
  });

  it('stable records never decay', () => {
    const rec = createStableRecord('s3', 'ordinary-metal', 0, 80);
    const proj = projectDecay(rec, 100);
    expect(proj.status).toBe('stable');
    expect(proj.currentValue).toBe(80);
    expect(proj.willCollapse).toBe(false);
  });

  it('process path reduces value deterministically', () => {
    const rec = createUnstableRecord('s4', 'ore', 0, 5, 100);
    const advanced = advanceRecord(rec, 1, 'process');
    expect(advanced.finalValue).toBe(80);
    expect(advanced.collapsed).toBe(false);
  });

  it('discard collapses value', () => {
    const rec = createUnstableRecord('s5', 'ore', 0, 5, 100);
    const advanced = advanceRecord(rec, 1, 'discard');
    expect(advanced.finalValue).toBe(0);
    expect(advanced.collapsed).toBe(true);
  });
});
