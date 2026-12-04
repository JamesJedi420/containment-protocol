import { describe, expect, it } from 'vitest'
import {
  validateEvidenceIndex,
  validateEvidenceRecord,
  type EvidenceRecord,
} from '../domain/crossAgentEvidenceIndex'

describe('crossAgentEvidenceIndex', () => {
  const validRecord: EvidenceRecord = {
    id: 'ev-3493-001',
    evidenceType: 'linear_issue',
    sourceAgent: 'codex',
    linearIssueIds: ['SPE-3493'],
    freshness: 'verified',
  }

  it('accepts a valid record', () => {
    const result = validateEvidenceRecord(validRecord)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects missing id', () => {
    const result = validateEvidenceRecord({ ...validRecord, id: '' })
    expect(result.valid).toBe(false)
    expect(result.issues.some((issue) => issue.code === 'missing_id')).toBe(true)
  })

  it('rejects duplicate ids in an index', () => {
    const result = validateEvidenceIndex([validRecord, { ...validRecord }])
    expect(result.valid).toBe(false)
    expect(result.issues.some((issue) => issue.code === 'duplicate_id')).toBe(true)
  })

  it('rejects franchise tokens', () => {
    const result = validateEvidenceRecord({ ...validRecord, id: 'scp-001' })
    expect(result.valid).toBe(false)
    expect(result.issues.some((issue) => issue.code === 'franchise_token')).toBe(true)
  })

  it('is deterministic on repeated validation', () => {
    const first = validateEvidenceIndex([validRecord])
    const second = validateEvidenceIndex([validRecord])
    expect(first).toEqual(second)
  })
})
