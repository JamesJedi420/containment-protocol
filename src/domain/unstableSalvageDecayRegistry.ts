/**
 * SPE-299 slice 1: unstable salvage decay registry.
 *
 * Pure deterministic registry for post-recovery value decay of unstable salvage.
 * Distinct from ordinary stable recovered material. No universal spoilage,
 * no GameState persistence, no chemistry or market models.
 */

export type UnstableSalvageDecayId = string

export type SalvageStability = 'stable' | 'unstable'

export const SALVAGE_STABILITIES: readonly SalvageStability[] = ['stable', 'unstable'] as const

export type DecayHandlingPath = 'none' | 'stabilize' | 'process' | 'discard'

export const DECAY_HANDLING_PATHS: readonly DecayHandlingPath[] = [
  'none',
  'stabilize',
  'process',
  'discard',
] as const

export type DecayState = 'fresh' | 'decaying' | 'decayed' | 'stabilized' | 'processed' | 'discarded'

export const DECAY_STATES: readonly DecayState[] = [
  'fresh',
  'decaying',
  'decayed',
  'stabilized',
  'processed',
  'discarded',
] as const

export const UNSTABLE_SALVAGE_MAX_DECAY_TICKS = 100 as const
export const UNSTABLE_SALVAGE_MAX_VALUE = 10_000 as const

export interface UnstableSalvageDecayRecord {
  readonly id: UnstableSalvageDecayId
  readonly label: string
  /** Opaque ref to recovered material / resource owned by salvage systems. */
  readonly resourceRef: string
  readonly stability: SalvageStability
  /** Ticks since recovery when the decay clock starts (0 = immediate). */
  readonly recoveryTick: number
  /** Total ticks until full value collapse if unhandled. */
  readonly decayTicks: number
  /** Current ticks elapsed since recovery. */
  readonly elapsedTicks: number
  readonly handlingPath: DecayHandlingPath
  /** Apparent value units (0–10000). Collapses to 0 when decayed. */
  readonly currentValue: number
  readonly summary?: string
}

export type UnstableSalvageDecayValidationCode =
  | 'missing_id'
  | 'missing_label'
  | 'missing_resource_ref'
  | 'invalid_stability'
  | 'invalid_recovery_tick'
  | 'invalid_decay_ticks'
  | 'invalid_elapsed_ticks'
  | 'invalid_handling_path'
  | 'invalid_current_value'
  | 'unstable_requires_decay_ticks'
  | 'stable_must_not_decay'
  | 'franchise_token_in_id'
  | 'franchise_token_in_label'
  | 'franchise_token_in_field'

export interface UnstableSalvageDecayValidationIssue {
  readonly code: UnstableSalvageDecayValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
  readonly relatedIds?: readonly string[]
}

export interface UnstableSalvageDecayValidationResult {
  readonly valid: boolean
  readonly issues: readonly UnstableSalvageDecayValidationIssue[]
}

export interface UnstableSalvageDecayProjection {
  readonly recordId: UnstableSalvageDecayId
  readonly resourceRef: string
  readonly stability: SalvageStability
  readonly decayState: DecayState
  readonly currentValue: number
  readonly remainingTicks: number
  readonly handlingPath: DecayHandlingPath
  readonly isDecayed: boolean
  readonly isStable: boolean
}

const STABILITY_SET = new Set<string>(SALVAGE_STABILITIES)
const HANDLING_SET = new Set<string>(DECAY_HANDLING_PATHS)

export const FRANCHISE_TOKEN_PATTERN =
  /(?:\b(?:scp|mtf|mobile task force|foundation|goc|gru|uiu|chaos insurgency|group of interest|broken masquerade|masquerade breach)\b|goi-)/i

export const BRANDED_OBJECT_NUMBER_PATTERN = /\bSCP[\s-]?\d{3,4}\b/i

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function pushIssue(
  issues: UnstableSalvageDecayValidationIssue[],
  issue: UnstableSalvageDecayValidationIssue
): void {
  issues.push(issue)
}

function containsFranchiseToken(value: string): boolean {
  const token = normalizeToken(value)
  return (
    token.length > 0 &&
    (FRANCHISE_TOKEN_PATTERN.test(token) || BRANDED_OBJECT_NUMBER_PATTERN.test(token))
  )
}

function isSafeIntInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
}

function deriveDecayState(record: UnstableSalvageDecayRecord): DecayState {
  if (record.stability === 'stable') return 'fresh'
  if (record.handlingPath === 'stabilize') return 'stabilized'
  if (record.handlingPath === 'process') return 'processed'
  if (record.handlingPath === 'discard') return 'discarded'
  if (record.elapsedTicks >= record.decayTicks) return 'decayed'
  if (record.elapsedTicks > 0) return 'decaying'
  return 'fresh'
}

export function validateUnstableSalvageDecayRecord(
  record: UnstableSalvageDecayRecord
): UnstableSalvageDecayValidationResult {
  const issues: UnstableSalvageDecayValidationIssue[] = []
  const id = normalizeToken(record.id)
  const label = normalizeToken(record.label)
  const resourceRef = normalizeToken(record.resourceRef)

  if (id.length === 0) {
    pushIssue(issues, {
      code: 'missing_id',
      detail: 'Unstable salvage decay record requires a nonempty id.',
      severity: 'error',
    })
  } else if (containsFranchiseToken(id)) {
    pushIssue(issues, {
      code: 'franchise_token_in_id',
      detail: `Unstable salvage decay record ${id} id contains a franchise token.`,
      severity: 'error',
      relatedIds: [id],
    })
  }

  if (label.length === 0) {
    pushIssue(issues, {
      code: 'missing_label',
      detail: `Unstable salvage decay record ${id || '(unknown)'} requires a nonempty label.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  } else if (containsFranchiseToken(label)) {
    pushIssue(issues, {
      code: 'franchise_token_in_label',
      detail: `Unstable salvage decay record ${id || '(unknown)'} label contains a franchise token.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (resourceRef.length === 0) {
    pushIssue(issues, {
      code: 'missing_resource_ref',
      detail: `Unstable salvage decay record ${id || '(unknown)'} requires a nonempty resourceRef.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  } else if (containsFranchiseToken(resourceRef)) {
    pushIssue(issues, {
      code: 'franchise_token_in_field',
      detail: `Unstable salvage decay record ${id || '(unknown)'} resourceRef contains a franchise token.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!STABILITY_SET.has(record.stability)) {
    pushIssue(issues, {
      code: 'invalid_stability',
      detail: `Unstable salvage decay record ${id || '(unknown)'} has invalid stability.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isSafeIntInRange(record.recoveryTick, 0, UNSTABLE_SALVAGE_MAX_DECAY_TICKS)) {
    pushIssue(issues, {
      code: 'invalid_recovery_tick',
      detail: `Unstable salvage decay record ${id || '(unknown)'} recoveryTick must be a safe integer 0–${UNSTABLE_SALVAGE_MAX_DECAY_TICKS}.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isSafeIntInRange(record.decayTicks, 1, UNSTABLE_SALVAGE_MAX_DECAY_TICKS)) {
    pushIssue(issues, {
      code: 'invalid_decay_ticks',
      detail: `Unstable salvage decay record ${id || '(unknown)'} decayTicks must be a safe integer 1–${UNSTABLE_SALVAGE_MAX_DECAY_TICKS}.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isSafeIntInRange(record.elapsedTicks, 0, UNSTABLE_SALVAGE_MAX_DECAY_TICKS)) {
    pushIssue(issues, {
      code: 'invalid_elapsed_ticks',
      detail: `Unstable salvage decay record ${id || '(unknown)'} elapsedTicks must be a safe integer 0–${UNSTABLE_SALVAGE_MAX_DECAY_TICKS}.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!HANDLING_SET.has(record.handlingPath)) {
    pushIssue(issues, {
      code: 'invalid_handling_path',
      detail: `Unstable salvage decay record ${id || '(unknown)'} has invalid handlingPath.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isSafeIntInRange(record.currentValue, 0, UNSTABLE_SALVAGE_MAX_VALUE)) {
    pushIssue(issues, {
      code: 'invalid_current_value',
      detail: `Unstable salvage decay record ${id || '(unknown)'} currentValue must be a safe integer 0–${UNSTABLE_SALVAGE_MAX_VALUE}.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (
    STABILITY_SET.has(record.stability) &&
    record.stability === 'unstable' &&
    isSafeIntInRange(record.decayTicks, 1, UNSTABLE_SALVAGE_MAX_DECAY_TICKS) &&
    record.decayTicks < 1
  ) {
    pushIssue(issues, {
      code: 'unstable_requires_decay_ticks',
      detail: `Unstable salvage decay record ${id || '(unknown)'} requires positive decayTicks.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (
    STABILITY_SET.has(record.stability) &&
    record.stability === 'stable' &&
    isSafeIntInRange(record.elapsedTicks, 0, UNSTABLE_SALVAGE_MAX_DECAY_TICKS) &&
    record.elapsedTicks > 0 &&
    record.handlingPath === 'none'
  ) {
    pushIssue(issues, {
      code: 'stable_must_not_decay',
      detail: `Unstable salvage decay record ${id || '(unknown)'} is stable but shows elapsedTicks without handling.`,
      severity: 'warning',
      relatedIds: id ? [id] : undefined,
    })
  }

  return {
    valid: issues.every((issue) => issue.severity !== 'error'),
    issues,
  }
}

export function projectUnstableSalvageDecay(
  record: UnstableSalvageDecayRecord
): UnstableSalvageDecayProjection {
  const decayState = deriveDecayState(record)
  const remaining =
    record.stability === 'stable'
      ? record.decayTicks
      : Math.max(0, record.decayTicks - record.elapsedTicks)
  const isDecayed = decayState === 'decayed'
  const effectiveValue = isDecayed ? 0 : record.currentValue

  return {
    recordId: record.id,
    resourceRef: record.resourceRef,
    stability: record.stability,
    decayState,
    currentValue: effectiveValue,
    remainingTicks: remaining,
    handlingPath: record.handlingPath,
    isDecayed,
    isStable: record.stability === 'stable',
  }
}

export function advanceUnstableSalvageDecay(
  record: UnstableSalvageDecayRecord,
  ticks: number
): UnstableSalvageDecayRecord {
  if (record.stability === 'stable' || record.handlingPath !== 'none') {
    return record
  }
  const nextElapsed = Math.min(record.decayTicks, record.elapsedTicks + Math.max(0, ticks))
  return {
    ...record,
    elapsedTicks: nextElapsed,
    currentValue: nextElapsed >= record.decayTicks ? 0 : record.currentValue,
  }
}
