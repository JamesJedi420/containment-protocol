/**
 * SPE-888 — temporal evidence registry (slice 1).
 *
 * Pure deterministic registry for missing-time windows, stopped/repeated
 * timestamps, precursor instrument anomalies, and returned-subject intake
 * gaps. Does not implement time travel, GameState persistence, or UI.
 */

export type TemporalEvidenceKind =
  | 'missing_time_window'
  | 'hidden_execution_window'
  | 'timestamp_gap'
  | 'device_drift'
  | 'precursor_instrument'
  | 'repeated_timestamp_signature'
  | 'returned_subject_intake'
  | 'substantiation_gap'

export const TEMPORAL_EVIDENCE_KINDS: readonly TemporalEvidenceKind[] = [
  'missing_time_window',
  'hidden_execution_window',
  'timestamp_gap',
  'device_drift',
  'precursor_instrument',
  'repeated_timestamp_signature',
  'returned_subject_intake',
  'substantiation_gap',
] as const

export type TemporalEvidenceConfidence = 'high' | 'medium' | 'low' | 'unsubstantiated'

export const TEMPORAL_EVIDENCE_CONFIDENCES: readonly TemporalEvidenceConfidence[] = [
  'high',
  'medium',
  'low',
  'unsubstantiated',
] as const

export interface TemporalEvidenceRecord {
  readonly id: string
  readonly kind: TemporalEvidenceKind
  readonly label: string
  readonly sceneRef?: string
  readonly deviceRefs?: readonly string[]
  readonly subjectRef?: string
  readonly observedWeek: number
  readonly discrepancyHours?: number
  readonly confidence: TemporalEvidenceConfidence
  readonly precursor?: boolean
  readonly recoverableTrace?: string
  readonly institutionalAdmissible?: boolean
  readonly relatedIds?: readonly string[]
}

export type TemporalEvidenceValidationCode =
  | 'missing_id'
  | 'missing_label'
  | 'invalid_kind'
  | 'invalid_confidence'
  | 'invalid_week'
  | 'invalid_discrepancy'
  | 'missing_device_refs_for_signature'
  | 'missing_subject_for_intake'
  | 'precursor_without_instrument_kind'
  | 'unsubstantiated_marked_admissible'

export interface TemporalEvidenceValidationIssue {
  readonly code: TemporalEvidenceValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
  readonly relatedIds?: readonly string[]
}

export interface TemporalEvidenceValidationResult {
  readonly valid: boolean
  readonly issues: readonly TemporalEvidenceValidationIssue[]
}

const KIND_SET = new Set<string>(TEMPORAL_EVIDENCE_KINDS)
const CONFIDENCE_SET = new Set<string>(TEMPORAL_EVIDENCE_CONFIDENCES)

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isFiniteNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value === Math.trunc(value)
  )
}

function pushIssue(
  issues: TemporalEvidenceValidationIssue[],
  issue: TemporalEvidenceValidationIssue
): void {
  issues.push(issue)
}

function sortIssues(issues: TemporalEvidenceValidationIssue[]): TemporalEvidenceValidationIssue[] {
  return [...issues].sort((a, b) => {
    const c = a.code.localeCompare(b.code)
    if (c !== 0) return c
    const s = a.severity.localeCompare(b.severity)
    if (s !== 0) return s
    return a.detail.localeCompare(b.detail)
  })
}

function freezeResult(issues: TemporalEvidenceValidationIssue[]): TemporalEvidenceValidationResult {
  const sorted = sortIssues(issues)
  const hasError = sorted.some((i) => i.severity === 'error')
  return Object.freeze({
    valid: !hasError,
    issues: Object.freeze(
      sorted.map((i) =>
        Object.freeze({
          ...i,
          ...(i.relatedIds ? { relatedIds: Object.freeze([...i.relatedIds]) } : {}),
        })
      )
    ),
  })
}

export function isTemporalEvidenceKind(value: string): value is TemporalEvidenceKind {
  return KIND_SET.has(value)
}

export function isTemporalEvidenceConfidence(value: string): value is TemporalEvidenceConfidence {
  return CONFIDENCE_SET.has(value)
}

export function validateTemporalEvidenceRecord(
  record: TemporalEvidenceRecord
): TemporalEvidenceValidationResult {
  const issues: TemporalEvidenceValidationIssue[] = []
  const id = normalizeToken(record.id)
  const label = normalizeToken(record.label)

  if (!id) {
    pushIssue(issues, {
      code: 'missing_id',
      severity: 'error',
      detail: 'Temporal evidence record is missing id.',
    })
  }

  if (!label) {
    pushIssue(issues, {
      code: 'missing_label',
      severity: 'error',
      detail: 'Temporal evidence record is missing label.',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isTemporalEvidenceKind(record.kind)) {
    pushIssue(issues, {
      code: 'invalid_kind',
      severity: 'error',
      detail: `Temporal evidence ${id || '(unknown)'} has invalid kind ${String(record.kind)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isTemporalEvidenceConfidence(record.confidence)) {
    pushIssue(issues, {
      code: 'invalid_confidence',
      severity: 'error',
      detail: `Temporal evidence ${id || '(unknown)'} has invalid confidence ${String(record.confidence)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isFiniteNonNegativeInteger(record.observedWeek)) {
    pushIssue(issues, {
      code: 'invalid_week',
      severity: 'error',
      detail: `Temporal evidence ${id || '(unknown)'} observedWeek must be a non-negative integer.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (
    record.discrepancyHours !== undefined &&
    (typeof record.discrepancyHours !== 'number' ||
      !Number.isFinite(record.discrepancyHours) ||
      record.discrepancyHours < 0)
  ) {
    pushIssue(issues, {
      code: 'invalid_discrepancy',
      severity: 'error',
      detail: `Temporal evidence ${id || '(unknown)'} discrepancyHours must be a finite non-negative number.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (
    record.kind === 'repeated_timestamp_signature' &&
    (!record.deviceRefs || record.deviceRefs.length < 2)
  ) {
    pushIssue(issues, {
      code: 'missing_device_refs_for_signature',
      severity: 'error',
      detail: `Temporal evidence ${id || '(unknown)'} repeated_timestamp_signature requires at least two deviceRefs.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (record.kind === 'returned_subject_intake' && !normalizeToken(record.subjectRef ?? '')) {
    pushIssue(issues, {
      code: 'missing_subject_for_intake',
      severity: 'error',
      detail: `Temporal evidence ${id || '(unknown)'} returned_subject_intake requires subjectRef.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (record.precursor === true && record.kind !== 'precursor_instrument') {
    pushIssue(issues, {
      code: 'precursor_without_instrument_kind',
      severity: 'warning',
      detail: `Temporal evidence ${id || '(unknown)'} marks precursor but kind is not precursor_instrument.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (record.confidence === 'unsubstantiated' && record.institutionalAdmissible === true) {
    pushIssue(issues, {
      code: 'unsubstantiated_marked_admissible',
      severity: 'warning',
      detail: `Temporal evidence ${id || '(unknown)'} is unsubstantiated but marked institutionalAdmissible.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  return freezeResult(issues)
}

export function findRepeatedTimestampSignatures(
  records: readonly TemporalEvidenceRecord[]
): readonly TemporalEvidenceRecord[] {
  return Object.freeze(
    records.filter((r) => r.kind === 'repeated_timestamp_signature' && validateTemporalEvidenceRecord(r).valid)
  )
}

export function hasRecoverableTrace(record: TemporalEvidenceRecord): boolean {
  return normalizeToken(record.recoverableTrace ?? '').length > 0
}
