import { describe, expect, it } from 'vitest'
import {
  createObjectiveLifecycleRecord,
  validateObjectiveLifecycleRegistry,
  transitionObjectiveLifecycle,
  resolveTerminalPrecedence,
  type ObjectiveLifecycleRecord,
} from './objectiveEligibilityLifecycleRegistry'

describe('objectiveEligibilityLifecycleRegistry (SPE-3519 slice 1)', () => {
  const base: ObjectiveLifecycleRecord = {
    objectiveId: 'obj-1',
    eligibility: 'ineligible',
    visibility: 'concealed',
    disposition: 'active',
  }

  it('creates a concealed ineligible record', () => {
    const record = createObjectiveLifecycleRecord(base)
    expect(record.visibility).toBe('concealed')
    expect(record.eligibility).toBe('ineligible')
  })

  it('fails closed on missing supersededBy for superseded disposition', () => {
    expect(() =>
      createObjectiveLifecycleRecord({
        ...base,
        disposition: 'superseded',
      }),
    ).toThrow(/supersededBy/)
  })

  it('transitions visibility exactly once to revealed', () => {
    const next = transitionObjectiveLifecycle({
      record: base,
      nextVisibility: 'revealed',
      reasonCode: 'reveal_condition_met',
    })
    expect(next.visibility).toBe('revealed')
    expect(next.reasonCode).toBe('reveal_condition_met')
  })

  it('invalidates without deleting history', () => {
    const invalidated = transitionObjectiveLifecycle({
      record: base,
      nextDisposition: 'invalidated',
      reasonCode: 'source_condition_lost',
    })
    expect(invalidated.disposition).toBe('invalidated')
    expect(invalidated.objectiveId).toBe(base.objectiveId)
  })

  it('resolves terminal precedence by lowest rank', () => {
    const a = createObjectiveLifecycleRecord({
      ...base,
      objectiveId: 'a',
      eligibility: 'eligible',
      terminalPrecedence: 2,
    })
    const b = createObjectiveLifecycleRecord({
      ...base,
      objectiveId: 'b',
      eligibility: 'eligible',
      terminalPrecedence: 1,
    })
    const winner = resolveTerminalPrecedence([a, b])
    expect(winner?.objectiveId).toBe('b')
  })

  it('fails closed on precedence tie', () => {
    const a = createObjectiveLifecycleRecord({
      ...base,
      objectiveId: 'a',
      eligibility: 'eligible',
      terminalPrecedence: 1,
    })
    const b = createObjectiveLifecycleRecord({
      ...base,
      objectiveId: 'b',
      eligibility: 'eligible',
      terminalPrecedence: 1,
    })
    expect(() => resolveTerminalPrecedence([a, b])).toThrow(/tie/)
  })

  it('detects duplicate objectiveIds', () => {
    const errors = validateObjectiveLifecycleRegistry([base, base])
    expect(errors).toContain('duplicate objectiveId: obj-1')
  })
})
