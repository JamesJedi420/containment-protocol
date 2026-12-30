/**
 * SPE-299 slice 1: unstable salvage decay registry.
 *
 * Pure deterministic registry for post-recovery decay of unstable salvage materials.
 * Distinct from ordinary stable recovered material.
 */

export type UnstableSalvageDecayId = string

export type DecayState = 'fresh' | 'decaying' | 'stabilized' | 'collapsed' | 'lost'

export const DECAY_STATES: readonly DecayState[] = [
  'fresh',
  'decaying',
  'stabilized',
  'collapsed',
  'lost',
] as const

export interface UnstableSalvageDecayRecord {
  readonly id: UnstableSalvageDecayId
  readonly label: string
  readonly resourceRef: string
  readonly recoveredAtTick: number
  readonly decayDeadlineTick: number
  readonly currentState: DecayState
  readonly valueUnits: number
  readonly stabilized: boolean
}

export type UnstableSalvageDecayValidationCode =
  | 'missing_id'
  | 'missing_label'
  | 'missing_resource_ref'
  | 'invalid_ticks'
  | 'invalid_value_units'
  | 'invalid_state'
  | 'deadline_before_recovery'
  | 'franchise_token_in_id'

export interface UnstableSalvageDecayValidationIssue {
  readonly code: UnstableSalvageDecayValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
}

export interface UnstableSalvageDecayValidationResult {
  readonly valid: boolean
  readonly issues: readonly UnstableSalvageDecayValidationIssue[]
}

export interface UnstableSalvageDecayProjection {
  readonly recordId: UnstableSalvageDecayId
  readonly resourceRef: string
  readonly currentState: DecayState
  readonly valueUnits: number
  readonly stabilized: boolean
  readonly isExpired: boolean
}

export const FRANCHISE_TOKEN_PATTERN =
  /(?:\b(?:scp|mtf|foundation|goc)\b)/i

const DECAY_STATE_SET = new Set<string>(DECAY_STATES)

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function containsFranchiseToken(value: string): boolean {
  return FRANCHISE_TOKEN_PATTERN.test(normalizeToken(value))
}

function isSafeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value)
}

export function validateUnstableSalvageDecayRecord(
  record: UnstableSalvageDecayRecord
): UnstableSalvageDecayValidationResult {
  const issues: UnstableSalvageDecayValidationIssue[] = []
  const id = normalizeToken(record.id)
  const label = normalizeToken(record.label)
  const resourceRef = normalizeToken(record.resourceRef)

  if (id.length === 0) {
    issues.push({ code: 'missing_id', detail: 'Requires nonempty id.', severity: 'error' })
  } else if (containsFranchiseToken(id)) {
    issues.push({ code: 'franchise_token_in_id', detail: 'Id contains franchise token.', severity: 'error' })
  }

  if (label.length === 0) {
    issues.push({ code: 'missing_label', detail: 'Requires nonempty label.', severity: 'error' })
  }

  if (resourceRef.length === 0) {
    issues.push({ code: 'missing_resource_ref', detail: 'Requires nonempty resourceRef.', severity: 'error' })
  }

  if (!isSafeInt(record.recoveredAtTick) || !isSafeInt(record.decayDeadlineTick) || record.decayDeadlineTick < record.recoveredAtTick) {
    issues.push({ code: 'invalid_ticks', detail: 'Ticks must be safe integers with deadline >= recovery.', severity: 'error' })
  }

  if (!isSafeInt(record.valueUnits) || record.valueUnits < 0) {
    issues.push({ code: 'invalid_value_units', detail: 'valueUnits must be nonnegative safe integer.', severity: 'error' })
  }

  if (!DECAY_STATE_SET.has(record.currentState)) {
    issues.push({ code: 'invalid_state', detail: 'Invalid currentState.', severity: 'error' })
  }

  return { valid: issues.length === 0, issues }
}

export function projectUnstableSalvageDecay(
  record: UnstableSalvageDecayRecord,
  currentTick: number
): UnstableSalvageDecayProjection {
  const isExpired = isSafeInt(currentTick) && currentTick > record.decayDeadlineTick && !record.stabilized
  return {
    recordId: record.id,
    resourceRef: record.resourceRef,
    currentState: isExpired ? 'lost' : record.currentState,
    valueUnits: isExpired ? 0 : record.valueUnits,
    stabilized: record.stabilized,
    isExpired,
  }
}
