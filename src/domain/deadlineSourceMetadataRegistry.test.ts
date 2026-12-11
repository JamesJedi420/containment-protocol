import { describe, expect, it } from 'vitest'
import {
  validateDeadlineSourceMetadataRecord,
  explainDeadlineSource,
  applySourceShift,
  type DeadlineSourceMetadataRecord,
} from './deadlineSourceMetadataRegistry'

const VALID_RECORD: DeadlineSourceMetadataRecord = {
  id: 'deadline-src:social-gala',
  sourceType: 'social_event',
  sourceRef: 'event:annual-gala',
  explanationTag: 'gala-opening',
  shiftBehavior: 'extends_on_source_delay',
  shiftFactor: 1,
}

describe('deadlineSourceMetadataRegistry', () => {
  it('validates a well-formed source metadata record', () => {
    const result = validateDeadlineSourceMetadataRecord(VALID_RECORD)
    expect(result.valid).toBe(true)
    expect(result.issues).toEqual([])
  })

  it('rejects missing id', () => {
    const result = validateDeadlineSourceMetadataRecord({ ...VALID_RECORD, id: '' })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_id')).toBe(true)
  })

  it('rejects invalid source type', () => {
    const result = validateDeadlineSourceMetadataRecord({
      ...VALID_RECORD,
      sourceType: 'not_a_source' as any,
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'invalid_source_type')).toBe(true)
  })

  it('explains different source types with distinct phrasing', () => {
    const social = explainDeadlineSource(VALID_RECORD)
    const celestial = explainDeadlineSource({
      ...VALID_RECORD,
      sourceType: 'celestial_event',
      explanationTag: 'solstice',
    })
    expect(social).toContain('social event')
    expect(celestial).toContain('celestial event')
    expect(social).not.toBe(celestial)
  })

  it('applies source-linked shift behavior deterministically', () => {
    expect(applySourceShift(10, VALID_RECORD, 2)).toBe(12)
    expect(applySourceShift(10, VALID_RECORD, -1)).toBe(10)
    const fixed = applySourceShift(10, { ...VALID_RECORD, shiftBehavior: 'fixed' }, 5)
    expect(fixed).toBe(10)
    const independent = applySourceShift(10, { ...VALID_RECORD, shiftBehavior: 'independent' }, 5)
    expect(independent).toBe(10)
  })

  it('two clocks can share timing surface but differ by source type and shift', () => {
    const clockA = { ...VALID_RECORD, id: 'a', sourceType: 'social_event' as const, shiftBehavior: 'extends_on_source_delay' as const }
    const clockB = { ...VALID_RECORD, id: 'b', sourceType: 'season' as const, shiftBehavior: 'fixed' as const }
    expect(explainDeadlineSource(clockA)).not.toBe(explainDeadlineSource(clockB))
    expect(applySourceShift(8, clockA, 3)).not.toBe(applySourceShift(8, clockB, 3))
  })
})
