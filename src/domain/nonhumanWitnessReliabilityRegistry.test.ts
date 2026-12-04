import { describe, expect, it } from 'vitest'
import {
  createEmptyNonhumanWitnessReliabilityRegistry,
  evaluateNonhumanTestimonyUsability,
  lookupRecordsForWitnessKind,
  parseNonhumanWitnessReliabilityRegistry,
  type NonhumanWitnessReliabilityRecord,
} from './nonhumanWitnessReliabilityRegistry'

describe('SPE-1578 nonhuman witness reliability registry', () => {
  const animalRecord: NonhumanWitnessReliabilityRecord = {
    id: 'animal-gesture-01',
    witnessKind: 'animal',
    primaryChannel: 'gesture',
    reliabilityBound: 'constrained',
    interpretationCost: 20,
    usableForClue: true,
    usableForMapClaim: false,
  }

  const droneRecord: NonhumanWitnessReliabilityRecord = {
    id: 'drone-image-01',
    witnessKind: 'drone',
    primaryChannel: 'image_fragments',
    reliabilityBound: 'partial',
    interpretationCost: 10,
    usableForClue: true,
    usableForMapClaim: true,
  }

  it('parses a valid registry and rejects malformed inputs', () => {
    const raw = {
      schemaVersion: 'spe-1578.v1',
      records: {
        'animal-gesture-01': animalRecord,
        'drone-image-01': droneRecord,
      },
    }
    const parsed = parseNonhumanWitnessReliabilityRegistry(raw)
    expect(parsed).not.toBeNull()
    expect(parsed?.records['animal-gesture-01']?.witnessKind).toBe('animal')

    expect(parseNonhumanWitnessReliabilityRegistry(null)).toBeNull()
    expect(parseNonhumanWitnessReliabilityRegistry({ schemaVersion: 'wrong' })).toBeNull()
    expect(
      parseNonhumanWitnessReliabilityRegistry({
        schemaVersion: 'spe-1578.v1',
        records: { bad: { id: 'bad', witnessKind: 'unknown' } },
      })
    ).toBeNull()
  })

  it('creates empty registry and looks up by kind deterministically', () => {
    const empty = createEmptyNonhumanWitnessReliabilityRegistry()
    expect(Object.keys(empty.records)).toHaveLength(0)
    expect(lookupRecordsForWitnessKind(empty, 'animal')).toHaveLength(0)

    const registry = parseNonhumanWitnessReliabilityRegistry({
      schemaVersion: 'spe-1578.v1',
      records: {
        'animal-gesture-01': animalRecord,
        'drone-image-01': droneRecord,
      },
    })!
    const animals = lookupRecordsForWitnessKind(registry, 'animal')
    expect(animals).toHaveLength(1)
    expect(animals[0]?.primaryChannel).toBe('gesture')
    expect(lookupRecordsForWitnessKind(registry, 'plant')).toHaveLength(0)
  })

  it('evaluates usability under reliability bound and channel policy', () => {
    const usableClue = evaluateNonhumanTestimonyUsability({
      record: animalRecord,
      requestedUse: 'clue',
    })
    expect(usableClue.usable).toBe(true)
    expect(usableClue.reasonCodes).toContain('use:clue_permitted')

    const unusableMap = evaluateNonhumanTestimonyUsability({
      record: animalRecord,
      requestedUse: 'map_claim',
    })
    expect(unusableMap.usable).toBe(false)
    expect(unusableMap.reasonCodes).toContain('use:map_claim_disabled')

    const highCostLow = evaluateNonhumanTestimonyUsability({
      record: {
        ...animalRecord,
        id: 'high-cost',
        reliabilityBound: 'low',
        interpretationCost: 80,
      },
      requestedUse: 'clue',
    })
    expect(highCostLow.usable).toBe(false)
    expect(highCostLow.reasonCodes).toContain('bound:low_with_high_cost')
  })

  it('rejects duplicate or unsafe ids and exceeds max records', () => {
    const tooMany: Record<string, NonhumanWitnessReliabilityRecord> = {}
    for (let i = 0; i < 65; i++) {
      tooMany[`id-${i}`] = { ...animalRecord, id: `id-${i}` }
    }
    expect(
      parseNonhumanWitnessReliabilityRegistry({
        schemaVersion: 'spe-1578.v1',
        records: tooMany,
      })
    ).toBeNull()

    expect(
      parseNonhumanWitnessReliabilityRegistry({
        schemaVersion: 'spe-1578.v1',
        records: { constructor: animalRecord },
      })
    ).toBeNull()
  })
})
