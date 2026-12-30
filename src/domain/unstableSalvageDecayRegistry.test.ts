import { describe, expect, it } from 'vitest';
import {
  getUnstableSalvageById,
  listUnstableSalvageEntries,
  resolveValueAfterTicks,
} from './unstableSalvageDecayRegistry';

describe('unstableSalvageDecayRegistry', () => {
  it('lists the bounded unstable entry', () => {
    const entries = listUnstableSalvageEntries();
    expect(entries.length).toBe(1);
    expect(entries[0]?.id).toBe('unstable-ore-alpha');
  });

  it('resolves full value before decay ticks', () => {
    const entry = getUnstableSalvageById('unstable-ore-alpha');
    expect(entry).toBeDefined();
    if (!entry) return;
    expect(resolveValueAfterTicks(entry, 4, false)).toBe(100);
  });

  it('collapses value after decay ticks without stabilization', () => {
    const entry = getUnstableSalvageById('unstable-ore-alpha');
    expect(entry).toBeDefined();
    if (!entry) return;
    expect(resolveValueAfterTicks(entry, 5, false)).toBe(10);
  });

  it('preserves value when stabilized', () => {
    const entry = getUnstableSalvageById('unstable-ore-alpha');
    expect(entry).toBeDefined();
    if (!entry) return;
    expect(resolveValueAfterTicks(entry, 10, true)).toBe(100);
  });
});
