/**
 * SPE-299 — unstable salvage decay and stabilization registry (slice 1).
 *
 * Pure caller-owned records for post-recovery decay clocks on unstable salvage
 * versus stable recovered material. Distinguishes handling paths that preserve,
 * stabilize, or lose value on a deterministic timer.
 * Does not own extraction, transport, processing, or inventory persistence
 * (those remain with existing SPE-1055 / SPE-1056 owners).
 * No weekly hook, UI, or GameState mutation.
 */

export const UNSTABLE_SALVAGE_DECAY_REGISTRY_OWNER = 'SPE-299' as const

export type SalvageStabilityKind = 'unstable' | 'stable'

export type HandlingOutcome = 'preserved' | 'stabilized' | 'lost' | 'pending'

export interface UnstableSalvageDecayRecord {
  readonly salvageId: string
  readonly stabilityKind: SalvageStabilityKind
  readonly recoveryWeek: number
  readonly decayTicks: number
  readonly handlingOutcome: HandlingOutcome
  readonly apparentValue?: number
  readonly label?: string
}

const STABILITY_KINDS: readonly SalvageStabilityKind[] = ['unstable', 'stable']

const HANDLING_OUTCOMES: readonly HandlingOutcome[] = ['preserved', 'stabilized', 'lost', 'pending']

function isStabilityKind(value: unknown): value is SalvageStabilityKind {
  return typeof value === 'string' && (STABILITY_KINDS as readonly string[]).includes(value)
}

function isHandlingOutcome(value: unknown): value is HandlingOutcome {
  return typeof value === 'string' && (HANDLING_OUTCOMES as readonly string[]).includes(value)
}

function trimIdentity(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function requireNonEmpty(value: string, label: string): string {
  const trimmed = trimIdentity(value)
  if (!trimmed) throw new Error(`unstable salvage ${label} is required`)
  return trimmed
}

function requireNonNegative(value: number, label: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`unstable salvage ${label} must be a non-negative number`)
  }
  return value
}

/**
 * Fail-closed create for one unstable salvage decay record.
 */
export function createUnstableSalvageDecayRecord(
  input: UnstableSalvageDecayRecord
): UnstableSalvageDecayRecord {
  const salvageId = requireNonEmpty(input.salvageId, 'salvageId')
  if (!isStabilityKind(input.stabilityKind)) {
    throw new Error('unstable salvage stabilityKind is invalid')
  }
  const recoveryWeek = requireNonNegative(input.recoveryWeek, 'recoveryWeek')
  const decayTicks = requireNonNegative(input.decayTicks, 'decayTicks')
  if (!isHandlingOutcome(input.handlingOutcome)) {
    throw new Error('unstable salvage handlingOutcome is invalid')
  }

  const apparentValue =
    input.apparentValue === undefined
      ? undefined
      : requireNonNegative(input.apparentValue, 'apparentValue')
  const label = input.label?.trim() || undefined

  return Object.freeze({
    salvageId,
    stabilityKind: input.stabilityKind,
    recoveryWeek,
    decayTicks,
    handlingOutcome: input.handlingOutcome,
    ...(apparentValue !== undefined ? { apparentValue } : {}),
    ...(label ? { label } : {}),
  })
}

export interface UnstableSalvageValidationResult {
  readonly valid: boolean
  readonly issues: readonly string[]
}

/**
 * Validate uniqueness and field integrity across a registry set.
 */
export function validateUnstableSalvageDecayRegistry(
  records: readonly UnstableSalvageDecayRecord[]
): UnstableSalvageValidationResult {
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
    if (!Number.isFinite(record.recoveryWeek) || record.recoveryWeek < 0) {
      issues.push(`${entryLabel}: invalid recoveryWeek`)
    }
    if (!Number.isFinite(record.decayTicks) || record.decayTicks < 0) {
      issues.push(`${entryLabel}: invalid decayTicks`)
    }
    if (!isHandlingOutcome(record.handlingOutcome)) {
      issues.push(`${entryLabel}: invalid handlingOutcome`)
    }
    if (
      record.apparentValue !== undefined &&
      (!Number.isFinite(record.apparentValue) || record.apparentValue < 0)
    ) {
      issues.push(`${entryLabel}: invalid apparentValue`)
    }
  }

  return Object.freeze({
    valid: issues.length === 0,
    issues: Object.freeze(issues),
  })
}

/**
 * Deterministic decay evaluation: unstable salvage loses value after decayTicks
 * unless handlingOutcome is preserved or stabilized.
 */
export function evaluateDecayOutcome(
  record: UnstableSalvageDecayRecord,
  currentWeek: number
): HandlingOutcome {
  if (record.stabilityKind === 'stable') return 'preserved'
  if (record.handlingOutcome === 'preserved' || record.handlingOutcome === 'stabilized') {
    return record.handlingOutcome
  }
  const elapsed = Math.max(0, currentWeek - record.recoveryWeek)
  return elapsed >= record.decayTicks ? 'lost' : 'pending'
}
