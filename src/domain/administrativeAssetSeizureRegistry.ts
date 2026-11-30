/**
 * SPE-1525 — Administrative asset seizure state (slice 1, pure domain).
 *
 * Bounded registry for administrative obligations (taxes, permits, upkeep)
 * that accumulate pressure and may trigger seizure, freeze, or transfer of
 * assets/access without physical destruction. Downstream morale/staffing/
 * authority consequences are projected only.
 *
 * No GameState persistence, no full legal simulator, no military/anomaly attack path.
 */

export const ADMINISTRATIVE_ASSET_SEIZURE_OWNER = 'SPE-1525' as const
export const ADMINISTRATIVE_ASSET_SEIZURE_SCHEMA_VERSION = 'spe-1525.v1' as const
export const ADMINISTRATIVE_ASSET_SEIZURE_MAX_RECORDS = 128 as const

export const OBLIGATION_KINDS = [
  'tax',
  'permit',
  'upkeep_approval',
  'legal_default',
  'authority_transfer',
] as const
export type ObligationKind = (typeof OBLIGATION_KINDS)[number]

export const SEIZURE_STATES = [
  'compliant',
  'pressured',
  'seized',
  'frozen',
  'transferred',
] as const
export type SeizureState = (typeof SEIZURE_STATES)[number]

export const FALLOUT_CHANNELS = [
  'morale',
  'staffing',
  'access',
  'authority_leverage',
] as const
export type FalloutChannel = (typeof FALLOUT_CHANNELS)[number]

export interface AdministrativeObligationRecord {
  readonly id: string
  readonly assetRef: string
  readonly obligationKind: ObligationKind
  readonly pressureThreshold: number
  readonly currentPressure: number
  readonly seizureState: SeizureState
  readonly falloutChannels: readonly FalloutChannel[]
}

export interface AdministrativeAssetSeizureRegistry {
  readonly schemaVersion: typeof ADMINISTRATIVE_ASSET_SEIZURE_SCHEMA_VERSION
  readonly obligations: Readonly<Record<string, AdministrativeObligationRecord>>
}

export interface SeizureEvaluation {
  readonly obligationId: string
  readonly previousState: SeizureState
  readonly nextState: SeizureState
  readonly pressureDelta: number
  readonly fallout: readonly { channel: FalloutChannel; severity: 'low' | 'medium' | 'high' }[]
  readonly reasonCodes: readonly string[]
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
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function isObligationKind(value: unknown): value is ObligationKind {
  return typeof value === 'string' && (OBLIGATION_KINDS as readonly string[]).includes(value)
}

function isSeizureState(value: unknown): value is SeizureState {
  return typeof value === 'string' && (SEIZURE_STATES as readonly string[]).includes(value)
}

function isFalloutChannel(value: unknown): value is FalloutChannel {
  return typeof value === 'string' && (FALLOUT_CHANNELS as readonly string[]).includes(value)
}

function createObligationsBag(): Record<string, AdministrativeObligationRecord> {
  return Object.create(null) as Record<string, AdministrativeObligationRecord>
}

function freezeRecord(record: AdministrativeObligationRecord): AdministrativeObligationRecord {
  return Object.freeze({
    id: record.id,
    assetRef: record.assetRef,
    obligationKind: record.obligationKind,
    pressureThreshold: record.pressureThreshold,
    currentPressure: record.currentPressure,
    seizureState: record.seizureState,
    falloutChannels: Object.freeze([...record.falloutChannels]),
  })
}

export function parseAdministrativeObligationRecord(
  raw: unknown
): AdministrativeObligationRecord | undefined {
  if (!isRecord(raw)) return undefined
  if (!isSafeId(raw.id) || !isNonEmptyString(raw.assetRef)) return undefined
  if (!isObligationKind(raw.obligationKind) || !isSeizureState(raw.seizureState)) return undefined
  if (!isNonNegativeInt(raw.pressureThreshold) || !isNonNegativeInt(raw.currentPressure)) return undefined
  if (raw.pressureThreshold < 1) return undefined
  if (!Array.isArray(raw.falloutChannels)) return undefined
  const channels: FalloutChannel[] = []
  for (const ch of raw.falloutChannels) {
    if (!isFalloutChannel(ch)) return undefined
    if (!channels.includes(ch)) channels.push(ch)
  }
  if (channels.length === 0) return undefined
  const id = raw.id.trim()
  const assetRef = raw.assetRef.trim()
  return freezeRecord({
    id,
    assetRef,
    obligationKind: raw.obligationKind,
    pressureThreshold: raw.pressureThreshold,
    currentPressure: raw.currentPressure,
    seizureState: raw.seizureState,
    falloutChannels: channels,
  })
}

export function parseAdministrativeAssetSeizureRegistry(
  raw: unknown
): AdministrativeAssetSeizureRegistry | null {
  if (!isRecord(raw)) return null
  if (raw.schemaVersion !== ADMINISTRATIVE_ASSET_SEIZURE_SCHEMA_VERSION) return null
  if (!isRecord(raw.obligations)) return null
  const obligations = createObligationsBag()
  const keys = Object.keys(raw.obligations)
  if (keys.length > ADMINISTRATIVE_ASSET_SEIZURE_MAX_RECORDS) return null
  for (const key of keys) {
    if (!isSafeId(key)) return null
    const parsed = parseAdministrativeObligationRecord(raw.obligations[key])
    if (parsed === undefined || parsed.id !== key) return null
    if (obligations[key] !== undefined) return null
    obligations[key] = parsed
  }
  return Object.freeze({
    schemaVersion: ADMINISTRATIVE_ASSET_SEIZURE_SCHEMA_VERSION,
    obligations: Object.freeze({ ...obligations }),
  })
}

export function createEmptyAdministrativeAssetSeizureRegistry(): AdministrativeAssetSeizureRegistry {
  return Object.freeze({
    schemaVersion: ADMINISTRATIVE_ASSET_SEIZURE_SCHEMA_VERSION,
    obligations: Object.freeze(createObligationsBag()),
  })
}

export function lookupObligation(
  registry: AdministrativeAssetSeizureRegistry,
  id: unknown
): AdministrativeObligationRecord | undefined {
  if (!isSafeId(id)) return undefined
  return registry.obligations[id.trim()]
}

function severityForPressure(pressure: number, threshold: number): 'low' | 'medium' | 'high' {
  if (pressure >= threshold) return 'high'
  if (pressure >= Math.ceil(threshold / 2)) return 'medium'
  return 'low'
}

/**
 * Accumulate pressure from a missed obligation and evaluate seizure transition.
 * Deterministic: same inputs always produce the same evaluation.
 */
export function evaluateMissedObligation(input: {
  readonly record: AdministrativeObligationRecord
  readonly pressureDelta: number
}): SeizureEvaluation | undefined {
  const { record, pressureDelta } = input
  if (!isNonNegativeInt(pressureDelta) || pressureDelta === 0) return undefined
  const nextPressure = record.currentPressure + pressureDelta
  let nextState = record.seizureState
  const reasons: string[] = [`pressure:delta_${pressureDelta}`, `pressure:now_${nextPressure}`]

  if (nextPressure >= record.pressureThreshold && record.seizureState === 'pressured') {
    nextState = 'seized'
    reasons.push('seizure:threshold_crossed')
  } else if (nextPressure > 0 && record.seizureState === 'compliant') {
    nextState = 'pressured'
    reasons.push('pressure:accumulation_started')
  }

  const fallout = record.falloutChannels.map((channel) =>
    Object.freeze({
      channel,
      severity: severityForPressure(nextPressure, record.pressureThreshold),
    })
  )

  return Object.freeze({
    obligationId: record.id,
    previousState: record.seizureState,
    nextState,
    pressureDelta,
    fallout: Object.freeze(fallout),
    reasonCodes: Object.freeze(reasons),
  })
}

export function applySeizureEvaluation(
  record: AdministrativeObligationRecord,
  evaluation: SeizureEvaluation
): AdministrativeObligationRecord {
  if (evaluation.obligationId !== record.id) return record
  return freezeRecord({
    ...record,
    currentPressure: record.currentPressure + evaluation.pressureDelta,
    seizureState: evaluation.nextState,
  })
}
