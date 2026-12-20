import { describe, expect, it } from 'vitest'
import {
  advanceUnstableSalvageDecay,
  projectUnstableSalvageDecay,
  validateUnstableSalvageDecayRecord,
  type UnstableSalvageDecayRecord,
} from './unstableSalvageDecayRegistry'

describe('unstableSalvageDecayRegistry (SPE-299)', () => {
  const baseUnstable: UnstableSalvageDecayRecord = {
    id: 'salvage-unstable-1',
    label: 'Unstable recovered material',
    resourceRef: 'res-001',
    stability: 'unstable',
    recoveryTick: 0,
    decayTicks: 5,
    elapsedTicks: 0,
    handlingPath: 'none',
    currentValue: 100,
  }

  const baseStable: UnstableSalvageDecayRecord = {
    id: 'salvage-stable-1',
    label: 'Stable recovered material',
    resourceRef: 'res-002',
    stability: 'stable',
    recoveryTick: 0,
    decayTicks: 5,
    elapsedTicks: 0,
    handlingPath: 'none',
    currentValue: 100,
  }

  it('validates a well-formed unstable record', () => {
    const result = validateUnstableSalvageDecayRecord(baseUnstable)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects missing id', () => {
    const result = validateUnstableSalvageDecayRecord({ ...baseUnstable, id: '  ' })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_id')).toBe(true)
  })

  it('projects fresh unstable value and remaining ticks', () => {
    const projection = projectUnstableSalvageDecay(baseUnstable)
    expect(projection.decayState).toBe('fresh')
    expect(projection.currentValue).toBe(100)
    expect(projection.remainingTicks).toBe(5)
    expect(projection.isDecayed).toBe(false)
    expect(projection.isStable).toBe(false)
  })

  it('advances decay and collapses value at the clock', () => {
    const advanced = advanceUnstableSalvageDecay(baseUnstable, 5)
    expect(advanced.elapsedTicks).toBe(5)
    expect(advanced.currentValue).toBe(0)
    const projection = projectUnstableSalvageDecay(advanced)
    expect(projection.decayState).toBe('decayed')
    expect(projection.currentValue).toBe(0)
    expect(projection.isDecayed).toBe(true)
  })

  it('preserves value on stabilize handling path', () => {
    const stabilized = { ...baseUnstable, handlingPath: 'stabilize' as const, elapsedTicks: 3 }
    const projection = projectUnstableSalvageDecay(stabilized)
    expect(projection.decayState).toBe('stabilized')
    expect(projection.currentValue).toBe(100)
    const advanced = advanceUnstableSalvageDecay(stabilized, 10)
    expect(advanced.elapsedTicks).toBe(3)
    expect(advanced.currentValue).toBe(100)
  })

  it('distinguishes stable material that does not decay', () => {
    const projection = projectUnstableSalvageDecay(baseStable)
    expect(projection.isStable).toBe(true)
    expect(projection.decayState).toBe('fresh')
    const advanced = advanceUnstableSalvageDecay(baseStable, 10)
    expect(advanced.elapsedTicks).toBe(0)
    expect(advanced.currentValue).toBe(100)
  })

  it('rejects franchise tokens', () => {
    const result = validateUnstableSalvageDecayRecord({
      ...baseUnstable,
      id: 'scp-001-salvage',
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'franchise_token_in_id')).toBe(true)
  })
})
