/**
 * SPE-1118 slice 1: autonomous propagation ratio registry.
 *
 * Pure deterministic metric comparing externally seeded additions against
 * internally generated additions over a bounded window. Distinct from full
 * epidemiology, infection simulation, or live hazard runtime.
 */

// ---------------------------------------------------------------------------
// Identifiers and unions
// ---------------------------------------------------------------------------

export type PropagationFamilyId = string
export type AutonomyBand = 'externally_sustained' | 'mixed_autonomy' | 'self_sustaining'

export const AUTONOMY_BANDS: readonly AutonomyBand[] = [
  'externally_sustained',
  'mixed_autonomy',
  'self_sustaining',
] as const

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

export interface PropagationAddition {
  readonly tick: number
  readonly externallySeeded: number
  readonly internallyGenerated: number
}

export interface AutonomousPropagationRecord {
  readonly id: PropagationFamilyId
  readonly familyLabel: string
  readonly windowSize: number
  readonly additions: readonly PropagationAddition[]
  readonly externallySustainedThreshold: number
  readonly selfSustainingThreshold: number
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export type PropagationValidationCode =
  | 'missing_id'
  | 'invalid_window'
  | 'invalid_thresholds'
  | 'negative_addition'
  | 'empty_additions'

export interface PropagationValidationIssue {
  readonly code: PropagationValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
}

export interface PropagationValidationResult {
  readonly valid: boolean
  readonly issues: readonly PropagationValidationIssue[]
}

export function validatePropagationRecord(record: AutonomousPropagationRecord): PropagationValidationResult {
  const issues: PropagationValidationIssue[] = []
  if (!record.id?.trim()) {
    issues.push({ code: 'missing_id', detail: 'Propagation record requires id.', severity: 'error' })
  }
  if (!record.windowSize || record.windowSize < 1) {
    issues.push({ code: 'invalid_window', detail: 'Window size must be positive.', severity: 'error' })
  }
  if (record.externallySustainedThreshold >= record.selfSustainingThreshold) {
    issues.push({ code: 'invalid_thresholds', detail: 'Externally sustained threshold must be below self-sustaining threshold.', severity: 'error' })
  }
  if (!record.additions?.length) {
    issues.push({ code: 'empty_additions', detail: 'Propagation record requires addition history.', severity: 'warning' })
  }
  for (const add of record.additions ?? []) {
    if (add.externallySeeded < 0 || add.internallyGenerated < 0) {
      issues.push({ code: 'negative_addition', detail: `Negative addition at tick ${add.tick}.`, severity: 'error' })
    }
  }
  return { valid: issues.filter(i => i.severity === 'error').length === 0, issues }
}

// ---------------------------------------------------------------------------
// Ratio computation
// ---------------------------------------------------------------------------

export interface PropagationRatioResult {
  readonly seededShare: number
  readonly selfProducedShare: number
  readonly band: AutonomyBand
  readonly totalAdditions: number
}

export function computePropagationRatio(record: AutonomousPropagationRecord): PropagationRatioResult {
  const recent = record.additions.slice(-record.windowSize)
  const seeded = recent.reduce((s, a) => s + a.externallySeeded, 0)
  const self = recent.reduce((s, a) => s + a.internallyGenerated, 0)
  const total = seeded + self
  if (total === 0) {
    return { seededShare: 0, selfProducedShare: 0, band: 'externally_sustained', totalAdditions: 0 }
  }
  const seededShare = seeded / total
  const selfProducedShare = self / total
  let band: AutonomyBand = 'mixed_autonomy'
  if (seededShare >= record.externallySustainedThreshold) band = 'externally_sustained'
  else if (selfProducedShare >= record.selfSustainingThreshold) band = 'self_sustaining'
  return { seededShare, selfProducedShare, band, totalAdditions: total }
}

// ---------------------------------------------------------------------------
// Projection
// ---------------------------------------------------------------------------

export interface PropagationProjection {
  readonly familyId: PropagationFamilyId
  readonly band: AutonomyBand
  readonly seededShare: number
  readonly selfProducedShare: number
  readonly historyLength: number
}

export function projectPropagation(record: AutonomousPropagationRecord): PropagationProjection {
  const ratio = computePropagationRatio(record)
  return {
    familyId: record.id,
    band: ratio.band,
    seededShare: ratio.seededShare,
    selfProducedShare: ratio.selfProducedShare,
    historyLength: record.additions.length,
  }
}
