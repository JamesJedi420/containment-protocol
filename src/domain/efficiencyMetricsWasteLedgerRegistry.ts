/**
 * SPE-1247 slice 1: efficiency metrics, waste ledgers, and rebound effects registry.
 *
 * Pure deterministic registry for operational efficiency profiles, multi-category waste,
 * effectiveness-vs-efficiency distinction, and rebound events. No GameState, UI, or runtime
 * application in this slice.
 */

export type EfficiencyMetricId = string
export type WasteLedgerId = string
export type ReboundEventId = string

export type EfficiencyScope = 'local' | 'system_wide' | 'branch'
export const EFFICIENCY_SCOPES: readonly EfficiencyScope[] = ['local', 'system_wide', 'branch'] as const

export type WasteCategory =
  | 'time'
  | 'labor'
  | 'material'
  | 'energy'
  | 'money'
  | 'evidence_opportunity'
  | 'public_trust'
  | 'attention'

export const WASTE_CATEGORIES: readonly WasteCategory[] = [
  'time',
  'labor',
  'material',
  'energy',
  'money',
  'evidence_opportunity',
  'public_trust',
  'attention',
] as const

export type EffectivenessBand = 'none' | 'partial' | 'full'
export const EFFECTIVENESS_BANDS: readonly EffectivenessBand[] = ['none', 'partial', 'full'] as const

export interface EfficiencyMetricRecord {
  readonly id: EfficiencyMetricId
  readonly label: string
  readonly outputType: string
  readonly inputTypes: readonly string[]
  readonly measurementWindow: string
  readonly scope: EfficiencyScope
  readonly confidence: number // 0-100
  readonly effectiveness: EffectivenessBand
  readonly efficiencyScore?: number // optional derived, not sole metric
}

export interface WasteLedgerRecord {
  readonly id: WasteLedgerId
  readonly metricRef: EfficiencyMetricId
  readonly category: WasteCategory
  readonly quantity: number
  readonly unit: string
  readonly hiddenSocialCost?: boolean
  readonly neglectedAlternativeRef?: string
}

export interface ReboundEventRecord {
  readonly id: ReboundEventId
  readonly triggerMetricRef: EfficiencyMetricId
  readonly inducedDemandIncrease: number
  readonly newBottleneck?: string
  readonly totalLoadIncrease: boolean
}

export type EfficiencyValidationCode =
  | 'missing_id'
  | 'missing_label'
  | 'invalid_scope'
  | 'invalid_confidence'
  | 'empty_input_types'
  | 'invalid_waste_category'
  | 'negative_quantity'
  | 'franchise_token'

export interface EfficiencyValidationIssue {
  readonly code: EfficiencyValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
}

export interface EfficiencyValidationResult {
  readonly valid: boolean
  readonly issues: readonly EfficiencyValidationIssue[]
}

const SCOPE_SET = new Set(EFFICIENCY_SCOPES)
const WASTE_SET = new Set(WASTE_CATEGORIES)
const EFFECT_SET = new Set(EFFECTIVENESS_BANDS)

const FRANCHISE_PATTERN = /\b(?:scp|mtf|foundation|goc)\b/i

function normalize(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function hasFranchise(value: string): boolean {
  return FRANCHISE_PATTERN.test(normalize(value))
}

export function validateEfficiencyMetricRecord(
  record: EfficiencyMetricRecord
): EfficiencyValidationResult {
  const issues: EfficiencyValidationIssue[] = []
  const id = normalize(record.id)
  const label = normalize(record.label)

  if (id.length === 0) {
    issues.push({ code: 'missing_id', detail: 'id required', severity: 'error' })
  } else if (hasFranchise(id)) {
    issues.push({ code: 'franchise_token', detail: 'franchise token in id', severity: 'error' })
  }

  if (label.length === 0) {
    issues.push({ code: 'missing_label', detail: 'label required', severity: 'error' })
  }

  if (!SCOPE_SET.has(record.scope)) {
    issues.push({ code: 'invalid_scope', detail: 'invalid scope', severity: 'error' })
  }

  if (typeof record.confidence !== 'number' || record.confidence < 0 || record.confidence > 100) {
    issues.push({ code: 'invalid_confidence', detail: 'confidence 0-100', severity: 'error' })
  }

  if (!Array.isArray(record.inputTypes) || record.inputTypes.length === 0) {
    issues.push({ code: 'empty_input_types', detail: 'at least one input type', severity: 'error' })
  }

  if (!EFFECT_SET.has(record.effectiveness)) {
    issues.push({ code: 'invalid_scope', detail: 'invalid effectiveness', severity: 'error' })
  }

  return { valid: issues.length === 0, issues }
}

export function validateWasteLedgerRecord(record: WasteLedgerRecord): EfficiencyValidationResult {
  const issues: EfficiencyValidationIssue[] = []
  const id = normalize(record.id)

  if (id.length === 0) {
    issues.push({ code: 'missing_id', detail: 'id required', severity: 'error' })
  }

  if (!WASTE_SET.has(record.category)) {
    issues.push({ code: 'invalid_waste_category', detail: 'invalid waste category', severity: 'error' })
  }

  if (typeof record.quantity !== 'number' || record.quantity < 0) {
    issues.push({ code: 'negative_quantity', detail: 'quantity must be >= 0', severity: 'error' })
  }

  return { valid: issues.length === 0, issues }
}

export function projectEfficiencyMetric(record: EfficiencyMetricRecord) {
  return {
    id: record.id,
    label: record.label,
    scope: record.scope,
    effectiveness: record.effectiveness,
    confidence: record.confidence,
    hasMultipleInputs: record.inputTypes.length > 1,
  }
}
