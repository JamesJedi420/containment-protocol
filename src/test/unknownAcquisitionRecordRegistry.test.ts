import { describe, expect, it } from 'vitest'
import {
  lookupUnknownAcquisitionRecord,
  normalizeUnknownAcquisitionRecord,
  validateUnknownAcquisitionRecord,
  type UnknownAcquisitionRecord,
} from '../domain/unknownAcquisitionRecordRegistry'

describe('unknownAcquisitionRecordRegistry', () => {
  const baseRecord: UnknownAcquisitionRecord = {
    id: 'acq-1',
    label: 'Untraced specimen',
    acquisitionState: 'unknown',
    entityRef: 'entity:specimen-1',
  }

  it('represents all three acquisition states', () => {
    for (const acquisitionState of ['unknown', 'negative_fact', 'rediscovered'] as const) {
      const record = { ...baseRecord, acquisitionState }
      const result = validateUnknownAcquisitionRecord(record)
      expect(result.valid).toBe(true)
      expect(result.issues).toEqual([])
    }
  })

  it('keeps negative facts and rediscovery loop distinct', () => {
    const record: UnknownAcquisitionRecord = {
      ...baseRecord,
      acquisitionState: 'rediscovered',
      negativeFacts: [{ predicate: 'not-acquired-from-field', scope: 'origin' }],
      rediscoveryLoop: { loopCount: 2, lastAlarmWeek: 4, forgottenWarningRefs: ['warn-1'] },
    }

    const validation = validateUnknownAcquisitionRecord(record)
    expect(validation.valid).toBe(true)

    const normalized = normalizeUnknownAcquisitionRecord(record)
    expect(normalized.negativeFacts?.[0]?.predicate).toBe('not-acquired-from-field')
    expect(normalized.rediscoveryLoop?.loopCount).toBe(2)
    expect(normalized.acquisitionState).toBe('rediscovered')
  })

  it('warns when negative facts lack an entity reference', () => {
    const record: UnknownAcquisitionRecord = {
      id: 'acq-2',
      label: 'Gap specimen',
      acquisitionState: 'negative_fact',
      negativeFacts: [{ predicate: 'no-prior-custody' }],
    }

    const result = validateUnknownAcquisitionRecord(record)
    expect(result.valid).toBe(true)
    expect(result.issues.some((issue) => issue.code === 'negative_facts_without_entity_ref')).toBe(true)
  })

  it('rejects rediscovery loop with zero count and alarm reference', () => {
    const record: UnknownAcquisitionRecord = {
      ...baseRecord,
      rediscoveryLoop: { loopCount: 0, lastAlarmWeek: 1 },
    }

    const result = validateUnknownAcquisitionRecord(record)
    expect(result.valid).toBe(false)
    expect(result.issues.some((issue) => issue.code === 'rediscovery_loop_zero_with_alarm_ref')).toBe(true)
  })

  it('rejects franchise tokens', () => {
    const record: UnknownAcquisitionRecord = {
      ...baseRecord,
      label: 'SCP specimen',
    }

    const result = validateUnknownAcquisitionRecord(record)
    expect(result.valid).toBe(false)
    expect(result.issues.some((issue) => issue.code === 'franchise_token_in_field')).toBe(true)
  })

  it('normalizes and looks up deterministically', () => {
    const record: UnknownAcquisitionRecord = {
      id: '  acq-3  ',
      label: '  Traceable  ',
      acquisitionState: 'unknown',
      negativeFacts: [
        { predicate: 'b-predicate' },
        { predicate: 'a-predicate' },
      ],
      entityRef: 'entity:trace',
    }

    const normalized = normalizeUnknownAcquisitionRecord(record)
    expect(normalized.id).toBe('acq-3')
    expect(normalized.negativeFacts?.map((fact) => fact.predicate)).toEqual(['a-predicate', 'b-predicate'])

    const lookup = lookupUnknownAcquisitionRecord([record], 'acq-3')
    expect(lookup.status).toBe('found')
    expect(lookup.record?.id).toBe('acq-3')
  })

  it('returns unknown or ambiguous lookup status', () => {
    const records: UnknownAcquisitionRecord[] = [
      { ...baseRecord, id: 'dup' },
      { ...baseRecord, id: 'dup', label: 'Other' },
    ]

    expect(lookupUnknownAcquisitionRecord(records, 'missing').status).toBe('unknown')
    expect(lookupUnknownAcquisitionRecord(records, 'dup').status).toBe('ambiguous')
    expect(lookupUnknownAcquisitionRecord(records, '').status).toBe('invalid')
  })
})
