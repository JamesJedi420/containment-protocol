import { describe, expect, it } from 'vitest'
import {
  remainingValue,
  UNSTABLE_SALVAGE_FIXTURE,
  validateUnstableSalvageRecord,
} from './unstableSalvageDecayRegistry'

describe('unstableSalvageDecayRegistry', () => {
  it('validates a well-formed unstable record', () => {
    const result = validateUnstableSalvageRecord(UNSTABLE_SALVAGE_FIXTURE[0])
    expect(result.valid).toBe(true)
    expect(result.issues).toEqual([])
  })

  it('rejects unknown stability and non-integer ticks', () => {
    const result = validateUnstableSalvageRecord({
      id: 'salvage-decay:bad',
      resourceId: 'resource:bad',
      recoveredAtTick: 1.5,
      decayTicks: 0,
      initialValue: -1,
      stability: 'volatile',
    })
    expect(result.valid).toBe(false)
    expect(result.issues.map((i) => i.code)).toContain('unknown_stability')
    expect(result.issues.map((i) => i.code)).toContain('invalid_recovered_at_tick')
    expect(result.issues.map((i) => i.code)).toContain('invalid_decay_ticks')
    expect(result.issues.map((i) => i.code)).toContain('invalid_initial_value')
  })

  it('decays unstable salvage deterministically and preserves on stabilize', () => {
    const unstable = UNSTABLE_SALVAGE_FIXTURE[0]
    expect(remainingValue(unstable, 10, 'none')).toBe(100)
    expect(remainingValue(unstable, 12, 'none')).toBe(60)
    expect(remainingValue(unstable, 15, 'none')).toBe(0)
    expect(remainingValue(unstable, 15, 'stabilize')).toBe(100)
    expect(remainingValue(unstable, 15, 'process')).toBe(100)
    expect(remainingValue(unstable, 12, 'abandon')).toBe(0)
  })

  it('keeps stable salvage value regardless of time or handling', () => {
    const stable = UNSTABLE_SALVAGE_FIXTURE[1]
    expect(remainingValue(stable, 20, 'none')).toBe(50)
    expect(remainingValue(stable, 20, 'abandon')).toBe(50)
  })
})
