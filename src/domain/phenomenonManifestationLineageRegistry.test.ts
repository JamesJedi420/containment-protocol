import { describe, expect, it } from 'vitest'
import {
  type PhenomenonManifestationLineageRecord,
  projectLineageForPhenomenon,
  validatePhenomenonManifestationLineageRecord,
} from './phenomenonManifestationLineageRegistry'

describe('phenomenonManifestationLineageRegistry', () => {
  const base: PhenomenonManifestationLineageRecord = {
    id: 'lin-001',
    phenomenonRef: 'phenom-aurora',
    localManifestationRef: 'event-local-42',
    kind: 'event_occurrence',
    occurrenceKey: 'occ-week-12-site-7',
  }

  it('accepts a valid record', () => {
    const result = validatePhenomenonManifestationLineageRecord(base)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects missing required fields', () => {
    const result = validatePhenomenonManifestationLineageRecord({
      ...base,
      id: '',
      phenomenonRef: '',
      occurrenceKey: '',
    })
    expect(result.valid).toBe(false)
    expect(result.issues.map((i) => i.code)).toContain('missing_id')
    expect(result.issues.map((i) => i.code)).toContain('missing_phenomenon_ref')
    expect(result.issues.map((i) => i.code)).toContain('missing_occurrence_key')
  })

  it('rejects duplicate occurrence key', () => {
    const existing = new Set(['occ-week-12-site-7'])
    const result = validatePhenomenonManifestationLineageRecord(base, existing)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'duplicate_occurrence_key')).toBe(true)
  })

  it('rejects invalid kind', () => {
    const result = validatePhenomenonManifestationLineageRecord({
      ...base,
      kind: 'unknown' as never,
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'invalid_kind')).toBe(true)
  })

  it('projects lineage for one phenomenon with multiple manifestations, sorted by occurrence key', () => {
    const records: PhenomenonManifestationLineageRecord[] = [
      { ...base, id: 'a', occurrenceKey: 'z-key', localManifestationRef: 'loc-z' },
      { ...base, id: 'b', occurrenceKey: 'a-key', localManifestationRef: 'loc-a', closed: true },
      {
        id: 'other',
        phenomenonRef: 'other-phenom',
        localManifestationRef: 'loc-other',
        kind: 'site_field',
        occurrenceKey: 'other-key',
      },
    ]
    const projection = projectLineageForPhenomenon('phenom-aurora', records)
    expect(projection.phenomenonRef).toBe('phenom-aurora')
    expect(projection.manifestations).toHaveLength(2)
    expect(projection.manifestations[0]!.occurrenceKey).toBe('a-key')
    expect(projection.manifestations[0]!.closed).toBe(true)
    expect(projection.manifestations[1]!.occurrenceKey).toBe('z-key')
  })

  it('returns empty projection for unknown phenomenon', () => {
    const projection = projectLineageForPhenomenon('missing', [base])
    expect(projection.manifestations).toHaveLength(0)
  })
})
