import { describe, expect, it } from 'vitest'
import {
  validateUnstableSalvageDecayRecord,
  projectUnstableSalvageDecay,
  type UnstableSalvageDecayRecord,
} from './unstableSalvageDecayRegistry'

describe('unstableSalvageDecayRegistry', () => {
  const base: UnstableSalvageDecayRecord = {
    id: 'salvage-1',
    label: 'Unstable crystal',
    resourceRef: 'res-crystal',
    recoveredAtTick: 10,
    decayDeadlineTick: 20,
    currentState: 'fresh',
    valueUnits: 100,
    stabilized: false,
  }

  it('validates a good record', () => {
    const result = validateUnstableSalvageDecayRecord(base)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects missing id', () => {
    const result = validateUnstableSalvageDecayRecord({ ...base, id: '' })
    expect(result.valid).toBe(false)
    expect(result.issues.some(i => i.code === 'missing_id')).toBe(true)
  })

  it('projects expiration', () => {
    const proj = projectUnstableSalvageDecay(base, 25)
    expect(proj.isExpired).toBe(true)
    expect(proj.valueUnits).toBe(0)
    expect(proj.currentState).toBe('lost')
  })

  it('does not expire if stabilized', () => {
    const proj = projectUnstableSalvageDecay({ ...base, stabilized: true }, 25)
    expect(proj.isExpired).toBe(false)
    expect(proj.valueUnits).toBe(100)
  })
})
