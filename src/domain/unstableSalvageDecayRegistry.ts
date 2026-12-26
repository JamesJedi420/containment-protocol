/**
 * SPE-299 slice 1: unstable salvage decay and stabilization registry.
 *
 * Pure deterministic registry for post-recovery unstable salvage state.
 * Defines decay clocks, stabilization paths, integrity-versus-value separation,
 * petrification/drift hazards, and short-lived improvised outputs distinct from ordinary treasure.
 * No GameState persistence, no mutation of other systems.
 */

export type UnstableSalvageId = string

export type DecayClockState = 'stable' | 'ticking' | 'accelerated' | 'critical' | 'expired'

export const DECAY_CLOCK_STATES: readonly DecayClockState[] = [
  'stable',
  'ticking',
  'accelerated',
  'critical',
  'expired',
] as const

export type StabilizationPath = 'none' | 'containment' | 'neutralization' | 'conversion' | 'disposal'

export const STABILIZATION_PATHS: readonly StabilizationPath[] = [
  'none',
  'containment',
  'neutralization',
  'conversion',
  'disposal',
] as const

export type IntegrityBand = 'intact' | 'degraded' | 'compromised' | 'failed'

export const INTEGRITY_BANDS: readonly IntegrityBand[] = [
  'intact',
  'degraded',
  'compromised',
  'failed',
] as const

export type ValueSeparation = 'preserved' | 'partial' | 'lost' | 'inverted'

export const VALUE_SEPARATIONS: readonly ValueSeparation[] = [
  'preserved',
  'partial',
  'lost',
  'inverted',
] as const

export type HazardKind = 'none' | 'petrification' | 'drift' | 'contamination' | 'collapse'

export const HAZARD_KINDS: readonly HazardKind[] = [
  'none',
  'petrification',
  'drift',
  'contamination',
  'collapse',
] as const

export const MAX_DECAY_TICKS = 10_000 as const
export const MAX_INTEGRITY_UNITS = 100 as const

export interface UnstableSalvageRecord {
  readonly id: UnstableSalvageId
  readonly decayClock: DecayClockState
  readonly ticksRemaining: number
  readonly stabilizationPath: StabilizationPath
  readonly integrityBand: IntegrityBand
  readonly integrityUnits: number
  readonly valueSeparation: ValueSeparation
  readonly hazard: HazardKind
  readonly isImprovisedOutput: boolean
}

export type ValidationError =
  | 'malformed'
  | 'unknown_decay_clock'
  | 'unknown_stabilization'
  | 'unknown_integrity'
  | 'unknown_value'
  | 'unknown_hazard'
  | 'invalid_ticks'
  | 'invalid_integrity_units'
  | 'duplicate_id'

export interface ValidationResult {
  readonly ok: true
  readonly record: UnstableSalvageRecord
}

export interface ValidationFailure {
  readonly ok: false
  readonly error: ValidationError
}

export type ValidateResult = ValidationResult | ValidationFailure

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function validateUnstableSalvage(value: unknown): ValidateResult {
  if (!isRecord(value)) return { ok: false, error: 'malformed' }
  if (!isString(value.id)) return { ok: false, error: 'malformed' }
  if (!DECAY_CLOCK_STATES.includes(value.decayClock as DecayClockState)) {
    return { ok: false, error: 'unknown_decay_clock' }
  }
  if (!isFiniteNumber(value.ticksRemaining) || value.ticksRemaining < 0 || value.ticksRemaining > MAX_DECAY_TICKS) {
    return { ok: false, error: 'invalid_ticks' }
  }
  if (!STABILIZATION_PATHS.includes(value.stabilizationPath as StabilizationPath)) {
    return { ok: false, error: 'unknown_stabilization' }
  }
  if (!INTEGRITY_BANDS.includes(value.integrityBand as IntegrityBand)) {
    return { ok: false, error: 'unknown_integrity' }
  }
  if (!isFiniteNumber(value.integrityUnits) || value.integrityUnits < 0 || value.integrityUnits > MAX_INTEGRITY_UNITS) {
    return { ok: false, error: 'invalid_integrity_units' }
  }
  if (!VALUE_SEPARATIONS.includes(value.valueSeparation as ValueSeparation)) {
    return { ok: false, error: 'unknown_value' }
  }
  if (!HAZARD_KINDS.includes(value.hazard as HazardKind)) {
    return { ok: false, error: 'unknown_hazard' }
  }
  if (typeof value.isImprovisedOutput !== 'boolean') return { ok: false, error: 'malformed' }

  return {
    ok: true,
    record: {
      id: value.id,
      decayClock: value.decayClock as DecayClockState,
      ticksRemaining: value.ticksRemaining,
      stabilizationPath: value.stabilizationPath as StabilizationPath,
      integrityBand: value.integrityBand as IntegrityBand,
      integrityUnits: value.integrityUnits,
      valueSeparation: value.valueSeparation as ValueSeparation,
      hazard: value.hazard as HazardKind,
      isImprovisedOutput: value.isImprovisedOutput,
    },
  }
}

export function normalizeUnstableSalvage(record: UnstableSalvageRecord): UnstableSalvageRecord {
  return { ...record }
}

const registry = new Map<UnstableSalvageId, UnstableSalvageRecord>()

export function registerUnstableSalvage(record: UnstableSalvageRecord): ValidateResult {
  const validation = validateUnstableSalvage(record)
  if (!validation.ok) return validation
  if (registry.has(record.id)) return { ok: false, error: 'duplicate_id' }
  const normalized = normalizeUnstableSalvage(validation.record)
  registry.set(normalized.id, normalized)
  return { ok: true, record: normalized }
}

export function lookupUnstableSalvage(id: UnstableSalvageId): UnstableSalvageRecord | undefined {
  return registry.get(id)
}

export function clearUnstableSalvageRegistry(): void {
  registry.clear()
}

export function listUnstableSalvage(): readonly UnstableSalvageRecord[] {
  return Array.from(registry.values())
}
