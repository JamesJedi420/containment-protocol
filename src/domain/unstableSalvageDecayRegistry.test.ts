import { describe, expect, it } from 'vitest'
import {
  projectUnstableSalvageDecayRecord,
  resolveUnstableSalvageValue,
  validateUnstableSalvageDecayRecord,
  type UnstableSalvageDecayRecord,
} from './unstableSalvageDecayRegistry'

describe('unstableSalvageDecayRegistry', () => {
  const stable: UnstableSalvageDecayRecord = {
    id: 'stable-ore',
    label: 'Stable recovered ore',
    stabilityKind: 'stable',
    decayTicks: 0,
    handlingPath: 'none',
    apparentValue: 100,
    finalValue: 100,
    valueOutcome: 'preserved',
    recoveredAtTick: 10,
  }

  const unstable: UnstableSalvageDecayRecord = {
    id: 'unstable-crystal',
    label: 'Unstable crystal',
    stabilityKind: 'unstable',
    decayTicks: 5,
    handlingPath: 'none',
    apparentValue: 200,
    finalValue: 200,
    valueOutcome: 'partial',
    recoveredAtTick: 20,
  }

  it('validates stable material', () => {
    const result = validateUnstableSalvageDecayRecord(stable)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('validates unstable material with decay', () => {
    const result = validateUnstableSalvageDecayRecord(unstable)
    expect(result.valid).toBe(true)
  })

  it('rejects stable with decay', () => {
    const bad = { ...stable, decayTicks: 3 }
    const result = validateUnstableSalvageDecayRecord(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'stable_with_decay')).toBe(true)
  })

  it('rejects unstable without decay', () => {
    const bad = { ...unstable, decayTicks: 0 }
    const result = validateUnstableSalvageDecayRecord(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'unstable_without_decay')).toBe(true)
  })

  it('projects requiresTimelyHandling for unstable', () => {
    const proj = projectUnstableSalvageDecayRecord(unstable)
    expect(proj.requiresTimelyHandling).toBe(true)
    expect(proj.isUnstable).toBe(true)
    const stableProj = projectUnstableSalvageDecayRecord(stable)
    expect(stableProj.requiresTimelyHandling).toBe(false)
  })

  it('resolves collapse after decay ticks', () => {
    const resolved = resolveUnstableSalvageValue(unstable, 26)
    expect(resolved.valueOutcome).toBe('collapsed')
    expect(resolved.finalValue).toBe(0)
  })

  it('preserves value on stabilize path', () => {
    const handled = { ...unstable, handlingPath: 'stabilize' as const }
    const resolved = resolveUnstableSalvageValue(handled, 30)
    expect(resolved.valueOutcome).toBe('stabilized')
    expect(resolved.finalValue).toBe(200)
  })

  it('preserves stable material regardless of time', () => {
    const resolved = resolveUnstableSalvageValue(stable, 1000)
    expect(resolved.valueOutcome).toBe('preserved')
    expect(resolved.finalValue).toBe(100)
  })
})
