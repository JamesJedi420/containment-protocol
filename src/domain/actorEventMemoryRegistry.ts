/**
 * SPE-3038 — actor event memory and retrieval state (slice 1).
 *
 * Pure registry for actor-local episodic and working memories.
 * Accessibility, cue-based retrieval, and deterministic lifecycle.
 * Does not implement decision consumption (SPE-1100), knowledge system (SPE-58),
 * or provenance semantics (SPE-1910).
 */

export const ACTOR_EVENT_MEMORY_REGISTRY_SCHEMA_VERSION = 'spe-3038.v1' as const
export type ActorEventMemoryRegistrySchemaVersion =
  typeof ACTOR_EVENT_MEMORY_REGISTRY_SCHEMA_VERSION

export type ActorMemoryId = string
export type ActorId = string

export type MemoryAccessibility = 'active' | 'retrievable' | 'latent'
export type MemoryKind = 'episodic' | 'working'

export interface ActorMemoryRecord {
  readonly memoryId: ActorMemoryId
  readonly owningActorId: ActorId
  readonly kind: MemoryKind
  readonly sourceEventRef: string
  readonly interpretationRef?: string
  readonly acquisitionTick: number
  readonly accessibility: MemoryAccessibility
  readonly salience: number
  readonly retrievalCues: readonly string[]
  readonly provenanceRef?: string
  readonly uncertaintyNote?: string
  readonly expiresAtTick?: number
}

export interface ActorEventMemoryRegistry {
  readonly schemaVersion: ActorEventMemoryRegistrySchemaVersion
  readonly memories: Readonly<Record<string, ActorMemoryRecord>>
}

export type RetrievalKind =
  | 'retrieved'
  | 'no_match'
  | 'latent_blocked'
  | 'expired'
  | 'unknown_memory'

export interface RetrievalResult {
  readonly kind: RetrievalKind
  readonly memoryId: ActorMemoryId | null
  readonly explanation: string
}

function compareStrings(left: string, right: string): number {
  if (left < right) return -1
  if (left > right) return 1
  return 0
}

export function createEmptyActorEventMemoryRegistry(): ActorEventMemoryRegistry {
  return Object.freeze({
    schemaVersion: ACTOR_EVENT_MEMORY_REGISTRY_SCHEMA_VERSION,
    memories: Object.freeze(Object.create(null) as Record<string, ActorMemoryRecord>),
  })
}

export function upsertActorMemory(
  registry: ActorEventMemoryRegistry,
  memory: ActorMemoryRecord,
): ActorEventMemoryRegistry {
  const memoryId = memory.memoryId.trim()
  const next: Record<string, ActorMemoryRecord> = Object.create(null)
  for (const [id, entry] of Object.entries(registry.memories)) {
    next[id] = entry
  }
  next[memoryId] = Object.freeze({
    ...memory,
    memoryId,
    retrievalCues: Object.freeze([...memory.retrievalCues].sort(compareStrings)),
  })
  return Object.freeze({
    schemaVersion: ACTOR_EVENT_MEMORY_REGISTRY_SCHEMA_VERSION,
    memories: Object.freeze(next),
  })
}

/**
 * Attempt retrieval by cue for an actor. Latent memories are not returned
 * unless the cue is explicitly matching and accessibility allows.
 * Working memories may be expired by tick.
 */
export function retrieveActorMemory(input: {
  readonly registry: ActorEventMemoryRegistry
  readonly owningActorId: ActorId
  readonly cue: string
  readonly currentTick: number
}): RetrievalResult {
  const actorId = input.owningActorId.trim()
  const cue = input.cue.trim()
  const candidates = Object.values(input.registry.memories).filter(
    (m) => m.owningActorId.trim() === actorId && m.retrievalCues.includes(cue),
  )

  if (candidates.length === 0) {
    return Object.freeze({
      kind: 'no_match' as const,
      memoryId: null,
      explanation: `No memory for actor ${actorId} matching cue ${cue}`,
    })
  }

  // Prefer highest salience, then stable id.
  candidates.sort((a, b) => {
    if (b.salience !== a.salience) return b.salience - a.salience
    return compareStrings(a.memoryId, b.memoryId)
  })
  const best = candidates[0]

  if (best.expiresAtTick !== undefined && input.currentTick >= best.expiresAtTick) {
    return Object.freeze({
      kind: 'expired' as const,
      memoryId: best.memoryId,
      explanation: `Memory ${best.memoryId} expired at tick ${best.expiresAtTick}`,
    })
  }

  if (best.accessibility === 'latent') {
    return Object.freeze({
      kind: 'latent_blocked' as const,
      memoryId: best.memoryId,
      explanation: `Memory ${best.memoryId} is latent and not retrieved by cue ${cue}`,
    })
  }

  return Object.freeze({
    kind: 'retrieved' as const,
    memoryId: best.memoryId,
    explanation: `Retrieved ${best.memoryId} for actor ${actorId} via cue ${cue}`,
  })
}

export function sanitizeActorEventMemoryRegistry(input: unknown): ActorEventMemoryRegistry {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return createEmptyActorEventMemoryRegistry()
  }
  const record = input as Record<string, unknown>
  if (record.schemaVersion !== ACTOR_EVENT_MEMORY_REGISTRY_SCHEMA_VERSION) {
    return createEmptyActorEventMemoryRegistry()
  }
  if (
    typeof record.memories !== 'object' ||
    record.memories === null ||
    Array.isArray(record.memories)
  ) {
    return createEmptyActorEventMemoryRegistry()
  }
  let registry = createEmptyActorEventMemoryRegistry()
  for (const [id, value] of Object.entries(record.memories as Record<string, unknown>)) {
    if (typeof value !== 'object' || value === null) continue
    const entry = value as Record<string, unknown>
    if (typeof entry.memoryId !== 'string' || entry.memoryId.trim() !== id.trim()) continue
    if (typeof entry.owningActorId !== 'string') continue
    if (entry.kind !== 'episodic' && entry.kind !== 'working') continue
    if (typeof entry.sourceEventRef !== 'string') continue
    if (typeof entry.acquisitionTick !== 'number') continue
    if (
      entry.accessibility !== 'active' &&
      entry.accessibility !== 'retrievable' &&
      entry.accessibility !== 'latent'
    ) {
      continue
    }
    if (typeof entry.salience !== 'number') continue
    if (!Array.isArray(entry.retrievalCues)) continue
    registry = upsertActorMemory(registry, {
      memoryId: entry.memoryId,
      owningActorId: entry.owningActorId,
      kind: entry.kind,
      sourceEventRef: entry.sourceEventRef,
      interpretationRef:
        typeof entry.interpretationRef === 'string' ? entry.interpretationRef : undefined,
      acquisitionTick: entry.acquisitionTick,
      accessibility: entry.accessibility,
      salience: entry.salience,
      retrievalCues: entry.retrievalCues.filter((c): c is string => typeof c === 'string'),
      provenanceRef: typeof entry.provenanceRef === 'string' ? entry.provenanceRef : undefined,
      uncertaintyNote:
        typeof entry.uncertaintyNote === 'string' ? entry.uncertaintyNote : undefined,
      expiresAtTick: typeof entry.expiresAtTick === 'number' ? entry.expiresAtTick : undefined,
    })
  }
  return registry
}
