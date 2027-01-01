/**
 * SPE-299 — unstable salvage decay registry tests (slice 1).
 */

import { describe, expect, it } from 'vitest'
import {
  createUnstableSalvageDecayRecord,
  validateUnstableSalvageDecayRegistry,
  type UnstableSalvageDecayRecord,
} from './unstableSalvageDecayRegistry'

describe('unstableSalvageDecayRegistry', () => {
  it('creates a valid unstable record with positive decay clock', () => {
    const record = createUnstableSalvageDecayRecord({
      salvageId: 'salvage-a',
      stabilityKind: 'unstable',
      recoveryWeek: 3,
      decayClockWeeks: 2,
      apparentValue: 100,
    })
    expect(record.salvageId).toBe('salvage-a')
    expect(record.stabilityKind).toBe('unstable')
    expect(record.decayClockWeeks).toBe(2)
  })

  it('creates a valid stable record with zero clock', () => {
    const record = createUnstableSalvageDecayRecord({
      salvageId: 'stable-b',
      stabilityKind: 'stable',
      recoveryWeek: 1,
      decayClockWeeks: 0,
      apparentValue: 50,
    })
    expect(record.stabilityKind).toBe('stable')
    expect(record.decayClockWeeks).toBe(0)
  })

  it('rejects unstable with non-positive clock', () => {
    expect(() =>
      createUnstableSalvageDecayRecord({
        salvageId: 'bad',
        stabilityKind: 'unstable',
        recoveryWeek: 0,
        decayClockWeeks: 0,
        apparentValue: 10,
      })
    ).toThrow(/positive decayClockWeeks/)
  })

  it('rejects stable with non-zero clock', () => {
    expect(() =>
      createUnstableSalvageDecayRecord({
        salvageId: 'bad-stable',
        stabilityKind: 'stable',
        recoveryWeek: 0,
        decayClockWeeks: 1,
        apparentValue: 10,
      })
    ).toThrow(/zero decayClockWeeks/)
  })

  it('rejects missing salvageId', () => {
    expect(() =>
      createUnstableSalvageDecayRecord({
        salvageId: '   ',
        stabilityKind: 'unstable',
        recoveryWeek: 0,
        decayClockWeeks: 1,
        apparentValue: 10,
      })
    ).toThrow(/salvageId is required/)
  })

  it('rejects invalid stabilityKind', () => {
    expect(() =>
      createUnstableSalvageDecayRecord({
        salvageId: 'x',
        stabilityKind: 'volatile' as 'unstable',
        recoveryWeek: 0,
        decayClockWeeks: 1,
        apparentValue: 10,
      })
    ).toThrow(/stabilityKind is invalid/)
  })

  it('accepts optional handling path and outcome', () => {
    const record = createUnstableSalvageDecayRecord({
      salvageId: 'handled',
      stabilityKind: 'unstable',
      recoveryWeek: 5,
      decayClockWeeks: 1,
      apparentValue: 80,
      handlingPath: 'stabilize-in-lab',
      outcome: 'stabilized',
    })
    expect(record.handlingPath).toBe('stabilize-in-lab')
    expect(record.outcome).toBe('stabilized')
  })

  it('rejects invalid outcome', () => {
    expect(() =>
      createUnstableSalvageDecayRecord({
        salvageId: 'bad-out',
        stabilityKind: 'unstable',
        recoveryWeek: 0,
        decayClockWeeks: 1,
        apparentValue: 10,
        outcome: 'lost' as 'collapsed',
      })
    ).toThrow(/outcome is invalid/)
  })

  it('validates a clean registry', () => {
    const records: UnstableSalvageDecayRecord[] = [
      createUnstableSalvageDecayRecord({
        salvageId: 'a',
        stabilityKind: 'unstable',
        recoveryWeek: 2,
        decayClockWeeks: 3,
        apparentValue: 120,
      }),
      createUnstableSalvageDecayRecord({
        salvageId: 'b',
        stabilityKind: 'stable',
        recoveryWeek: 2,
        decayClockWeeks: 0,
        apparentValue: 40,
      }),
    ]
    const result = validateUnstableSalvageDecayRegistry(records)
    expect(result.valid).toBe(true)
    expect(result.issues).toEqual([])
  })

  it('detects duplicate salvageId', () => {
    const records = [
      createUnstableSalvageDecayRecord({
        salvageId: 'dup',
        stabilityKind: 'unstable',
        recoveryWeek: 0,
        decayClockWeeks: 1,
        apparentValue: 10,
      }),
      createUnstableSalvageDecayRecord({
        salvageId: 'dup',
        stabilityKind: 'stable',
        recoveryWeek: 0,
        decayClockWeeks: 0,
        apparentValue: 5,
      }),
    ]
    const result = validateUnstableSalvageDecayRegistry(records)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.includes('duplicate salvageId: dup'))).toBe(true)
  })

  it('detects missing and invalid fields on validation', () => {
    const bad: UnstableSalvageDecayRecord = {
      salvageId: '',
      stabilityKind: 'unstable',
      recoveryWeek: -1,
      decayClockWeeks: 0,
      apparentValue: -5,
    }
    const result = validateUnstableSalvageDecayRegistry([bad])
    expect(result.valid).toBe(false)
    expect(result.issues.length).toBeGreaterThan(0)
  })
})
