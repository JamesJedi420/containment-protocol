import { describe, expect, it } from 'vitest'
import {
  CLEARANCE_GATED_PROJECTION_OWNER,
  CLEARANCE_GATED_PROJECTION_SCHEMA_VERSION,
  DEMO_SOURCE_DOCUMENT,
  HIGH_CLEARANCE_VIEWER,
  LOW_CLEARANCE_VIEWER,
  projectDocument,
} from './clearanceGatedDocumentProjection'

describe('SPE-2082 clearance-gated document projection', () => {
  it('exports owner and schema version', () => {
    expect(CLEARANCE_GATED_PROJECTION_OWNER).toBe('SPE-2082')
    expect(CLEARANCE_GATED_PROJECTION_SCHEMA_VERSION).toBe('spe-2082.v1')
  })

  it('projects different field sets for two viewers of the same document', () => {
    const high = projectDocument(DEMO_SOURCE_DOCUMENT, HIGH_CLEARANCE_VIEWER)
    const low = projectDocument(DEMO_SOURCE_DOCUMENT, LOW_CLEARANCE_VIEWER)

    expect(high.sourceDocumentId).toBe(low.sourceDocumentId)
    expect(high.fields.length).toBe(low.fields.length)

    const highSummary = high.fields.find((f) => f.id === 'field:summary')
    const lowSummary = low.fields.find((f) => f.id === 'field:summary')
    expect(highSummary?.variant).toBe('full')
    expect(lowSummary?.variant).toBe('full')
    expect(highSummary?.value).toBeDefined()
    expect(lowSummary?.value).toBeDefined()

    const highDetail = high.fields.find((f) => f.id === 'field:classified-detail')
    const lowDetail = low.fields.find((f) => f.id === 'field:classified-detail')
    expect(highDetail?.variant).toBe('full')
    expect(lowDetail?.variant).toBe('redacted')
    expect(lowDetail?.reasonCode).toBe('not_cleared')
    expect(lowDetail?.value).toBeUndefined()
  })

  it('records deliberate absence with named reason code', () => {
    const low = projectDocument(DEMO_SOURCE_DOCUMENT, LOW_CLEARANCE_VIEWER)
    const readIn = low.fields.find((f) => f.id === 'field:read-in-only')
    expect(readIn?.variant).toBe('absent')
    expect(readIn?.reasonCode).toBe('not_read_in')
    expect(readIn?.value).toBeUndefined()
  })

  it('uses per-field redaction with explicit reason', () => {
    const low = projectDocument(DEMO_SOURCE_DOCUMENT, LOW_CLEARANCE_VIEWER)
    const compartment = low.fields.find((f) => f.id === 'field:compartment')
    expect(compartment?.variant).toBe('partial')
    expect(compartment?.reasonCode).toBe('compartment_excluded')
  })

  it('preserves stable source lineage across re-projection', () => {
    const a = projectDocument(DEMO_SOURCE_DOCUMENT, HIGH_CLEARANCE_VIEWER)
    const b = projectDocument(DEMO_SOURCE_DOCUMENT, HIGH_CLEARANCE_VIEWER)
    expect(a.sourceDocumentId).toBe(b.sourceDocumentId)
    expect(a.fields.map((f) => f.sourceFieldId)).toEqual(b.fields.map((f) => f.sourceFieldId))
    expect(a.overallVariant).toBe(b.overallVariant)
  })

  it('is deterministic for identical inputs', () => {
    const first = projectDocument(DEMO_SOURCE_DOCUMENT, LOW_CLEARANCE_VIEWER)
    const second = projectDocument(DEMO_SOURCE_DOCUMENT, LOW_CLEARANCE_VIEWER)
    expect(JSON.stringify(first)).toBe(JSON.stringify(second))
  })
})
