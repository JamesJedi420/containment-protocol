/**
 * SPE-1578 — Nonhuman witness reliability model (slice 1, pure domain registry).
 *
 * Bounded testimony channels and reliability limits for nonhuman witnesses.
 * Deterministic lookup and validation only. No dialogue simulator, no GameState,
 * no hidden-truth leakage. Ordinary human testimony remains with existing owners.
 */

export const NONHUMAN_WITNESS_RELIABILITY_REGISTRY_OWNER = 'SPE-1578' as const
export const NONHUMAN_WITNESS_RELIABILITY_REGISTRY_SCHEMA_VERSION = 'spe-1578.v1' as const
export const NONHUMAN_WITNESS_RELIABILITY_REGISTRY_MAX_RECORDS = 64 as const

export const NONHUMAN_WITNESS_KINDS = [
  'animal',
  'drone',
  'ghost',
  'anomalous_object',
  'plant',
  'sensor_array',
] as const
export type NonhumanWitnessKind = (typeof NONHUMAN_WITNESS_KINDS)[number]

export const COMMUNICATION_CHANNELS = [
  'gesture',
  'repeated_route',
  'sounds',
  'patterns',
  'image_fragments',
  'anomalous_impressions',
] as const
export type CommunicationChannel = (typeof COMMUNICATION_CHANNELS)[number]

export const RELIABILITY_BOUNDS = ['low', 'constrained', 'partial', 'high_cost'] as const
export type ReliabilityBound = (typeof RELIABILITY_BOUNDS)[number]

export interface NonhumanWitnessReliabilityRecord {
  readonly id: string
  readonly witnessKind: NonhumanWitnessKind
  readonly primaryChannel: CommunicationChannel
  readonly reliabilityBound: ReliabilityBound
  readonly interpretationCost: number
  readonly usableForClue: boolean
  readonly usableForMapClaim: boolean
}

export interface NonhumanWitnessReliabilityRegistry {
  readonly schemaVersion: typeof NONHUMAN_WITNESS_RELIABILITY_REGISTRY_SCHEMA_VERSION
  readonly records: Readonly<Record<string, NonhumanWitnessReliabilityRecord>>
  readonly kindIndex: Readonly<Record<string, readonly string[]>>
}

const FORBIDDEN_IDS = new Set(['__proto__', 'constructor', 'prototype', 'toString', 'valueOf'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isSafeId(value: unknown): value is string {
  if (!isNonEmptyString(value)) return false
  const id = value.trim()
  if (FORBIDDEN_IDS.has(id)) return false
  if (id.includes('\0')) return false
  return true
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100
}

function isWitnessKind(value: unknown): value is NonhumanWitnessKind {
  return typeof value === 'string' && (NONHUMAN_WITNESS_KINDS as readonly string[]).includes(value)
}

function isChannel(value: unknown): value is CommunicationChannel {
  return typeof value === 'string' && (COMMUNICATION_CHANNELS as readonly string[]).includes(value)
}

function isReliabilityBound(value: unknown): value is ReliabilityBound {
  return typeof value === 'string' && (RELIABILITY_BOUNDS as readonly string[]).includes(value)
}

function createRecordsBag(): Record<string, NonhumanWitnessReliabilityRecord> {
  return Object.create(null) as Record<string, NonhumanWitnessReliabilityRecord>
}

function createKindIndexBag(): Record<string, readonly string[]> {
  return Object.create(null) as Record<string, readonly string[]>
}

function freezeRecord(record: NonhumanWitnessReliabilityRecord): NonhumanWitnessReliabilityRecord {
  return Object.freeze({ ...record })
}

export function parseNonhumanWitnessReliabilityRecord(
  raw: unknown
): NonhumanWitnessReliabilityRecord | undefined {
  if (!isRecord(raw)) return undefined
  if (!isSafeId(raw.id) || !isWitnessKind(raw.witnessKind)) return undefined
  if (!isChannel(raw.primaryChannel) || !isReliabilityBound(raw.reliabilityBound)) return undefined
  if (!isNonNegativeInt(raw.interpretationCost)) return undefined
  if (typeof raw.usableForClue !== 'boolean' || typeof raw.usableForMapClaim !== 'boolean') return undefined

  return freezeRecord({
    id: raw.id.trim(),
    witnessKind: raw.witnessKind,
    primaryChannel: raw.primaryChannel,
    reliabilityBound: raw.reliabilityBound,
    interpretationCost: raw.interpretationCost,
    usableForClue: raw.usableForClue,
    usableForMapClaim: raw.usableForMapClaim,
  })
}

function buildKindIndex(
  records: Readonly<Record<string, NonhumanWitnessReliabilityRecord>>
): Readonly<Record<string, readonly string[]>> {
  const bag = createKindIndexBag()
  for (const record of Object.values(records)) {
    const existing = bag[record.witnessKind]
    if (existing === undefined) {
      bag[record.witnessKind] = Object.freeze([record.id])
    } else if (!existing.includes(record.id)) {
      bag[record.witnessKind] = Object.freeze([...existing, record.id])
    }
  }
  for (const kind of Object.keys(bag)) {
    bag[kind] = Object.freeze([...bag[kind]].sort((a, b) => a.localeCompare(b)))
  }
  return Object.freeze(bag)
}

export function parseNonhumanWitnessReliabilityRegistry(
  raw: unknown
): NonhumanWitnessReliabilityRegistry | null {
  if (!isRecord(raw)) return null
  if (raw.schemaVersion !== NONHUMAN_WITNESS_RELIABILITY_REGISTRY_SCHEMA_VERSION) return null
  if (!isRecord(raw.records)) return null

  const records = createRecordsBag()
  const keys = Object.keys(raw.records)
  if (keys.length > NONHUMAN_WITNESS_RELIABILITY_REGISTRY_MAX_RECORDS) return null

  for (const key of keys) {
    if (!isSafeId(key)) return null
    const parsed = parseNonhumanWitnessReliabilityRecord(raw.records[key])
    if (parsed === undefined || parsed.id !== key) return null
    if (records[key] !== undefined) return null
    records[key] = parsed
  }

  const kindIndex = buildKindIndex(records)
  return Object.freeze({
    schemaVersion: NONHUMAN_WITNESS_RELIABILITY_REGISTRY_SCHEMA_VERSION,
    records: Object.freeze({ ...records }),
    kindIndex,
  })
}

export function createEmptyNonhumanWitnessReliabilityRegistry(): NonhumanWitnessReliabilityRegistry {
  return Object.freeze({
    schemaVersion: NONHUMAN_WITNESS_RELIABILITY_REGISTRY_SCHEMA_VERSION,
    records: Object.freeze(createRecordsBag()),
    kindIndex: Object.freeze(createKindIndexBag()),
  })
}

export function lookupRecordsForWitnessKind(
  registry: NonhumanWitnessReliabilityRegistry,
  witnessKind: unknown
): readonly NonhumanWitnessReliabilityRecord[] {
  if (!isWitnessKind(witnessKind)) return Object.freeze([])
  const ids = registry.kindIndex[witnessKind]
  if (ids === undefined) return Object.freeze([])
  return Object.freeze(
    ids
      .map((id) => registry.records[id])
      .filter((record): record is NonhumanWitnessReliabilityRecord => record !== undefined)
  )
}

/**
 * Deterministic evaluation of whether a nonhuman witness channel can contribute
 * to a clue or map claim under the reliability bound and interpretation cost.
 * Does not expose hidden truth; returns only channel usability under policy.
 */
export function evaluateNonhumanTestimonyUsability(input: {
  readonly record: NonhumanWitnessReliabilityRecord
  readonly requestedUse: 'clue' | 'map_claim'
}): { readonly usable: boolean; readonly reasonCodes: readonly string[] } {
  const { record, requestedUse } = input
  const reasons: string[] = [
    `witness:${record.witnessKind}`,
    `channel:${record.primaryChannel}`,
    `bound:${record.reliabilityBound}`,
    `cost:${record.interpretationCost}`,
  ]

  if (requestedUse === 'clue' && !record.usableForClue) {
    return Object.freeze({
      usable: false,
      reasonCodes: Object.freeze([...reasons, 'use:clue_disabled']),
    })
  }
  if (requestedUse === 'map_claim' && !record.usableForMapClaim) {
    return Object.freeze({
      usable: false,
      reasonCodes: Object.freeze([...reasons, 'use:map_claim_disabled']),
    })
  }
  if (record.reliabilityBound === 'low' && record.interpretationCost > 50) {
    return Object.freeze({
      usable: false,
      reasonCodes: Object.freeze([...reasons, 'bound:low_with_high_cost']),
    })
  }

  return Object.freeze({
    usable: true,
    reasonCodes: Object.freeze([...reasons, `use:${requestedUse}_permitted`]),
  })
}
