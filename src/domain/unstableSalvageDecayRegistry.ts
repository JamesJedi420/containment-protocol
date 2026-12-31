/**
 * SPE-299 — unstable salvage decay and stabilization registry (slice 1).
 *
 * Pure caller-owned records for decay modes, stabilization thresholds,
 * and residual risk on unstable salvage. Does not own inventory,
 * persistence, or live mutation (those remain with existing owners).
 * No GameState, weekly hook, or UI.
 */

export const UNSTABLE_SALVAGE_DECAY_REGISTRY_OWNER = 'SPE-299' as const

export type SalvageDecayMode =
  'volatile' | 'corrosive' | 'entropic' | 'resonant' | 'dormant'

export interface UnstableSalvageDecayRecord {
  readonly salvageId: string
  readonly decayMode: SalvageDecayMode
  readonly stabilizationThreshold: number
  readonly residualRisk: number
  readonly label?: string
}

const DECAY_MODES: readonly SalvageDecayMode[] = [
  'volatile',
  'corrosive',
  'entropic',
  'resonant',
  'dormant',
]

function isDecayMode(value: unknown): value is SalvageDecayMode {
  return typeof value === 'string' && (DECAY_MODES as readonly string[]).includes(value)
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
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0) {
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
  if (!isDecayMode(input.decayMode)) {
    throw new Error('unstable salvage decayMode is invalid')
  }

  const stabilizationThreshold = requireNonNegative(
    input.stabilizationThreshold,
    'stabilizationThreshold'
  )
  const residualRisk = requireNonNegative(input.residualRisk, 'residualRisk')
  const label = input.label?.trim() || undefined

  return Object.freeze({
    salvageId,
    decayMode: input.decayMode,
    stabilizationThreshold,
    residualRisk,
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
    if (!isDecayMode(record.decayMode)) {
      issues.push(`${entryLabel}: invalid decayMode`)
    }

    if (
      typeof record.stabilizationThreshold !== 'number' ||
      Number.isNaN(record.stabilizationThreshold) ||
      record.stabilizationThreshold < 0
    ) {
      issues.push(`${entryLabel}: stabilizationThreshold must be non-negative`)
    }

    if (
      typeof record.residualRisk !== 'number' ||
      Number.isNaN(record.residualRisk) ||
      record.residualRisk < 0
    ) {
      issues.push(`${entryLabel}: residualRisk must be non-negative`)
    }
  }

  return Object.freeze({
    valid: issues.length === 0,
    issues: Object.freeze(issues),
  })
}
