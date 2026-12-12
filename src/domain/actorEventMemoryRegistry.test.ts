import { describe, expect, it } from 'vitest'
import {
  createEmptyActorEventMemoryRegistry,
  upsertActorMemory,
  retrieveActorMemory,
  sanitizeActorEventMemoryRegistry,
  type ActorMemoryRecord,
} from './actorEventMemoryRegistry'

describe('actorEventMemoryRegistry (SPE-3038 slice 1)', () => {
  const baseMemory: ActorMemoryRecord = {
    memoryId: 'mem-1',
    owningActorId: 'actor-a',
    kind: 'episodic',
    sourceEventRef: 'event-42',
    acquisitionTick: 10,
    accessibility: 'retrievable',
    salience: 5,
    retrievalCues: ['location-lab', 'anomaly-sighting'],
  }

  it('creates empty and upserts deterministically', () => {
    const empty = createEmptyActorEventMemoryRegistry()
    expect(empty.schemaVersion).toBe('spe-3038.v1')
    expect(Object.keys(empty.memories)).toEqual([])

    const next = upsertActorMemory(empty, baseMemory)
    expect(next.memories['mem-1']?.memoryId).toBe('mem-1')
    expect(next.memories['mem-1']?.retrievalCues).toEqual([
      'anomaly-sighting',
      'location-lab',
    ])
  })

  it('retrieves by cue for matching actor', () => {
    const registry = upsertActorMemory(createEmptyActorEventMemoryRegistry(), baseMemory)
    const result = retrieveActorMemory({
      registry,
      owningActorId: 'actor-a',
      cue: 'location-lab',
      currentTick: 20,
    })
    expect(result.kind).toBe('retrieved')
    expect(result.memoryId).toBe('mem-1')
  })

  it('blocks latent memories', () => {
    const latent: ActorMemoryRecord = { ...baseMemory, accessibility: 'latent' }
    const registry = upsertActorMemory(createEmptyActorEventMemoryRegistry(), latent)
    const result = retrieveActorMemory({
      registry,
      owningActorId: 'actor-a',
      cue: 'location-lab',
      currentTick: 20,
    })
    expect(result.kind).toBe('latent_blocked')
  })

  it('reports expired working memory', () => {
    const working: ActorMemoryRecord = {
      ...baseMemory,
      kind: 'working',
      expiresAtTick: 15,
    }
    const registry = upsertActorMemory(createEmptyActorEventMemoryRegistry(), working)
    const result = retrieveActorMemory({
      registry,
      owningActorId: 'actor-a',
      cue: 'location-lab',
      currentTick: 16,
    })
    expect(result.kind).toBe('expired')
  })

  it('sanitizes malformed input to empty', () => {
    expect(sanitizeActorEventMemoryRegistry(null).memories).toEqual({})
    expect(sanitizeActorEventMemoryRegistry({ schemaVersion: 'bad' }).memories).toEqual({})
  })

  it('sanitizes valid partial and rejects invalid entries', () => {
    const raw = {
      schemaVersion: 'spe-3038.v1',
      memories: {
        'mem-1': baseMemory,
        'bad': { memoryId: 'bad', owningActorId: 123 },
      },
    }
    const sanitized = sanitizeActorEventMemoryRegistry(raw)
    expect(sanitized.memories['mem-1']?.owningActorId).toBe('actor-a')
    expect(sanitized.memories['bad']).toBeUndefined()
  })
})
