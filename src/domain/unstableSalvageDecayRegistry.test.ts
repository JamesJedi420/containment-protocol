import { describe, expect, it } from 'vitest'
import {
  createUnstableSalvageDecayRecord,
  evaluateDecayOutcome,
  validateUnstableSalvageDecayRegistry,
} from './unstableSalvageDecayRegistry'

describe('unstableSalvageDecayRegistry', () => {
  it('creates a valid unstable record', () => {
    const record = createUnstableSalvageDecayRecord({
      salvageId: 'salvage-1',
      stabilityKind: 'unstable',
      recoveryWeek: 3,
      decayTicks: 2,
      handlingOutcome: 'pending',
      apparentValue: 40,
    })
    expect(record.salvageId).toBe('salvage-1')
    expect(record.stabilityKind).toBe('unstable')
    expect(record.decayTicks).toBe(2)
  })

  it('rejects empty salvageId', () => {
    expect(() =>
      createUnstableSalvageDecayRecord({
        salvageId: '   ',
        stabilityKind: 'unstable',
        recoveryWeek: 1,
        decayTicks: 1,
        handlingOutcome: 'pending',
      })
    ).toThrow(/salvageId is required/)
  })

  it('rejects invalid stabilityKind', () => {
    expect(() =>
      createUnstableSalvageDecayRecord({
        salvageId: 's1',
        stabilityKind: 'volatile' as 'unstable',
        recoveryWeek: 1,
        decayTicks: 1,
        handlingOutcome: 'pending',
      })
    ).toThrow(/stabilityKind is invalid/)
  })

  it('validates uniqueness and rejects duplicates', () => {
    const a = createUnstableSalvageDecayRecord({
      salvageId: 'a',
      stabilityKind: 'unstable',
      recoveryWeek: 1,
      decayTicks: 3,
      handlingOutcome: 'pending',
    })
    const b = createUnstableSalvageDecayRecord({
      salvageId: 'a',
      stabilityKind: 'stable',
      recoveryWeek: 1,
      decayTicks: 0,
      handlingOutcome: 'preserved',
    })
    const result = validateUnstableSalvageDecayRegistry([a, b])
    expect(result.valid).toBe(false)
    expect(result.issues).toContain('duplicate salvageId: a')
  })

  it('evaluates decay for unstable pending records', () => {
    const record = createUnstableSalvageDecayRecord({
      salvageId: 'u1',
      stabilityKind: 'unstable',
      recoveryWeek: 5,
      decayTicks: 2,
      handlingOutcome: 'pending',
    })
    expect(evaluateDecayOutcome(record, 6)).toBe('pending')
    expect(evaluateDecayOutcome(record, 7)).toBe('lost')
  })

  it('preserves stable material and stabilized handling', () => {
    const stable = createUnstableSalvageDecayRecord({
      salvageId: 'st',
      stabilityKind: 'stable',
      recoveryWeek: 1,
      decayTicks: 99,
      handlingOutcome: 'pending',
    })
    expect(evaluateDecayOutcome(stable, 100)).toBe('preserved')

    const stabilized = createUnstableSalvageDecayRecord({
      salvageId: 'stab',
      stabilityKind: 'unstable',
      recoveryWeek: 1,
      decayTicks: 1,
      handlingOutcome: 'stabilized',
    })
    expect(evaluateDecayOutcome(stabilized, 10)).toBe('stabilized')
  })
})
