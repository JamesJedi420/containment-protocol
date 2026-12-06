/**
 * SPE-512 slice 1: resource-to-healing anomaly conversion registry.
 *
 * Pure deterministic rules for anomaly items that metabolize nearby valuables
 * (coins, gems, etc.) into healing/restoration energy, with permanent devaluation
 * or residue aftermath. Distinct from ordinary healing resources.
 */

export type ValuableKind =
  | 'coin'
  | 'gem'
  | 'artifact_fragment'
  | 'relic_token'
  | 'currency_bundle'

export const VALUABLE_KINDS: readonly ValuableKind[] = [
  'coin',
  'gem',
  'artifact_fragment',
  'relic_token',
  'currency_bundle',
] as const

export type ConversionOutcome =
  | 'heal_fixed'
  | 'heal_percent_of_value'
  | 'restore_status'
  | 'stabilize_vital'

export const CONVERSION_OUTCOMES: readonly ConversionOutcome[] = [
  'heal_fixed',
  'heal_percent_of_value',
  'restore_status',
  'stabilize_vital',
] as const

export type ResidueKind =
  | 'devalued_slag'
  | 'inert_dust'
  | 'cracked_shell'
  | 'null_token'
  | 'none'

export const RESIDUE_KINDS: readonly ResidueKind[] = [
  'devalued_slag',
  'inert_dust',
  'cracked_shell',
  'null_token',
  'none',
] as const

export interface ResourceToHealingConversionRule {
  readonly id: string
  readonly anomalyItemId: string
  readonly label: string
  readonly consumableValuableKinds: readonly ValuableKind[]
  readonly minValueThreshold: number
  readonly outcome: ConversionOutcome
  readonly outcomeMagnitude: number
  readonly residueKind: ResidueKind
  readonly residueValueRetention: number // 0-1 fraction of original value retained as residue
  readonly rangeLimit?: number // max distance for nearby consumption
  readonly deterministicSeed?: string
}

export type ResourceToHealingValidationCode =
  | 'missing_id'
  | 'missing_anomaly_item_id'
  | 'missing_label'
  | 'invalid_valuable_kind'
  | 'invalid_outcome'
  | 'invalid_residue_kind'
  | 'non_positive_threshold'
  | 'non_positive_magnitude'
  | 'invalid_retention'
  | 'empty_consumable_kinds'

export interface ResourceToHealingValidationIssue {
  readonly code: ResourceToHealingValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
}

export interface ResourceToHealingValidationResult {
  readonly valid: boolean
  readonly issues: readonly ResourceToHealingValidationIssue[]
}

const VALUABLE_KIND_SET = new Set<string>(VALUABLE_KINDS)
const CONVERSION_OUTCOME_SET = new Set<string>(CONVERSION_OUTCOMES)
const RESIDUE_KIND_SET = new Set<string>(RESIDUE_KINDS)

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isPositiveFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function isRetention(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
}

export function isValuableKind(value: string): value is ValuableKind {
  return VALUABLE_KIND_SET.has(value)
}

export function isConversionOutcome(value: string): value is ConversionOutcome {
  return CONVERSION_OUTCOME_SET.has(value)
}

export function isResidueKind(value: string): value is ResidueKind {
  return RESIDUE_KIND_SET.has(value)
}

export function validateResourceToHealingConversionRule(
  rule: ResourceToHealingConversionRule
): ResourceToHealingValidationResult {
  const issues: ResourceToHealingValidationIssue[] = []
  const id = normalizeToken(rule.id)
  const anomalyItemId = normalizeToken(rule.anomalyItemId)
  const label = normalizeToken(rule.label)

  if (!id) {
    issues.push({
      code: 'missing_id',
      severity: 'error',
      detail: 'Conversion rule is missing id.',
    })
  }

  if (!anomalyItemId) {
    issues.push({
      code: 'missing_anomaly_item_id',
      severity: 'error',
      detail: 'Conversion rule is missing anomalyItemId.',
    })
  }

  if (!label) {
    issues.push({
      code: 'missing_label',
      severity: 'error',
      detail: 'Conversion rule is missing label.',
    })
  }

  const kinds = rule.consumableValuableKinds ?? []
  if (kinds.length === 0) {
    issues.push({
      code: 'empty_consumable_kinds',
      severity: 'error',
      detail: `Rule ${id || '(unknown)'} declares no consumableValuableKinds.`,
    })
  }

  for (const kind of kinds) {
    if (!isValuableKind(kind)) {
      issues.push({
        code: 'invalid_valuable_kind',
        severity: 'error',
        detail: `Rule ${id || '(unknown)'} has invalid valuable kind ${String(kind)}.`,
      })
    }
  }

  if (!isConversionOutcome(rule.outcome)) {
    issues.push({
      code: 'invalid_outcome',
      severity: 'error',
      detail: `Rule ${id || '(unknown)'} has invalid outcome ${String(rule.outcome)}.`,
    })
  }

  if (!isResidueKind(rule.residueKind)) {
    issues.push({
      code: 'invalid_residue_kind',
      severity: 'error',
      detail: `Rule ${id || '(unknown)'} has invalid residueKind ${String(rule.residueKind)}.`,
    })
  }

  if (!isPositiveFinite(rule.minValueThreshold)) {
    issues.push({
      code: 'non_positive_threshold',
      severity: 'error',
      detail: `Rule ${id || '(unknown)'} minValueThreshold must be a positive finite number.`,
    })
  }

  if (!isPositiveFinite(rule.outcomeMagnitude)) {
    issues.push({
      code: 'non_positive_magnitude',
      severity: 'error',
      detail: `Rule ${id || '(unknown)'} outcomeMagnitude must be a positive finite number.`,
    })
  }

  if (!isRetention(rule.residueValueRetention)) {
    issues.push({
      code: 'invalid_retention',
      severity: 'error',
      detail: `Rule ${id || '(unknown)'} residueValueRetention must be a finite number between 0 and 1.`,
    })
  }

  const sortedIssues = [...issues].sort((a, b) => a.code.localeCompare(b.code) || a.detail.localeCompare(b.detail))
  const hasError = sortedIssues.some((issue) => issue.severity === 'error')

  return Object.freeze({
    valid: !hasError,
    issues: Object.freeze(sortedIssues.map((issue) => Object.freeze({ ...issue }))),
  })
}

/**
 * Deterministic example: an anomaly item that converts nearby gems into fixed healing,
 * leaving devalued slag residue.
 */
export const EXAMPLE_GEM_HEALING_RULE: ResourceToHealingConversionRule = Object.freeze({
  id: 'anomaly-gem-metabolizer-v1',
  anomalyItemId: 'item-gem-metabolizer',
  label: 'Gem Metabolizer',
  consumableValuableKinds: ['gem'],
  minValueThreshold: 10,
  outcome: 'heal_fixed',
  outcomeMagnitude: 25,
  residueKind: 'devalued_slag',
  residueValueRetention: 0.1,
  rangeLimit: 5,
})

export function computeConversion(
  rule: ResourceToHealingConversionRule,
  valuableValue: number
): { healing: number; residueValue: number; valid: boolean } {
  const validation = validateResourceToHealingConversionRule(rule)
  if (!validation.valid || valuableValue < rule.minValueThreshold) {
    return { healing: 0, residueValue: valuableValue, valid: false }
  }

  let healing = 0
  if (rule.outcome === 'heal_fixed') {
    healing = rule.outcomeMagnitude
  } else if (rule.outcome === 'heal_percent_of_value') {
    healing = Math.floor(valuableValue * (rule.outcomeMagnitude / 100))
  } else {
    healing = rule.outcomeMagnitude
  }

  const residueValue = Math.floor(valuableValue * rule.residueValueRetention)
  return { healing, residueValue, valid: true }
}
