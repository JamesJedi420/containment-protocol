/**
 * SPE-3074 slice 1: monitoring baseline and drift evaluation registry.
 *
 * Pure deterministic contract for establishing operational observation baselines
 * and evaluating later readings against them. Consumes existing sensing,
 * calibration, confounder, and provenance authorities; emits stable drift and
 * recalibration reason codes without owning alerts or physical degradation.
 */

// ---------------------------------------------------------------------------
// Identifiers and unions
// ---------------------------------------------------------------------------

export type MonitoringBaselineId = string

export type DriftBand =
  | 'within_baseline'
  | 'minor_drift'
  | 'material_drift'
  | 'critical_departure'
  | 'baseline_stale'
  | 'baseline_invalid'

export const DRIFT_BANDS: readonly DriftBand[] = [
  'within_baseline',
  'minor_drift',
  'material_drift',
  'critical_departure',
  'baseline_stale',
  'baseline_invalid',
] as const

export type BaselineFreshness = 'current' | 'aging' | 'stale' | 'expired'

export const BASELINE_FRESHNESS: readonly BaselineFreshness[] = [
  'current',
  'aging',
  'stale',
  'expired',
] as const

export type CalibrationTrust = 'trusted' | 'degraded' | 'untrusted' | 'invalid'

export const CALIBRATION_TRUST: readonly CalibrationTrust[] = [
  'trusted',
  'degraded',
  'untrusted',
  'invalid',
] as const

export type ConfounderAttribution =
  | 'none'
  | 'environmental'
  | 'operational'
  | 'sensor_contamination'
  | 'knowledge_decay'

export const CONFOUNDER_ATTRIBUTIONS: readonly ConfounderAttribution[] = [
  'none',
  'environmental',
  'operational',
  'sensor_contamination',
  'knowledge_decay',
] as const

// ---------------------------------------------------------------------------
// Thresholds
// ---------------------------------------------------------------------------

/** Absolute deviation (percent of baseline) at or above which drift is material. */
export const MATERIAL_DRIFT_THRESHOLD = 15 as const

/** Absolute deviation (percent) at or above which departure is critical. */
export const CRITICAL_DEPARTURE_THRESHOLD = 40 as const

/** Repeated consecutive deviations that escalate minor to material. */
export const REPEATED_DEVIATION_ESCALATION = 3 as const

/** Maximum age in observation windows before a baseline is stale. */
export const STALE_WINDOW_THRESHOLD = 10 as const

export const MAX_BASELINE_VALUE = 1_000_000 as const

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

export interface MonitoringBaselineRecord {
  readonly id: MonitoringBaselineId
  readonly label: string
  /** Opaque target / surface / channel reference owned by sensing systems. */
  readonly targetRef: string
  readonly channelRef: string
  /** Established numeric baseline value. */
  readonly baselineValue: number
  readonly unit: string
  readonly establishedAtWindow: number
  readonly freshness: BaselineFreshness
  readonly calibrationTrust: CalibrationTrust
  readonly provenanceRef?: string
  readonly history: readonly MonitoringBaselineHistoryEntry[]
  readonly summary?: string
}

export interface MonitoringBaselineHistoryEntry {
  readonly supersededAtWindow: number
  readonly previousValue: number
  readonly reason: string
  readonly provenanceRef?: string
}

export interface ObservationReading {
  readonly targetRef: string
  readonly channelRef: string
  readonly value: number
  readonly observationWindow: number
  readonly confounderAttribution?: ConfounderAttribution
  readonly calibrationTrustOverride?: CalibrationTrust
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export type MonitoringBaselineValidationCode =
  | 'missing_id'
  | 'missing_label'
  | 'missing_target_ref'
  | 'missing_channel_ref'
  | 'invalid_baseline_value'
  | 'invalid_freshness'
  | 'invalid_calibration_trust'
  | 'invalid_history'
  | 'franchise_token_in_id'
  | 'franchise_token_in_label'

export interface MonitoringBaselineValidationIssue {
  readonly code: MonitoringBaselineValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
  readonly relatedIds?: readonly string[]
}

export interface MonitoringBaselineValidationResult {
  readonly valid: boolean
  readonly issues: readonly MonitoringBaselineValidationIssue[]
}

// ---------------------------------------------------------------------------
// Drift evaluation result
// ---------------------------------------------------------------------------

export interface DriftEvaluation {
  readonly baselineId: MonitoringBaselineId
  readonly band: DriftBand
  readonly absoluteDeviation: number
  readonly percentDeviation: number
  readonly repeatedDeviationCount: number
  readonly confounderAttribution: ConfounderAttribution
  readonly reasonCode: string
  readonly requiresRecalibration: boolean
  readonly isStale: boolean
  readonly isInvalid: boolean
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const DRIFT_SET = new Set<string>(DRIFT_BANDS)
const FRESHNESS_SET = new Set<string>(BASELINE_FRESHNESS)
const TRUST_SET = new Set<string>(CALIBRATION_TRUST)
const CONFOUNDER_SET = new Set<string>(CONFOUNDER_ATTRIBUTIONS)

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isSafeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function validateMonitoringBaselineRecord(
  record: MonitoringBaselineRecord
): MonitoringBaselineValidationResult {
  const issues: MonitoringBaselineValidationIssue[] = []
  const id = normalizeToken(record.id)
  const label = normalizeToken(record.label)
  const targetRef = normalizeToken(record.targetRef)
  const channelRef = normalizeToken(record.channelRef)

  if (id.length === 0) {
    issues.push({
      code: 'missing_id',
      detail: 'Monitoring baseline requires a nonempty id.',
      severity: 'error',
    })
  }

  if (label.length === 0) {
    issues.push({
      code: 'missing_label',
      detail: `Monitoring baseline ${id || '(unknown)'} requires a nonempty label.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (targetRef.length === 0) {
    issues.push({
      code: 'missing_target_ref',
      detail: `Monitoring baseline ${id || '(unknown)'} requires a nonempty targetRef.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (channelRef.length === 0) {
    issues.push({
      code: 'missing_channel_ref',
      detail: `Monitoring baseline ${id || '(unknown)'} requires a nonempty channelRef.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isSafeNumber(record.baselineValue) || record.baselineValue < 0 || record.baselineValue > MAX_BASELINE_VALUE) {
    issues.push({
      code: 'invalid_baseline_value',
      detail: `Monitoring baseline ${id || '(unknown)'} baselineValue must be a finite number 0–${MAX_BASELINE_VALUE}.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!FRESHNESS_SET.has(record.freshness)) {
    issues.push({
      code: 'invalid_freshness',
      detail: `Monitoring baseline ${id || '(unknown)'} has invalid freshness.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!TRUST_SET.has(record.calibrationTrust)) {
    issues.push({
      code: 'invalid_calibration_trust',
      detail: `Monitoring baseline ${id || '(unknown)'} has invalid calibrationTrust.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!Array.isArray(record.history)) {
    issues.push({
      code: 'invalid_history',
      detail: `Monitoring baseline ${id || '(unknown)'} history must be an array.`,
      severity: 'error',
      relatedIds: id ? [id] : undefined,
    })
  }

  return {
    valid: issues.length === 0,
    issues,
  }
}

/**
 * Evaluate a later observation against an established baseline.
 * Deterministic; does not mutate the baseline.
 */
export function evaluateDrift(
  baseline: MonitoringBaselineRecord,
  reading: ObservationReading,
  repeatedDeviationCount = 0
): DriftEvaluation {
  const validation = validateMonitoringBaselineRecord(baseline)
  if (!validation.valid) {
    return {
      baselineId: baseline.id,
      band: 'baseline_invalid',
      absoluteDeviation: 0,
      percentDeviation: 0,
      repeatedDeviationCount,
      confounderAttribution: reading.confounderAttribution ?? 'none',
      reasonCode: 'baseline_invalid',
      requiresRecalibration: true,
      isStale: false,
      isInvalid: true,
    }
  }

  const trust = reading.calibrationTrustOverride ?? baseline.calibrationTrust
  if (trust === 'invalid' || trust === 'untrusted') {
    return {
      baselineId: baseline.id,
      band: 'baseline_invalid',
      absoluteDeviation: 0,
      percentDeviation: 0,
      repeatedDeviationCount,
      confounderAttribution: reading.confounderAttribution ?? 'none',
      reasonCode: 'calibration_untrusted',
      requiresRecalibration: true,
      isStale: false,
      isInvalid: true,
    }
  }

  const windowAge = reading.observationWindow - baseline.establishedAtWindow
  const isStale = baseline.freshness === 'stale' || baseline.freshness === 'expired' || windowAge > STALE_WINDOW_THRESHOLD

  if (isStale) {
    return {
      baselineId: baseline.id,
      band: 'baseline_stale',
      absoluteDeviation: 0,
      percentDeviation: 0,
      repeatedDeviationCount,
      confounderAttribution: reading.confounderAttribution ?? 'none',
      reasonCode: 'baseline_stale',
      requiresRecalibration: true,
      isStale: true,
      isInvalid: false,
    }
  }

  const absoluteDeviation = Math.abs(reading.value - baseline.baselineValue)
  const percentDeviation = baseline.baselineValue === 0 ? 0 : (absoluteDeviation / baseline.baselineValue) * 100

  const confounder = reading.confounderAttribution ?? 'none'
  if (confounder !== 'none' && CONFOUNDER_SET.has(confounder)) {
    return {
      baselineId: baseline.id,
      band: 'within_baseline',
      absoluteDeviation,
      percentDeviation,
      repeatedDeviationCount,
      confounderAttribution: confounder,
      reasonCode: `confounder_${confounder}`,
      requiresRecalibration: false,
      isStale: false,
      isInvalid: false,
    }
  }

  let band: DriftBand = 'within_baseline'
  let reasonCode = 'within_baseline'

  if (percentDeviation >= CRITICAL_DEPARTURE_THRESHOLD) {
    band = 'critical_departure'
    reasonCode = 'critical_departure'
  } else if (percentDeviation >= MATERIAL_DRIFT_THRESHOLD || repeatedDeviationCount >= REPEATED_DEVIATION_ESCALATION) {
    band = 'material_drift'
    reasonCode = repeatedDeviationCount >= REPEATED_DEVIATION_ESCALATION ? 'repeated_deviation' : 'material_drift'
  } else if (percentDeviation > 0) {
    band = 'minor_drift'
    reasonCode = 'minor_drift'
  }

  return {
    baselineId: baseline.id,
    band,
    absoluteDeviation,
    percentDeviation,
    repeatedDeviationCount,
    confounderAttribution: confounder,
    reasonCode,
    requiresRecalibration: band === 'critical_departure' || band === 'material_drift',
    isStale: false,
    isInvalid: false,
  }
}

/**
 * Project a stable summary for downstream consumers (alerts, explanation).
 */
export function projectBaselineDrift(
  baseline: MonitoringBaselineRecord,
  evaluation: DriftEvaluation
): {
  readonly baselineId: string
  readonly targetRef: string
  readonly band: DriftBand
  readonly reasonCode: string
  readonly requiresRecalibration: boolean
  readonly historyCount: number
} {
  return {
    baselineId: baseline.id,
    targetRef: baseline.targetRef,
    band: evaluation.band,
    reasonCode: evaluation.reasonCode,
    requiresRecalibration: evaluation.requiresRecalibration,
    historyCount: baseline.history.length,
  }
}
