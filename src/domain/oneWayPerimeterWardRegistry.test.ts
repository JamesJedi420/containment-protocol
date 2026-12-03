import { describe, expect, it } from 'vitest'
import {
  createOneWayPerimeterWard,
  resolveWardFacts,
  validateOneWayPerimeterWardRegistry,
} from './oneWayPerimeterWardRegistry'

describe('oneWayPerimeterWardRegistry', () => {
  it('creates a valid one-way inbound ward on room perimeter', () => {
    const ward = createOneWayPerimeterWard({
      wardId: 'ward-sanctum-1',
      label: 'Sanctum entry ward',
      geometry: 'room-perimeter',
      blockedDirection: 'inbound',
      allowsInteriorOperation: true,
    })
    expect(ward.wardId).toBe('ward-sanctum-1')
    expect(ward.geometry).toBe('room-perimeter')
  })

  it('blocks inbound approach but allows outbound', () => {
    const ward = createOneWayPerimeterWard({
      wardId: 'ward-1',
      label: 'One-way',
      geometry: 'circle',
      blockedDirection: 'inbound',
      allowsInteriorOperation: true,
    })
    const inbound = resolveWardFacts({
      ward,
      approachDirection: 'inbound',
    })
    const outbound = resolveWardFacts({
      ward,
      approachDirection: 'outbound',
    })
    expect(inbound.blocksApproach).toBe(true)
    expect(outbound.blocksApproach).toBe(false)
    expect(inbound.allowsInterior).toBe(true)
  })

  it('respects bypass condition', () => {
    const ward = createOneWayPerimeterWard({
      wardId: 'ward-bypass',
      label: 'Bypassable',
      geometry: 'traced-line',
      blockedDirection: 'inbound',
      allowsInteriorOperation: false,
      bypassCondition: 'key-phrase',
    })
    const blocked = resolveWardFacts({
      ward,
      approachDirection: 'inbound',
      hasBypass: false,
    })
    const allowed = resolveWardFacts({
      ward,
      approachDirection: 'inbound',
      hasBypass: true,
    })
    expect(blocked.blocksApproach).toBe(true)
    expect(allowed.blocksApproach).toBe(false)
  })

  it('rejects invalid geometry and detects duplicates', () => {
    expect(() =>
      createOneWayPerimeterWard({
        wardId: 'bad',
        label: 'Bad',
        geometry: 'freeform' as never,
        blockedDirection: 'inbound',
        allowsInteriorOperation: false,
      }),
    ).toThrow()

    const wards = [
      createOneWayPerimeterWard({
        wardId: 'dup',
        label: 'A',
        geometry: 'circle',
        blockedDirection: 'none',
        allowsInteriorOperation: false,
      }),
      createOneWayPerimeterWard({
        wardId: 'dup',
        label: 'B',
        geometry: 'circle',
        blockedDirection: 'none',
        allowsInteriorOperation: false,
      }),
    ]
    const errors = validateOneWayPerimeterWardRegistry(wards)
    expect(errors).toContain('duplicate wardId: dup')
  })
})
