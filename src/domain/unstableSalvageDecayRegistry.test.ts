import { describe, expect, it } from 'vitest'
import {
  advanceUnstableSalvageDecay,
  projectUnstableSalvageDecay,
  validateUnstableSalvageDecayRecord,
  type UnstableSalvageDecayRecord,
} from './unstableSalvageDecayRegistry'

const baseUnstable: UnstableSalvageDecayRecord = {
  id: 'salvage-unstable-1',
  label: 'Unstable recovered alloy',
  resourceRef: 'res-alloy-42',
  stability: 'unstable',
  recoveryTick: 0,
  decayTicks: 10,
  elapsedTicks: 0,
  handlingPath: 'none',
  currentValue: 500,
}

const baseStable: UnstableSalvageDecayRecord = {
  ...baseUnstable,
  id: 'salvage-stable-1',
  label: 'Stable recovered alloy',
  stability: 'stable',
  decayTicks: 1,
  currentValue: 800,
}

describe('unstableSalvageDecayRegistry', () => {
  it('validates a well-formed unstable record', () => {
    const result = validateUnstableSalvageDecayRecord(baseUnstable)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects franchise tokens', () => {
    const result = validateUnstableSalvageDecayRecord({
      ...baseUnstable,
      id: 'scp-999-salvage',
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'franchise_token_in_id')).toBe(true)
  })

  it('projects fresh unstable salvage', () => {
    const proj = projectUnstableSalvageDecay(baseUnstable)
    expect(proj.decayState).toBe('fresh')
    expect(proj.currentValue).toBe(500)
    expect(proj.remainingTicks).toBe(10)
    expect(proj.isDecayed).toBe(false)
    expect(proj.isStable).toBe(false)
  })

  it('advances decay and collapses value at deadline', () => {
    const advanced = advanceUnstableSalvageDecay(baseUnstable, 10)
    expect(advanced.elapsedTicks).toBe(10)
    expect(advanced.currentValue).toBe(0)
    const proj = projectUnstableSalvageDecay(advanced)
    expect(proj.decayState).toBe('decayed')
    expect(proj.isDecayed).toBe(true)
    expect(proj.currentValue).toBe(0)
  })

  it('preserves value on stabilize path', () => {
    const stabilized = { ...baseUnstable, handlingPath: 'stabilize' as const }
    const advanced = advanceUnstableSalvageDecay(stabilized, 5)
    expect(advanced).toEqual(stabilized)
    const proj = projectUnstableSalvageDecay(stabilized)
    expect(proj.decayState).toBe('stabilized')
    expect(proj.currentValue).toBe(500)
  })

  it('does not decay stable material', () => {
    const advanced = advanceUnstableSalvageDecay(baseStable, 5)
    expect(advanced).toEqual(baseStable)
    const proj = projectUnstableSalvageDecay(baseStable)
    expect(proj.isStable).toBe(true)
    expect(proj.decayState).toBe('fresh')
    expect(proj.currentValue).toBe(800)
  })
})
