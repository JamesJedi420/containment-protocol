/**
 * SPE-299 — unstable salvage decay and stabilization registry (slice 1).
 *
 * Pure caller-owned records for post-recovery decay clocks on unstable salvage.
 * Distinguishes unstable from stable recovered material. No persistence, weekly
 * orchestration, market, chemistry, or UI. Reuses existing extraction/processing
 * owners only via identity references.
 */

export const UNSTABLE_SALVAGE_DECAY_REGISTRY_OWNER = 'SPE-299' as const

export type SalvageStabilityKind = 'stable' | 'unstable'

export type DecayOutcome = 'preserved' | 'stabilized' | 'collapsed'

export interface UnstableSalvageDecayRecord {
  readonly salvageId: string
  readonly stabilityKind: SalvageStabilityKind
  readonly recoveryWeek: number
  readonly decayClockWeeks: number
  readonly apparentValue: number
  readonly handlingPath?: string
  readonly outcome?: DecayOutcome
}

const STABILITY_KINDS: readonly SalvageStabilityKind[] = ['stable', 'unstable']
const OUTCOMES: readonly DecayOutcome[] = ['preserved', 'stabilized', 'collapsed']

function isStabilityKind(value: unknown): value is SalvageStabilityKind {
  return typeof value === 'string' && (STABILITY_KINDS as readonly string[]).includes(value)
}

function isOutcome(value: unknown): value is DecayOutcome {
  return typeof value === 'string' && (OUTCOMES as readonly string[]).includes(value)
}

function trimIdentity(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function requireNonEmpty(value: string, label: string): string {
  const trimmed = trimIdentity(value)
  if (!trimmed) throw new Error(`unstable salvage ${label} is required`)
  return trimmed
}

function requireNonNegativeNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(`unstable salvage ${label} must be a non-negative finite number`)
  }
  return value
}

/**
 * Fail-closed create for one salvage decay record.
 */
export function createUnstableSalvageDecayRecord(
  input: UnstableSalvageDecayRecord
): UnstableSalvageDecayRecord {
  const salvageId = requireNonEmpty(input.salvageId, 'salvageId')
  if (!isStabilityKind(input.stabilityKind)) {
    throw new Error('unstable salvage stabilityKind is invalid')
  }

  const recoveryWeek = requireNonNegativeNumber(input.recoveryWeek, 'recoveryWeek')
  const decayClockWeeks = requireNonNegativeNumber(input.decayClockWeeks, 'decayClockWeeks')
  const apparentValue = requireNonNegativeNumber(input.apparentValue, 'apparentValue')

  if (input.stabilityKind === 'unstable' && decayClockWeeks <= 0) {
    throw new Error('unstable salvage requires positive decayClockWeeks')
  }
  if (input.stabilityKind === 'stable' && decayClockWeeks !== 0) {
    throw new Error('stable salvage must have zero decayClockWeeks')
  }

  const handlingPath = input.handlingPath?.trim() || undefined
  const outcome = input.outcome && isOutcome(input.outcome) ? input.outcome : undefined
  if (input.outcome !== undefined && !isOutcome(input.outcome)) {
    throw new Error('unstable salvage outcome is invalid')
  }

  return Object.freeze({
    salvageId,
    stabilityKind: input.stabilityKind,
    recoveryWeek,
    decayClockWeeks,
    apparentValue,
    ...(handlingPath ? { handlingPath } : {}),
    ...(outcome ? { outcome } : {}),
  })
}

export interface UnstableSalvageDecayValidationResult {
  readonly valid: boolean
  readonly issues: readonly string[]
}

/**
 * Validate uniqueness and field integrity across a registry set.
 */
export function validateUnstableSalvageDecayRegistry(
  records: readonly UnstableSalvageDecayRecord[]
): UnstableSalvageDecayValidationResult {
  const issues: string[] = []
  const seen = new Set<string>()

  for (const record of records) {
    const salvageId = trimIdentity(record.salvageId)
    if (!salvageId) {
      issues.push('missing salvageId')
    } else if (seen.has(salvageId)) {
      issues.push(`duplicate salvageId: ${salvageId}`)
    } else {
      seen.add(salvageId)
    }

    const entryLabel = salvageId || 'record without salvageId'
    if (!isStabilityKind(record.stabilityKind)) {
      issues.push(`${entryLabel}: invalid stabilityKind`)
    }

    if (typeof record.recoveryWeek !== 'number' || !Number.isFinite(record.recoveryWeek) || record.recoveryWeek < 0) {
      issues.push(`${entryLabel}: recoveryWeek must be non-negative finite number`)
    }
    if (typeof record.decayClockWeeks !== 'number' || !Number.isFinite(record.decayClockWeeks) || record.decayClockWeeks < 0) {
      issues.push(`${entryLabel}: decayClockWeeks must be non-negative finite number`)
    }
    if (typeof record.apparentValue !== 'number' || !Number.isFinite(record.apparentValue) || record.apparentValue < 0) {
      issues.push(`${entryLabel}: apparentValue must be non-negative finite number`)
    }

    if (record.stabilityKind === 'unstable' && record.decayClockWeeks <= 0) {
      issues.push(`${entryLabel}: unstable requires positive decayClockWeeks`)
    }
    if (record.stabilityKind === 'stable' && record.decayClockWeeks !== 0) {
      issues.push(`${entryLabel}: stable must have zero decayClockWeeks`)
    }

    if (record.outcome !== undefined && !isOutcome(record.outcome)) {
      issues.push(`${entryLabel}: invalid outcome`)
    }
  }

  return Object.freeze({
    valid: issues.length === 0,
    issues: Object.freeze(issues),
  })
}
