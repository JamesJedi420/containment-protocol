/**
 * SPE-299 slice 1: unstable salvage decay registry.
 *
 * Pure deterministic registry for post-recovery decay of unstable salvage.
 * Distinguishes unstable materials that lose value on a timer from ordinary stable recovered material.
 * Handling paths can preserve, stabilize, or lose value. No universal spoilage; compact clocks only.
 */

export type SalvageResourceId = string

export type SalvageStabilityKind = 'stable' | 'unstable'

export const SALVAGE_STABILITY_KINDS: readonly SalvageStabilityKind[] = ['stable', 'unstable'] as const

export type SalvageHandlingPath =
  | 'none'
  | 'stabilize'
  | 'process'
  | 'transport_unresolved'
  | 'lost'

export const SALVAGE_HANDLING_PATHS: readonly SalvageHandlingPath[] = [
  'none',
  'stabilize',
  'process',
  'transport_unresolved',
  'lost',
] as const

export type SalvageValueOutcome = 'preserved' | 'stabilized' | 'collapsed' | 'partial'

export const SALVAGE_VALUE_OUTCOMES: readonly SalvageValueOutcome[] = [
  'preserved',
  'stabilized',
  'collapsed',
  'partial',
] as const

export interface UnstableSalvageDecayRecord {
  readonly id: SalvageResourceId
  readonly label: string
  readonly stabilityKind: SalvageStabilityKind
  /** Deterministic post-recovery ticks until value collapse for unstable items (0 for stable). */
  readonly decayTicks: number
  readonly handlingPath: SalvageHandlingPath
  readonly apparentValue: number
  readonly finalValue: number
  readonly valueOutcome: SalvageValueOutcome
  readonly recoveredAtTick: number
  readonly resolvedAtTick?: number
  readonly summary?: string
}

export type UnstableSalvageDecayValidationCode =
  | 'missing_id'
  | 'missing_label'
  | 'invalid_stability_kind'
  | 'invalid_decay_ticks'
  | 'invalid_handling_path'
  | 'invalid_apparent_value'
  | 'invalid_final_value'
  | 'invalid_value_outcome'
  | 'invalid_recovered_at_tick'
  | 'stable_with_decay'
  | 'unstable_without_decay'
  | 'outcome_inconsistent_with_handling'
  | 'franchise_token_in_id'
  | 'franchise_token_in_label'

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
  readonly recordId: SalvageResourceId
  readonly label: string
  readonly stabilityKind: SalvageStabilityKind
  readonly decayTicks: number
  readonly handlingPath: SalvageHandlingPath
  readonly apparentValue: number
  readonly finalValue: number
  readonly valueOutcome: SalvageValueOutcome
  readonly requiresTimelyHandling: boolean
  readonly isUnstable: boolean
}

const STABILITY_SET = new Set<string>(SALVAGE_STABILITY_KINDS)
const HANDLING_SET = new Set<string>(SALVAGE_HANDLING_PATHS)
const OUTCOME_SET = new Set<string>(SALVAGE_VALUE_OUTCOMES)

const FRANCHISE_TOKEN_PATTERN =
  /(?:\b(?:scp|mtf|mobile task force|foundation|goc|gru|uiu|chaos insurgency|group of interest|broken masquerade|masquerade breach)\b|goi-)/i

const BRANDED_OBJECT_NUMBER_PATTERN = /\bSCP[\s-]?\d{3,4}\b/i

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function containsFranchiseToken(value: string): boolean {
  const token = normalizeToken(value)
  return token.length > 0 && (FRANCHISE_TOKEN_PATTERN.test(token) || BRANDED_OBJECT_NUMBER_PATTERN.test(token))
}

function isSafeIntInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
}

function pushIssue(
  issues: UnstableSalvageDecayValidationIssue[],
  issue: UnstableSalvageDecayValidationIssue
): void {
  issues.push(issue)
}

export function validateUnstableSalvageDecayRecord(
  record: UnstableSalvageDecayRecord
): UnstableSalvageDecayValidationResult {
  const issues: UnstableSalvageDecayValidationIssue[] = []
  const id = normalizeToken(record.id)
  const label = normalizeToken(record.label)

  if (id.length === 0) {
    pushIssue(issues, { code: 'missing_id', detail: 'Unstable salvage decay record requires a nonempty id.', severity: 'error' })
  } else if (containsFranchiseToken(id)) {
    pushIssue(issues, { code: 'franchise_token_in_id', detail: `Record ${id} id contains a franchise token.`, severity: 'error', relatedIds: [id] })
  }

  if (label.length === 0) {
    pushIssue(issues, { code: 'missing_label', detail: `Record ${id || '(unknown)'} requires a nonempty label.`, severity: 'error', relatedIds: id ? [id] : undefined })
  } else if (containsFranchiseToken(label)) {
    pushIssue(issues, { code: 'franchise_token_in_label', detail: `Record ${id || '(unknown)'} label contains a franchise token.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }

  if (!STABILITY_SET.has(record.stabilityKind)) {
    pushIssue(issues, { code: 'invalid_stability_kind', detail: `Record ${id || '(unknown)'} has invalid stabilityKind.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }

  if (!isSafeIntInRange(record.decayTicks, 0, 10_000)) {
    pushIssue(issues, { code: 'invalid_decay_ticks', detail: `Record ${id || '(unknown)'} decayTicks must be a safe integer 0–10000.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }

  if (!HANDLING_SET.has(record.handlingPath)) {
    pushIssue(issues, { code: 'invalid_handling_path', detail: `Record ${id || '(unknown)'} has invalid handlingPath.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }

  if (!isSafeIntInRange(record.apparentValue, 0, 1_000_000)) {
    pushIssue(issues, { code: 'invalid_apparent_value', detail: `Record ${id || '(unknown)'} apparentValue must be a safe integer 0–1000000.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }

  if (!isSafeIntInRange(record.finalValue, 0, 1_000_000)) {
    pushIssue(issues, { code: 'invalid_final_value', detail: `Record ${id || '(unknown)'} finalValue must be a safe integer 0–1000000.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }

  if (!OUTCOME_SET.has(record.valueOutcome)) {
    pushIssue(issues, { code: 'invalid_value_outcome', detail: `Record ${id || '(unknown)'} has invalid valueOutcome.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }

  if (!isSafeIntInRange(record.recoveredAtTick, 0, 1_000_000)) {
    pushIssue(issues, { code: 'invalid_recovered_at_tick', detail: `Record ${id || '(unknown)'} recoveredAtTick must be a safe integer 0–1000000.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }

  if (record.stabilityKind === 'stable' && record.decayTicks > 0) {
    pushIssue(issues, { code: 'stable_with_decay', detail: `Record ${id || '(unknown)'} is stable but has nonzero decayTicks.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }

  if (record.stabilityKind === 'unstable' && record.decayTicks === 0) {
    pushIssue(issues, { code: 'unstable_without_decay', detail: `Record ${id || '(unknown)'} is unstable but has zero decayTicks.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }

  // Basic outcome consistency
  if (record.handlingPath === 'lost' && record.valueOutcome !== 'collapsed') {
    pushIssue(issues, { code: 'outcome_inconsistent_with_handling', detail: `Record ${id || '(unknown)'} handlingPath lost requires valueOutcome collapsed.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }
  if ((record.handlingPath === 'stabilize' || record.handlingPath === 'process') && record.valueOutcome === 'collapsed') {
    pushIssue(issues, { code: 'outcome_inconsistent_with_handling', detail: `Record ${id || '(unknown)'} stabilizing/processing path cannot have collapsed outcome.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }

  return { valid: issues.length === 0, issues }
}

export function projectUnstableSalvageDecayRecord(
  record: UnstableSalvageDecayRecord
): UnstableSalvageDecayProjection {
  return {
    recordId: record.id,
    label: record.label,
    stabilityKind: record.stabilityKind,
    decayTicks: record.decayTicks,
    handlingPath: record.handlingPath,
    apparentValue: record.apparentValue,
    finalValue: record.finalValue,
    valueOutcome: record.valueOutcome,
    requiresTimelyHandling: record.stabilityKind === 'unstable' && record.decayTicks > 0,
    isUnstable: record.stabilityKind === 'unstable',
  }
}

export function resolveUnstableSalvageValue(
  record: UnstableSalvageDecayRecord,
  currentTick: number
): { finalValue: number; valueOutcome: SalvageValueOutcome } {
  if (record.stabilityKind === 'stable') {
    return { finalValue: record.apparentValue, valueOutcome: 'preserved' }
  }
  const elapsed = Math.max(0, currentTick - record.recoveredAtTick)
  if (record.handlingPath === 'stabilize' || record.handlingPath === 'process') {
    return { finalValue: record.apparentValue, valueOutcome: record.handlingPath === 'stabilize' ? 'stabilized' : 'preserved' }
  }
  if (elapsed >= record.decayTicks || record.handlingPath === 'lost') {
    return { finalValue: 0, valueOutcome: 'collapsed' }
  }
  return { finalValue: record.apparentValue, valueOutcome: 'partial' }
}
