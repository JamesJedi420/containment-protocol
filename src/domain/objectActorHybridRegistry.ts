/**
 * SPE-1328 — Object-actor hybrid schema (slice 1).
 *
 * Pure deterministic registry for artifacts that are simultaneously objects
 * and actors. Supports custody, activation, routines, and behavior coexistence
 * without GameState persistence or full simulation.
 */

export const OBJECT_ACTOR_HYBRID_SCHEMA_VERSION = 'spe-1328.v1' as const
export type ObjectActorHybridSchemaVersion = typeof OBJECT_ACTOR_HYBRID_SCHEMA_VERSION

export type ObjectActorHybridId = string

export type ObjectActorKind =
  | 'service_automaton'
  | 'self_routing_furniture'
  | 'autonomous_container'
  | 'punitive_scheduled'
  | 'transport_active_relic'
  | 'generic_hybrid'

export type ObjectActorBehavior =
  | 'move'
  | 'serve'
  | 'attack'
  | 'transport'
  | 'return_to_custody'
  | 'idle'

export type CustodyState = 'held' | 'released' | 'lost' | 'returned'

export type ActivationState = 'inactive' | 'active' | 'cooldown' | 'disabled'

export interface ObjectActorRoutineRef {
  readonly routineId: string
  readonly scheduleToken: string
  readonly note?: string
}

export interface ObjectActorHybridRecord {
  readonly hybridId: ObjectActorHybridId
  readonly label: string
  readonly kind: ObjectActorKind
  readonly artifactRef: string
  readonly actorRef: string
  readonly custodyState: CustodyState
  readonly activationState: ActivationState
  readonly behaviors: readonly ObjectActorBehavior[]
  readonly routineRefs: readonly ObjectActorRoutineRef[]
  readonly returnBehaviorToken: string
  readonly interactionRuleToken: string
}

export interface ObjectActorHybridRegistry {
  readonly schemaVersion: ObjectActorHybridSchemaVersion
  readonly records: Readonly<Record<string, ObjectActorHybridRecord>>
}

export type ObjectActorLookupKind =
  | 'found'
  | 'unknown_id'
  | 'custody_blocked'
  | 'activation_blocked'

export interface ObjectActorLookup {
  readonly kind: ObjectActorLookupKind
  readonly hybridId: ObjectActorHybridId
  readonly record: ObjectActorHybridRecord | null
  readonly explanation: string
}

function compareStrings(left: string, right: string): number {
  if (left < right) return -1
  if (left > right) return 1
  return 0
}

export function createEmptyObjectActorHybridRegistry(): ObjectActorHybridRegistry {
  return Object.freeze({
    schemaVersion: OBJECT_ACTOR_HYBRID_SCHEMA_VERSION,
    records: Object.freeze(Object.create(null) as Record<string, ObjectActorHybridRecord>),
  })
}

export function upsertObjectActorHybrid(
  registry: ObjectActorHybridRegistry,
  record: ObjectActorHybridRecord,
): ObjectActorHybridRegistry {
  const hybridId = record.hybridId.trim()
  if (!hybridId) {
    throw new Error('hybridId is required')
  }
  const next: Record<string, ObjectActorHybridRecord> = Object.create(null)
  for (const [id, entry] of Object.entries(registry.records)) {
    next[id] = entry
  }
  next[hybridId] = Object.freeze({
    ...record,
    hybridId,
    behaviors: Object.freeze([...record.behaviors].sort(compareStrings)),
    routineRefs: Object.freeze(
      [...record.routineRefs].sort((a, b) => compareStrings(a.routineId, b.routineId)),
    ),
  })
  return Object.freeze({
    schemaVersion: OBJECT_ACTOR_HYBRID_SCHEMA_VERSION,
    records: Object.freeze(next),
  })
}

/**
 * Lookup an object-actor hybrid. Custody and activation gates are pure
 * and deterministic. Same inputs always produce the same result.
 */
export function lookupObjectActorHybrid(input: {
  readonly registry: ObjectActorHybridRegistry
  readonly hybridId: ObjectActorHybridId
  readonly requireHeld?: boolean
  readonly requireActive?: boolean
}): ObjectActorLookup {
  const hybridId = input.hybridId.trim()
  const record = input.registry.records[hybridId]
  if (!record) {
    return Object.freeze({
      kind: 'unknown_id' as const,
      hybridId,
      record: null,
      explanation: `Unknown object-actor hybrid ${hybridId}`,
    })
  }
  if (input.requireHeld && record.custodyState !== 'held') {
    return Object.freeze({
      kind: 'custody_blocked' as const,
      hybridId,
      record,
      explanation: `Hybrid ${hybridId} is not in held custody (current: ${record.custodyState})`,
    })
  }
  if (input.requireActive && record.activationState !== 'active') {
    return Object.freeze({
      kind: 'activation_blocked' as const,
      hybridId,
      record,
      explanation: `Hybrid ${hybridId} is not active (current: ${record.activationState})`,
    })
  }
  return Object.freeze({
    kind: 'found' as const,
    hybridId,
    record,
    explanation: `Object-actor hybrid ${hybridId} available`,
  })
}

export function listObjectActorHybridsByKind(
  registry: ObjectActorHybridRegistry,
  kind: ObjectActorKind,
): readonly ObjectActorHybridRecord[] {
  return Object.freeze(
    Object.values(registry.records)
      .filter((r) => r.kind === kind)
      .sort((a, b) => compareStrings(a.hybridId, b.hybridId)),
  )
}
