import { describe, expect, it } from 'vitest'
import {
  findRepeatedTimestampSignatures,
  hasRecoverableTrace,
  validateTemporalEvidenceRecord,
  type TemporalEvidenceRecord,
} from './temporalEvidenceRegistry'

function baseRecord(overrides: Partial<TemporalEvidenceRecord> = {}): TemporalEvidenceRecord {
  return {
    id: 'te-1',
    kind: 'missing_time_window',
    label: 'Short missing-time window',
    observedWeek: 12,
    confidence: 'medium',
    discrepancyHours: 2.5,
    ...overrides,
  }
}

describe('temporalEvidenceRegistry', () => {
  it('accepts a valid missing-time window with discrepancy', () => {
    const result = validateTemporalEvidenceRecord(baseRecord())
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects missing id and label', () => {
    const result = validateTemporalEvidenceRecord(baseRecord({ id: '  ', label: '' }))
    expect(result.valid).toBe(false)
    expect(result.issues.map((i) => i.code)).toContain('missing_id')
    expect(result.issues.map((i) => i.code)).toContain('missing_label')
  })

  it('rejects invalid kind and confidence', () => {
    const result = validateTemporalEvidenceRecord(
      baseRecord({ kind: 'time_travel' as never, confidence: 'certain' as never })
    )
    expect(result.valid).toBe(false)
    expect(result.issues.map((i) => i.code)).toContain('invalid_kind')
    expect(result.issues.map((i) => i.code)).toContain('invalid_confidence')
  })

  it('rejects non-integer week and negative discrepancy', () => {
    const result = validateTemporalEvidenceRecord(
      baseRecord({ observedWeek: -1, discrepancyHours: -0.5 })
    )
    expect(result.valid).toBe(false)
    expect(result.issues.map((i) => i.code)).toContain('invalid_week')
    expect(result.issues.map((i) => i.code)).toContain('invalid_discrepancy')
  })

  it('requires deviceRefs for repeated timestamp signature', () => {
    const result = validateTemporalEvidenceRecord(
      baseRecord({
        kind: 'repeated_timestamp_signature',
        deviceRefs: ['watch-a'],
      })
    )
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_device_refs_for_signature')).toBe(true)
  })

  it('accepts repeated signature linking two devices', () => {
    const result = validateTemporalEvidenceRecord(
      baseRecord({
        kind: 'repeated_timestamp_signature',
        deviceRefs: ['watch-a', 'cctv-b'],
        recoverableTrace: 'matching 14:07:03 freeze',
      })
    )
    expect(result.valid).toBe(true)
  })

  it('requires subjectRef for returned-subject intake', () => {
    const result = validateTemporalEvidenceRecord(
      baseRecord({ kind: 'returned_subject_intake', subjectRef: '' })
    )
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_subject_for_intake')).toBe(true)
  })

  it('accepts returned-subject intake from memory gap', () => {
    const result = validateTemporalEvidenceRecord(
      baseRecord({
        kind: 'returned_subject_intake',
        subjectRef: 'subject-42',
        label: 'Returned with missing hours',
        recoverableTrace: 'memory gap and log discontinuity',
      })
    )
    expect(result.valid).toBe(true)
  })

  it('warns when precursor flag is set on non-instrument kind', () => {
    const result = validateTemporalEvidenceRecord(
      baseRecord({ kind: 'missing_time_window', precursor: true })
    )
    expect(result.valid).toBe(true)
    expect(result.issues.some((i) => i.code === 'precursor_without_instrument_kind')).toBe(true)
  })

  it('accepts precursor instrument anomaly', () => {
    const result = validateTemporalEvidenceRecord(
      baseRecord({
        kind: 'precursor_instrument',
        precursor: true,
        label: 'Compass spin before manifestation',
        deviceRefs: ['compass-1'],
      })
    )
    expect(result.valid).toBe(true)
  })

  it('warns on unsubstantiated marked admissible', () => {
    const result = validateTemporalEvidenceRecord(
      baseRecord({ confidence: 'unsubstantiated', institutionalAdmissible: true })
    )
    expect(result.valid).toBe(true)
    expect(result.issues.some((i) => i.code === 'unsubstantiated_marked_admissible')).toBe(true)
  })

  it('finds only valid repeated signatures', () => {
    const valid = baseRecord({
      id: 'sig-1',
      kind: 'repeated_timestamp_signature',
      deviceRefs: ['a', 'b'],
    })
    const invalid = baseRecord({
      id: 'sig-2',
      kind: 'repeated_timestamp_signature',
      deviceRefs: ['only-one'],
    })
    const found = findRepeatedTimestampSignatures([valid, invalid, baseRecord()])
    expect(found.map((r) => r.id)).toEqual(['sig-1'])
  })

  it('detects recoverable trace', () => {
    expect(hasRecoverableTrace(baseRecord({ recoverableTrace: 'CCTV jump' }))).toBe(true)
    expect(hasRecoverableTrace(baseRecord())).toBe(false)
  })
})
