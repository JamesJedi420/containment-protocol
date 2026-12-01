/**
 * SPE-1314 slice 1: low-grade anomaly storage policy registry.
 *
 * Pure deterministic registry for storage and handling rules of low-severity
 * anomalous inventory. Distinguishes low-severity from low-relevance, requires
 * registry and access control even for mundane appearance, and supports
 * escalation on misuse, hidden lethality, or generated outputs.
 */

export type LowGradeAnomalyStoragePolicyId = string

export type SeverityBand = 'negligible' | 'low' | 'moderate'

export const SEVERITY_BANDS: readonly SeverityBand[] = ['negligible', 'low', 'moderate'] as const

export type RelevanceBand = 'low' | 'ordinary' | 'high'

export const RELEVANCE_BANDS: readonly RelevanceBand[] = ['low', 'ordinary', 'high'] as const

export type StorageTier = 'ordinary_locker' | 'controlled_locker' | 'restricted_access' | 'escalated_containment'

export const STORAGE_TIERS: readonly StorageTier[] = [
  'ordinary_locker',
  'controlled_locker',
  'restricted_access',
  'escalated_containment',
] as const

export type EscalationTrigger = 'misuse' | 'hidden_lethality' | 'generated_output' | 'none'

export const ESCALATION_TRIGGERS: readonly EscalationTrigger[] = [
  'misuse',
  'hidden_lethality',
  'generated_output',
  'none',
] as const

export interface LowGradeAnomalyStoragePolicyRecord {
  readonly id: LowGradeAnomalyStoragePolicyId
  readonly label: string
  /** Opaque item or inventory reference. */
  readonly itemRef: string
  readonly severityBand: SeverityBand
  readonly relevanceBand: RelevanceBand
  /** Mundane appearance does not bypass registry or access control. */
  readonly mundaneAppearance: boolean
  readonly requiresRegistryEntry: boolean
  readonly requiresAccessControl: boolean
  readonly baseStorageTier: StorageTier
  readonly escalationTrigger: EscalationTrigger
  readonly escalatedStorageTier?: StorageTier
  readonly summary?: string
}

export type LowGradeAnomalyStoragePolicyValidationCode =
  | 'missing_id'
  | 'missing_label'
  | 'missing_item_ref'
  | 'invalid_severity_band'
  | 'invalid_relevance_band'
  | 'invalid_storage_tier'
  | 'invalid_escalation_trigger'
  | 'mundane_bypasses_control'
  | 'low_severity_missing_registry'
  | 'escalation_without_tier'
  | 'franchise_token_in_id'
  | 'franchise_token_in_label'

export interface LowGradeAnomalyStoragePolicyValidationIssue {
  readonly code: LowGradeAnomalyStoragePolicyValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
  readonly relatedIds?: readonly string[]
}

export interface LowGradeAnomalyStoragePolicyValidationResult {
  readonly valid: boolean
  readonly issues: readonly LowGradeAnomalyStoragePolicyValidationIssue[]
}

export interface LowGradeAnomalyStoragePolicyProjection {
  readonly recordId: LowGradeAnomalyStoragePolicyId
  readonly itemRef: string
  readonly severityBand: SeverityBand
  readonly relevanceBand: RelevanceBand
  readonly mundaneAppearance: boolean
  readonly requiresRegistryEntry: boolean
  readonly requiresAccessControl: boolean
  readonly effectiveStorageTier: StorageTier
  readonly escalationApplied: boolean
}

const SEVERITY_SET = new Set<string>(SEVERITY_BANDS)
const RELEVANCE_SET = new Set<string>(RELEVANCE_BANDS)
const TIER_SET = new Set<string>(STORAGE_TIERS)
const TRIGGER_SET = new Set<string>(ESCALATION_TRIGGERS)

export const FRANCHISE_TOKEN_PATTERN =
  /(?:\b(?:scp|mtf|mobile task force|foundation|goc|gru|uiu|chaos insurgency|group of interest|broken masquerade|masquerade breach)\b|goi-)/i

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function containsFranchiseToken(value: string): boolean {
  const token = normalizeToken(value)
  return token.length > 0 && FRANCHISE_TOKEN_PATTERN.test(token)
}

function pushIssue(
  issues: LowGradeAnomalyStoragePolicyValidationIssue[],
  issue: LowGradeAnomalyStoragePolicyValidationIssue
): void {
  issues.push(issue)
}

export function validateLowGradeAnomalyStoragePolicyRecord(
  record: LowGradeAnomalyStoragePolicyRecord
): LowGradeAnomalyStoragePolicyValidationResult {
  const issues: LowGradeAnomalyStoragePolicyValidationIssue[] = []
  const id = normalizeToken(record.id)
  const label = normalizeToken(record.label)
  const itemRef = normalizeToken(record.itemRef)

  if (id.length === 0) {
    pushIssue(issues, {
      code: 'missing_id',
      detail: 'Low-grade anomaly storage policy record requires a nonempty id.',
      severity: 'error',
    })
  } else if (containsFranchiseToken(id)) {
    pushIssue(issues, {
      code: 'franchise_token_in_id',
      detail: `Record ${id} id contains a franchise token.`,
      severity: 'error',
      relatedIds: [id],
    })
  }

  if (label.length === 0) {
    pushIssue(issues, {
      code: 'missing_label',
      detail: `Record ${id || '(unknown)'} requires a nonempty label.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  } else if (containsFranchiseToken(label)) {
    pushIssue(issues, {
      code: 'franchise_token_in_label',
      detail: `Record ${id || '(unknown)'} label contains a franchise token.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (itemRef.length === 0) {
    pushIssue(issues, {
      code: 'missing_item_ref',
      detail: `Record ${id || '(unknown)'} requires a nonempty itemRef.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!SEVERITY_SET.has(record.severityBand)) {
    pushIssue(issues, {
      code: 'invalid_severity_band',
      detail: `Record ${id || '(unknown)'} has invalid severityBand.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!RELEVANCE_SET.has(record.relevanceBand)) {
    pushIssue(issues, {
      code: 'invalid_relevance_band',
      detail: `Record ${id || '(unknown)'} has invalid relevanceBand.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!TIER_SET.has(record.baseStorageTier)) {
    pushIssue(issues, {
      code: 'invalid_storage_tier',
      detail: `Record ${id || '(unknown)'} has invalid baseStorageTier.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!TRIGGER_SET.has(record.escalationTrigger)) {
    pushIssue(issues, {
      code: 'invalid_escalation_trigger',
      detail: `Record ${id || '(unknown)'} has invalid escalationTrigger.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  // Mundane appearance must not bypass registry or access control.
  if (record.mundaneAppearance && (!record.requiresRegistryEntry || !record.requiresAccessControl)) {
    pushIssue(issues, {
      code: 'mundane_bypasses_control',
      detail: `Record ${id || '(unknown)'} has mundane appearance but bypasses registry entry or access control.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  // Low-severity items still require registry.
  if (record.severityBand === 'low' && !record.requiresRegistryEntry) {
    pushIssue(issues, {
      code: 'low_severity_missing_registry',
      detail: `Record ${id || '(unknown)'} is low severity but missing registry requirement.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (
    record.escalationTrigger !== 'none' &&
    (record.escalatedStorageTier === undefined || !TIER_SET.has(record.escalatedStorageTier))
  ) {
    pushIssue(issues, {
      code: 'escalation_without_tier',
      detail: `Record ${id || '(unknown)'} has escalation trigger but missing valid escalatedStorageTier.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  return { valid: issues.length === 0, issues }
}

export function projectLowGradeAnomalyStoragePolicy(
  record: LowGradeAnomalyStoragePolicyRecord
): LowGradeAnomalyStoragePolicyProjection {
  const escalationApplied =
    record.escalationTrigger !== 'none' &&
    record.escalatedStorageTier !== undefined &&
    TIER_SET.has(record.escalatedStorageTier)
  return {
    recordId: record.id,
    itemRef: record.itemRef,
    severityBand: record.severityBand,
    relevanceBand: record.relevanceBand,
    mundaneAppearance: record.mundaneAppearance,
    requiresRegistryEntry: record.requiresRegistryEntry,
    requiresAccessControl: record.requiresAccessControl,
    effectiveStorageTier: escalationApplied ? record.escalatedStorageTier! : record.baseStorageTier,
    escalationApplied,
  }
}
