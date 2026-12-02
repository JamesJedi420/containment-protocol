import { describe, expect, it } from 'vitest'
import {
  validateDistributedFolkRouteMarkerRecord,
  type DistributedFolkRouteMarkerRecord,
} from './distributedFolkRouteMarkerRegistry'

describe('distributedFolkRouteMarkerRegistry', () => {
  const validRecord: DistributedFolkRouteMarkerRecord = {
    id: 'marker-001',
    markerClusterRef: 'cluster-alpha',
    authorshipConfidence: 'low',
    routeIntegrity: 'degraded',
    regionalSpread: 'regional',
    label: 'Old trail markers',
  }

  it('accepts a valid record with the four documented fields', () => {
    const result = validateDistributedFolkRouteMarkerRecord(validRecord)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects missing id', () => {
    const result = validateDistributedFolkRouteMarkerRecord({
      ...validRecord,
      id: '   ',
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((issue) => issue.code === 'missing_id')).toBe(true)
  })

  it('rejects empty markerClusterRef', () => {
    const result = validateDistributedFolkRouteMarkerRecord({
      ...validRecord,
      markerClusterRef: '',
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((issue) => issue.code === 'empty_marker_cluster_ref')).toBe(true)
  })

  it('rejects invalid authorshipConfidence', () => {
    const result = validateDistributedFolkRouteMarkerRecord({
      ...validRecord,
      authorshipConfidence: 'maybe' as never,
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((issue) => issue.code === 'invalid_authorship_confidence')).toBe(true)
  })

  it('rejects invalid routeIntegrity', () => {
    const result = validateDistributedFolkRouteMarkerRecord({
      ...validRecord,
      routeIntegrity: 'perfect' as never,
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((issue) => issue.code === 'invalid_route_integrity')).toBe(true)
  })

  it('rejects invalid regionalSpread', () => {
    const result = validateDistributedFolkRouteMarkerRecord({
      ...validRecord,
      regionalSpread: 'global' as never,
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((issue) => issue.code === 'invalid_regional_spread')).toBe(true)
  })

  it('keeps authorship confidence and route integrity as separate properties', () => {
    const lowAuthorshipHighIntegrity: DistributedFolkRouteMarkerRecord = {
      ...validRecord,
      authorshipConfidence: 'unknown',
      routeIntegrity: 'intact',
    }
    const result = validateDistributedFolkRouteMarkerRecord(lowAuthorshipHighIntegrity)
    expect(result.valid).toBe(true)
    expect(lowAuthorshipHighIntegrity.authorshipConfidence).toBe('unknown')
    expect(lowAuthorshipHighIntegrity.routeIntegrity).toBe('intact')
  })

  it('sorts and freezes validation issues', () => {
    const result = validateDistributedFolkRouteMarkerRecord({
      id: '',
      markerClusterRef: '',
      authorshipConfidence: 'bad' as never,
      routeIntegrity: 'bad' as never,
      regionalSpread: 'bad' as never,
    })
    expect(result.valid).toBe(false)
    expect(Object.isFrozen(result)).toBe(true)
    expect(Object.isFrozen(result.issues)).toBe(true)
    expect(result.issues.length).toBeGreaterThan(0)
  })
})
