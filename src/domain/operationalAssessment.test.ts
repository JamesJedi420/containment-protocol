import { describe, expect, it } from 'vitest'
import {
  collectAssessments,
  isIndependentCorroboration,
  normalizeAssessment,
} from './operationalAssessment'

describe('SPE-3025 operational assessment record', () => {
  const staff = {
    id: 'a1',
    subjectId: 'event-x',
    claim: 'door was open',
    provenance: [{ sourceType: 'staff-recollection', sourceRef: 'staff-42' }],
    confidence: 'uncertain',
  }
  const institutional: unknown = {
    id: 'a2',
    subjectId: 'event-x',
    claim: 'door was sealed',
    provenance: [{ sourceType: 'institutional-record', sourceRef: 'log-17' }],
    confidence: 'confirmed',
    contradictionIds: ['a1'],
  }
  const machine: unknown = {
    id: 'a3',
    subjectId: 'event-x',
    claim: 'sensor reports closed',
    provenance: [{ sourceType: 'machine-observation', sourceRef: 'sensor-9', originRef: 'obs-1' }],
    confidence: 'supported',
  }
  const derivative: unknown = {
    id: 'a4',
    subjectId: 'event-x',
    claim: 'report of closed',
    provenance: [
      { sourceType: 'institutional-record', sourceRef: 'summary-3', originRef: 'obs-1' },
    ],
    confidence: 'supported',
    corroborationIds: ['a3'],
  }

  it('normalizes a valid record and rejects malformed', () => {
    const ok = normalizeAssessment(staff)
    expect(ok.status).toBe('ok')
    if (ok.status === 'ok') {
      expect(ok.record.id).toBe('a1')
      expect(Object.isFrozen(ok.record)).toBe(true)
    }
    expect(normalizeAssessment({ id: 'bad' }).status).toBe('invalid')
  })

  it('collects three parallel assessments with contradiction preserved', () => {
    const result = collectAssessments([staff, institutional, machine])
    expect(result.status).toBe('ok')
    if (result.status === 'ok') {
      expect(result.records).toHaveLength(3)
      expect(result.relationships).toEqual([{ fromId: 'a2', toId: 'a1', type: 'contradiction' }])
      expect(result.records.map((r) => r.id)).toEqual(['a1', 'a2', 'a3'])
    }
  })

  it('supports independent corroboration check and shared-origin non-independence', () => {
    const result = collectAssessments([machine, derivative])
    expect(result).toMatchObject({
      status: 'ok',
      relationships: [{ fromId: 'a4', toId: 'a3', type: 'corroboration' }],
    })
    if (result.status !== 'ok') throw new Error(result.reason)
    const staffResult = normalizeAssessment(staff)
    if (staffResult.status !== 'ok') throw new Error(staffResult.reason)
    const [observation, report] = result.records
    expect(isIndependentCorroboration(observation, report)).toBe(false)
    expect(isIndependentCorroboration(observation, staffResult.record)).toBe(true)
  })

  it('mixed-source fixture preserves distinct provenance', () => {
    const result = collectAssessments([staff, institutional, machine])
    expect(result.status).toBe('ok')
    if (result.status === 'ok') {
      const types = result.records.flatMap((r) => r.provenance.map((p) => p.sourceType))
      expect(types).toContain('staff-recollection')
      expect(types).toContain('institutional-record')
      expect(types).toContain('machine-observation')
    }
  })

  it('preserves source identity when only one record supplies origin metadata', () => {
    const result = collectAssessments([
      staff,
      { ...staff, id: 'copy', provenance: [{ ...staff.provenance[0], originRef: 'origin' }] },
    ])
    if (result.status !== 'ok') throw new Error(result.reason)
    const [original, copy] = result.records
    expect(isIndependentCorroboration(original, copy)).toBe(false)
    expect(isIndependentCorroboration(copy, original)).toBe(false)
  })

  it.each(['contradiction', 'corroboration'])('rejects invalid %s references', (kind) => {
    const field = kind + 'Ids'
    for (const value of ['a2', ['a2', 123], ['  ']]) {
      expect(normalizeAssessment({ ...staff, [field]: value })).toEqual({
        status: 'invalid',
        reason: 'invalid-' + kind + '-id',
      })
    }
    expect(collectAssessments([{ ...staff, [field]: ['uncollected'] }])).toEqual({
      status: 'invalid',
      reason: 'unknown-' + kind + '-id',
    })
    expect(collectAssessments([{ ...staff, [field]: ['a3'] }, machine]).status).toBe('ok')
  })
})
