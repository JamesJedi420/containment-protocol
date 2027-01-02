import { describe, expect, it } from 'vitest'
import {
  RESTRICTIVE_ORDER_FIXTURE_RECORDS,
  normalizeRestrictiveOrderRecords,
  validateRestrictiveOrderRecords,
} from './restrictiveOrderRegistry'

describe('restrictiveOrderRegistry', () => {
  it('validates fixture records', () => {
    const result = validateRestrictiveOrderRecords(RESTRICTIVE_ORDER_FIXTURE_RECORDS)
    expect(result.valid).toBe(true)
    expect(result.issues).toEqual([])
  })

  it('normalizes fixture records in id order', () => {
    const normalized = normalizeRestrictiveOrderRecords(RESTRICTIVE_ORDER_FIXTURE_RECORDS)
    expect(normalized).not.toBeNull()
    expect(normalized?.map((r) => r.id)).toEqual([
      'order:quarantine-01',
      'order:security-02',
    ])
  })

  it('rejects unknown trigger', () => {
    const bad = [
      {
        id: 'order:bad',
        planRef: 'plan:test',
        trigger: 'unknown_trigger',
        enforcementOwner: 'public_health',
        releaseConditions: ['clear'],
        legalBasisRef: 'basis:test',
      },
    ]
    const result = validateRestrictiveOrderRecords(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'unknown_trigger')).toBe(true)
  })

  it('rejects duplicate ids', () => {
    const bad = [
      RESTRICTIVE_ORDER_FIXTURE_RECORDS[0],
      { ...RESTRICTIVE_ORDER_FIXTURE_RECORDS[0] },
    ]
    const result = validateRestrictiveOrderRecords(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'duplicate_record_id')).toBe(true)
  })
})
