import { describe, expect, it } from 'vitest'
import {
  CIVILIAN_DISPOSITION_FIXTURE,
  evaluateDispositionTransition,
  validateCivilianDispositionRecord,
  type CivilianCohortDispositionRecord,
} from '../domain/civilianDisplacementReturnRegistry'

describe('civilianDisplacementReturnRegistry', () => {
  it('validates fixture records', () => {
    for (const record of CIVILIAN_DISPOSITION_FIXTURE) {
      const result = validateCivilianDispositionRecord(record)
      expect(result.valid).toBe(true)
      expect(result.issues).toEqual([])
    }
  })

  it('rejects unknown disposition and missing destination for returned', () => {
    const bad = {
      id: 'disposition-record:bad',
      cohortRef: 'cohort:bad',
      currentDisposition: 'returned',
      lastTransitionReason: 'none',
      provenanceRef: 'event:bad',
    }
    const result = validateCivilianDispositionRecord(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_destination_for_return')).toBe(true)
  })

  it('blocks return on unresolved hazard', () => {
    const record = CIVILIAN_DISPOSITION_FIXTURE[0]!
    const transition = evaluateDispositionTransition(record, 'hazard_unresolved')
    expect(transition.blocked).toBe(true)
    expect(transition.nextDisposition).toBe('temporary_housing')
    expect(transition.reason).toBe('hazard_unresolved')
  })

  it('moves to return_pending when hazard cleared', () => {
    const record = CIVILIAN_DISPOSITION_FIXTURE[0]!
    const transition = evaluateDispositionTransition(record, 'hazard_cleared')
    expect(transition.blocked).toBe(false)
    expect(transition.nextDisposition).toBe('return_pending')
  })

  it('completes return when destination accessible', () => {
    const pending: CivilianCohortDispositionRecord = {
      id: 'disposition-record:pending',
      cohortRef: 'cohort:pending',
      currentDisposition: 'return_pending',
      destinationRef: 'site:home',
      lastTransitionReason: 'hazard_cleared',
      provenanceRef: 'event:clear',
    }
    const transition = evaluateDispositionTransition(pending, 'destination_accessible')
    expect(transition.blocked).toBe(false)
    expect(transition.nextDisposition).toBe('returned')
  })

  it('allows durable relocation from pending with none', () => {
    const pending: CivilianCohortDispositionRecord = {
      id: 'disposition-record:pending',
      cohortRef: 'cohort:pending',
      currentDisposition: 'return_pending',
      lastTransitionReason: 'none',
      provenanceRef: 'event:clear',
    }
    const transition = evaluateDispositionTransition(pending, 'none')
    expect(transition.blocked).toBe(false)
    expect(transition.nextDisposition).toBe('durably_relocated')
  })

  it('is idempotent for terminal dispositions', () => {
    const returned: CivilianCohortDispositionRecord = {
      id: 'disposition-record:done',
      cohortRef: 'cohort:done',
      currentDisposition: 'returned',
      destinationRef: 'site:home',
      lastTransitionReason: 'destination_accessible',
      provenanceRef: 'event:return',
    }
    const transition = evaluateDispositionTransition(returned, 'hazard_unresolved')
    expect(transition.nextDisposition).toBe('returned')
    expect(transition.blocked).toBe(false)
  })

  it('rejects malformed input', () => {
    expect(validateCivilianDispositionRecord(null).valid).toBe(false)
    expect(validateCivilianDispositionRecord({}).valid).toBe(false)
    expect(validateCivilianDispositionRecord('string').valid).toBe(false)
  })
})
