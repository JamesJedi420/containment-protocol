import { describe, expect, it } from 'vitest'
import {
  hasBlockingIssues,
  validateCompendiumRecord,
  type CompendiumRecord,
} from '../domain/compendiumConsistency'
import { createOperationalExplanationRecord } from '../domain/operationalExplanation'

const record: CompendiumRecord = {
  id: 'a1',
  family: 'test',
  scale: 'hardness tier 3',
  statusTerm: 'blocked',
  confidenceTerm: 'confirmed',
  actionTerm: 'Assign another responder',
  blockerMessage: 'Access blocked. Assign another responder.',
}

const explanation = createOperationalExplanationRecord({
  source: { system: 'deployable_readiness', recordType: 'readiness_composition', recordId: 'r1' },
  subjectId: 'test-response',
  reasonCode: 'readiness.blocked',
  severity: 'blocked',
  lifecycle: 'active',
  summary: 'Assignment blocked.',
  cause: 'The current responder is unavailable.',
  currentEffect: 'The response cannot proceed.',
  confidence: 'confirmed',
  correctionCondition: 'Assign another responder.',
  correctiveAction: { label: 'Assign another responder' },
})

const copyReview = { explanation, actionTermIsCorrectiveLabel: true }

describe('compendiumConsistency', () => {
  it('reports each missing required field in a stable order', () => {
    const issues = validateCompendiumRecord({})
    expect(issues.map(({ code, field }) => [code, field])).toEqual(
      ['id', 'family', 'scale', 'statusTerm', 'confidenceTerm', 'actionTerm'].map((field) => [
        'missing-field',
        field,
      ])
    )
    expect(hasBlockingIssues(issues)).toBe(true)
  })

  it.each(['id', 'family', 'scale', 'statusTerm', 'confidenceTerm', 'actionTerm'] as const)(
    'treats a whitespace-only %s as missing',
    (field) => {
      const issues = validateCompendiumRecord({ ...record, [field]: ' \t' }, copyReview)
      expect(issues).toMatchObject([{ code: 'missing-field', field }])
      expect(hasBlockingIssues(issues)).toBe(true)
    }
  )

  it('accepts rank comparison for governed durability tiers', () => {
    expect(validateCompendiumRecord(record, { rankedHardnessUse: 'rank-comparison' })).toEqual([])
  })

  it.each(['equal-interval-arithmetic', 'material-conversion'] as const)(
    'rejects %s on ranked hardness',
    (rankedHardnessUse) => {
      const issues = validateCompendiumRecord(record, { rankedHardnessUse })
      expect(issues).toMatchObject([{ code: 'invalid-scale', field: 'scale' }])
      expect(hasBlockingIssues(issues)).toBe(true)
    }
  )

  it('flags each status, confidence, and corrective-label mismatch against the bound owner copy', () => {
    const issues = validateCompendiumRecord(
      { ...record, statusTerm: 'unavailable', confidenceTerm: 'supported', actionTerm: 'Report' },
      copyReview
    )
    expect(issues.map(({ code, field }) => [code, field])).toEqual([
      ['terminology-drift', 'statusTerm'],
      ['terminology-drift', 'confidenceTerm'],
      ['terminology-drift', 'actionTerm'],
    ])
  })

  it('keeps a blocked command label separate from a corrective-action label', () => {
    expect(validateCompendiumRecord({ ...record, actionTerm: 'Contain' }, { explanation })).toEqual(
      []
    )
  })

  it('does not classify unbound terminology or scale labels by a local allowlist', () => {
    expect(
      validateCompendiumRecord({ ...record, confidenceTerm: 'suspected', scale: 'Uncommon' })
    ).toEqual([])
  })

  it.each([undefined, '', 'No next step is available.', 'Do not assign another responder.'])(
    'reports a missing bound recovery step in %s',
    (blockerMessage) => {
      expect(validateCompendiumRecord({ ...record, blockerMessage }, copyReview)).toMatchObject([
        { code: 'non-actionable-blocker', field: 'blockerMessage' },
      ])
    }
  )

  it('accepts the owner-supplied recovery sentence without keyword guesses', () => {
    expect(validateCompendiumRecord(record, copyReview)).toEqual([])
  })

  it.each([
    ['LF', '\n\n'],
    ['CRLF with whitespace on the blank line', '\r\n \t\r\n'],
  ])('accepts exact recovery after an unpunctuated paragraph heading (%s)', (_, separator) => {
    const correctionCondition = 'Replace the failed sensor.'
    const blockerMessage = ['Access blocked', correctionCondition].join(separator)
    expect(
      validateCompendiumRecord(
        { ...record, blockerMessage },
        { explanation: { severity: 'blocked', confidence: 'confirmed', correctionCondition } }
      )
    ).toEqual([])
  })

  describe('multi-sentence recovery copy', () => {
    const correctionCondition = 'Replace the failed sensor. Then run calibration.'
    const context = {
      explanation: { severity: 'blocked', confidence: 'confirmed', correctionCondition },
    } as const

    it.each([
      ['verbatim', correctionCondition],
      [
        'with normalized casing, spacing, punctuation and line breaks',
        'Access blocked.\r\nREPLACE the failed sensor!\r\nThen  run calibration!',
      ],
    ])('accepts the full approved correction %s', (_caseName, blockerMessage) => {
      expect(validateCompendiumRecord({ ...record, blockerMessage }, context)).toEqual([])
    })

    it('requires the full correction when the owner also supplies a shorter action label', () => {
      const label = 'Replace the failed sensor'
      const labeledContext = {
        explanation: { ...context.explanation, correctiveAction: { label } },
      }

      expect(
        validateCompendiumRecord({ ...record, blockerMessage: label }, labeledContext)
      ).toEqual([
        {
          code: 'non-actionable-blocker',
          field: 'blockerMessage',
          message: 'Blocked-action copy omits the recovery step from the operational explanation',
        },
      ])
      expect(
        validateCompendiumRecord({ ...record, blockerMessage: correctionCondition }, labeledContext)
      ).toEqual([])
    })

    it.each([undefined, ' \t'])(
      'uses the corrective label when the correction condition is %s',
      (correctionCondition) => {
        expect(
          validateCompendiumRecord(record, {
            ...copyReview,
            explanation: { ...explanation, correctionCondition },
          })
        ).toEqual([])
      }
    )

    const wrappedCorrection = 'Replace the failed\nsensor. Then run calibration.'
    it.each([
      ['blocker copy', correctionCondition, wrappedCorrection],
      ['approved correction', wrappedCorrection, correctionCondition],
    ])(
      'treats a line wrap inside the %s as whitespace',
      (_caseName, correction, blockerMessage) => {
        expect(
          validateCompendiumRecord(
            { ...record, blockerMessage },
            {
              explanation: { ...context.explanation, correctionCondition: correction },
            }
          )
        ).toEqual([])
      }
    )

    it.each([
      ['the first step is missing', 'Then run calibration.'],
      ['the second step is missing', 'Replace the failed sensor.'],
      [
        'a step is interleaved',
        'Replace the failed sensor. Notify the operator. Then run calibration.',
      ],
      [
        'a paragraph is interleaved',
        'Replace the failed sensor.\n\nNotify the operator\n\nThen run calibration.',
      ],
      ['the steps are reversed', 'Then run calibration. Replace the failed sensor.'],
      ['a step is negated', 'Do not replace the failed sensor. Then run calibration.'],
      ['negation is wrapped', 'Do not\nreplace the failed sensor. Then run calibration.'],
    ])('reports non-actionable recovery when %s', (_caseName, blockerMessage) => {
      expect(validateCompendiumRecord({ ...record, blockerMessage }, context)).toMatchObject([
        { code: 'non-actionable-blocker', field: 'blockerMessage' },
      ])
    })
  })

  it('leaves recovery unassessed when the bound owner supplies no recovery step', () => {
    expect(
      validateCompendiumRecord(record, {
        explanation: { severity: 'blocked', confidence: 'confirmed' },
      })
    ).toEqual([])
  })

  it('reports standalone engineering jargon on the affected field consistently', () => {
    const input = { ...record, blockerMessage: 'GameState hydrate failed after it was dehydrated.' }
    const issues = validateCompendiumRecord(input)
    expect(issues).toEqual([
      {
        code: 'jargon-leak',
        field: 'blockerMessage',
        message: 'Internal jargon leaked: GameState',
      },
      { code: 'jargon-leak', field: 'blockerMessage', message: 'Internal jargon leaked: hydrate' },
    ])
    expect(validateCompendiumRecord(input)).toEqual(issues)
  })
})
