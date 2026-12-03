/**
 * SPE-2126 slice 1: consumable replication disposal registry.
 *
 * Pure deterministic registry for use-triggered consumable anomaly replication
 * metadata. Downstream policy consequences only; does not own inventory,
 * logistics, stockpile mutation, or public-distribution engines.
 *
 * Reconciliation: replicationCadence is authored trigger/configuration metadata
 * for SPE-1033 interaction/effect. disposalPolicy, stockpilePressure, and
 * publicDistributionRisk are downstream references or policy consequences.
 */

// ---------------------------------------------------------------------------
// Identifiers and unions
// ---------------------------------------------------------------------------

export type ConsumableReplicationDisposalId = string

export type ReplicationCadence =
  | 'on_use'
  | 'on_consumption'
  | 'periodic'
  | 'unknown'

export type DisposalPolicy =
  | 'scheduled_destruction'
  | 'controlled_release'
  | 'quarantine'
  | 'none'
  | 'unknown'

export type StockpilePressure =
  | 'none'
  | 'low'
  | 'moderate'
  | 'high'
  | 'critical'

export type PublicDistributionRisk =
  | 'none'
  | 'contained'
  | 'limited'
  | 'elevated'
  | 'uncontrolled'

export const REPLICATION_CADENCES: readonly ReplicationCadence[] = [
  'on_use',
  'on_consumption',
  'periodic',
  'unknown',
] as const

export const DISPOSAL_POLICIES: readonly DisposalPolicy[] = [
  'scheduled_destruction',
  'controlled_release',
  'quarantine',
  'none',
  'unknown',
] as const

export const STOCKPILE_PRESSURES: readonly StockpilePressure[] = [
  'none',
  'low',
  'moderate',
  'high',
  'critical',
] as const

export const PUBLIC_DISTRIBUTION_RISKS: readonly PublicDistributionRisk[] = [
  'none',
  'contained',
  'limited',
  'elevated',
  'uncontrolled',
] as const

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

export interface ConsumableReplicationDisposalRecord {
  readonly id: ConsumableReplicationDisposalId
  readonly label: string
  readonly replicationCadence: ReplicationCadence
  readonly disposalPolicy: DisposalPolicy
  readonly stockpilePressure: StockpilePressure
  readonly publicDistributionRisk: PublicDistributionRisk
  readonly confidence?: number
  readonly unknownFields?: readonly string[]
  readonly redactedFields?: readonly string[]
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export type ConsumableReplicationDisposalValidationCode =
  | 'missing_id'
  | 'missing_label'
  | 'invalid_replication_cadence'
  | 'invalid_disposal_policy'
  | 'invalid_stockpile_pressure'
  | 'invalid_public_distribution_risk'
  | 'invalid_confidence'

export interface ConsumableReplicationDisposalValidationIssue {
  readonly code: ConsumableReplicationDisposalValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
  readonly relatedIds?: readonly string[]
}

export interface ConsumableReplicationDisposalValidationResult {
  readonly valid: boolean
  readonly issues: readonly ConsumableReplicationDisposalValidationIssue[]
}

// ---------------------------------------------------------------------------
// Internal
// ---------------------------------------------------------------------------

const REPLICATION_CADENCE_SET = new Set<string>(REPLICATION_CADENCES)
const DISPOSAL_POLICY_SET = new Set<string>(DISPOSAL_POLICIES)
const STOCKPILE_PRESSURE_SET = new Set<string>(STOCKPILE_PRESSURES)
const PUBLIC_DISTRIBUTION_RISK_SET = new Set<string>(PUBLIC_DISTRIBUTION_RISKS)

function normalizeToken(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function pushIssue(
  issues: ConsumableReplicationDisposalValidationIssue[],
  issue: ConsumableReplicationDisposalValidationIssue
) {
  issues.push(issue)
}

function sortValidationIssues(issues: ConsumableReplicationDisposalValidationIssue[]) {
  return [...issues].sort((left, right) => {
    const codeCompare = left.code.localeCompare(right.code)
    if (codeCompare !== 0) return codeCompare
    const severityCompare = left.severity.localeCompare(right.severity)
    if (severityCompare !== 0) return severityCompare
    return left.detail.localeCompare(right.detail)
  })
}

function isValidUnitInterval(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
}

function freezeValidationResult(
  issues: ConsumableReplicationDisposalValidationIssue[]
): ConsumableReplicationDisposalValidationResult {
  const sortedIssues = sortValidationIssues(issues)
  const hasError = sortedIssues.some((issue) => issue.severity === 'error')

  return Object.freeze({
    valid: !hasError,
    issues: Object.freeze(
      sortedIssues.map((issue) =>
        Object.freeze({
          ...issue,
          ...(issue.relatedIds ? { relatedIds: Object.freeze([...issue.relatedIds]) } : {}),
        })
      )
    ),
  })
}

export function isReplicationCadence(value: string): value is ReplicationCadence {
  return REPLICATION_CADENCE_SET.has(value)
}

export function isDisposalPolicy(value: string): value is DisposalPolicy {
  return DISPOSAL_POLICY_SET.has(value)
}

export function isStockpilePressure(value: string): value is StockpilePressure {
  return STOCKPILE_PRESSURE_SET.has(value)
}

export function isPublicDistributionRisk(value: string): value is PublicDistributionRisk {
  return PUBLIC_DISTRIBUTION_RISK_SET.has(value)
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function validateConsumableReplicationDisposalRecord(
  record: ConsumableReplicationDisposalRecord
): ConsumableReplicationDisposalValidationResult {
  const issues: ConsumableReplicationDisposalValidationIssue[] = []
  const id = normalizeToken(record.id)
  const label = normalizeToken(record.label)

  if (!id) {
    pushIssue(issues, {
      code: 'missing_id',
      severity: 'error',
      detail: 'Consumable replication disposal record is missing id.',
    })
  }

  if (!label) {
    pushIssue(issues, {
      code: 'missing_label',
      severity: 'error',
      detail: 'Consumable replication disposal record is missing label.',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isReplicationCadence(record.replicationCadence)) {
    pushIssue(issues, {
      code: 'invalid_replication_cadence',
      severity: 'error',
      detail: `Record ${id || '(unknown)'} has invalid replicationCadence ${String(record.replicationCadence)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isDisposalPolicy(record.disposalPolicy)) {
    pushIssue(issues, {
      code: 'invalid_disposal_policy',
      severity: 'error',
      detail: `Record ${id || '(unknown)'} has invalid disposalPolicy ${String(record.disposalPolicy)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isStockpilePressure(record.stockpilePressure)) {
    pushIssue(issues, {
      code: 'invalid_stockpile_pressure',
      severity: 'error',
      detail: `Record ${id || '(unknown)'} has invalid stockpilePressure ${String(record.stockpilePressure)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isPublicDistributionRisk(record.publicDistributionRisk)) {
    pushIssue(issues, {
      code: 'invalid_public_distribution_risk',
      severity: 'error',
      detail: `Record ${id || '(unknown)'} has invalid publicDistributionRisk ${String(record.publicDistributionRisk)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (record.confidence !== undefined && !isValidUnitInterval(record.confidence)) {
    pushIssue(issues, {
      code: 'invalid_confidence',
      severity: 'error',
      detail: `Record ${id || '(unknown)'} confidence must be a finite number between 0 and 1.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  return freezeValidationResult(issues)
}
