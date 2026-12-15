/**
 * SPE-2124 slice 1: unknown acquisition record registry.
 *
 * Pure deterministic registry for entity records with unknown acquisition
 * history, explicit negative facts, and rediscovery loops. Distinct from
 * parent SPE-2108 self-censoring information engine.
 */

export type UnknownAcquisitionRecordId = string

export type AcquisitionState = 'unknown' | 'negative_fact' | 'rediscovered'

export const ACQUISITION_STATES: readonly AcquisitionState[] = [
  'unknown',
  'negative_fact',
  'rediscovered',
] as const

export interface NegativeFact {
  readonly predicate: string
  readonly scope?: string
}

export interface RediscoveryLoop {
  readonly loopCount: number
  readonly lastAlarmWeek?: number
  readonly forgottenWarningRefs?: readonly string[]
}

export interface UnknownAcquisitionRecord {
  readonly id: UnknownAcquisitionRecordId
  readonly label: string
  readonly acquisitionState: AcquisitionState
  readonly negativeFacts?: readonly NegativeFact[]
  readonly rediscoveryLoop?: RediscoveryLoop
  readonly entityRef?: string
  readonly notes?: string
}

export type UnknownAcquisitionValidationCode =
  | 'missing_id'
  | 'missing_label'
  | 'invalid_acquisition_state'
  | 'invalid_negative_fact_predicate'
  | 'negative_facts_without_entity_ref'
  | 'rediscovery_loop_missing_loop_count'
  | 'invalid_rediscovery_loop_count'
  | 'rediscovery_loop_zero_with_alarm_ref'
  | 'franchise_token_in_field'

export interface UnknownAcquisitionValidationIssue {
  readonly code: UnknownAcquisitionValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
  readonly relatedIds?: readonly string[]
}

export interface UnknownAcquisitionValidationResult {
  readonly valid: boolean
  readonly issues: readonly UnknownAcquisitionValidationIssue[]
}

const ACQUISITION_STATE_SET = new Set<string>(ACQUISITION_STATES)

export const FRANCHISE_TOKEN_PATTERN =
  /\b(scp|mtf|foundation|goc|gru|uiu|chaos insurgency)\b/i

function normalizeToken(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function asNegativeFacts(value: unknown): readonly NegativeFact[] {
  return Array.isArray(value) ? value : []
}

function pushIssue(
  issues: UnknownAcquisitionValidationIssue[],
  issue: UnknownAcquisitionValidationIssue
) {
  issues.push(issue)
}

function sortValidationIssues(issues: UnknownAcquisitionValidationIssue[]) {
  return [...issues].sort((left, right) => left.code.localeCompare(right.code) || left.detail.localeCompare(right.detail))
}

function isValidLoopCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value === Math.trunc(value)
}

function containsFranchiseToken(value: string): boolean {
  const token = normalizeToken(value)
  return token.length > 0 && FRANCHISE_TOKEN_PATTERN.test(token)
}

function freezeValidationResult(
  issues: UnknownAcquisitionValidationIssue[]
): UnknownAcquisitionValidationResult {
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

export function isAcquisitionState(value: string): value is AcquisitionState {
  return ACQUISITION_STATE_SET.has(value)
}

export function validateUnknownAcquisitionRecord(
  record: UnknownAcquisitionRecord
): UnknownAcquisitionValidationResult {
  const issues: UnknownAcquisitionValidationIssue[] = []
  const id = normalizeToken(record.id)
  const label = normalizeToken(record.label)

  if (!id) {
    pushIssue(issues, {
      code: 'missing_id',
      severity: 'error',
      detail: 'Unknown acquisition record is missing id.',
    })
  }

  if (!label) {
    pushIssue(issues, {
      code: 'missing_label',
      severity: 'error',
      detail: 'Unknown acquisition record is missing label.',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isAcquisitionState(record.acquisitionState)) {
    pushIssue(issues, {
      code: 'invalid_acquisition_state',
      severity: 'error',
      detail: `Unknown acquisition record ${id || '(unknown)'} has invalid acquisitionState ${String(record.acquisitionState)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  for (const field of [id, label, record.entityRef ?? '', record.notes ?? '']) {
    if (containsFranchiseToken(field)) {
      pushIssue(issues, {
        code: 'franchise_token_in_field',
        severity: 'error',
        detail: `Unknown acquisition record ${id || '(unknown)'} contains a franchise or source-literal token.`,
        relatedIds: id ? [id] : undefined,
      })
    }
  }

  const negativeFacts = asNegativeFacts(record.negativeFacts)
  for (const fact of negativeFacts) {
    if (!fact || typeof fact !== 'object' || !normalizeToken(fact.predicate)) {
      pushIssue(issues, {
        code: 'invalid_negative_fact_predicate',
        severity: 'error',
        detail: `Unknown acquisition record ${id || '(unknown)'} negativeFacts requires predicate.`,
        relatedIds: id ? [id] : undefined,
      })
    } else if (containsFranchiseToken(fact.predicate) || containsFranchiseToken(fact.scope ?? '')) {
      pushIssue(issues, {
        code: 'franchise_token_in_field',
        severity: 'error',
        detail: `Unknown acquisition record ${id || '(unknown)'} negativeFacts contains a franchise or source-literal token.`,
        relatedIds: id ? [id] : undefined,
      })
    }
  }

  if (negativeFacts.length > 0 && !normalizeToken(record.entityRef ?? '')) {
    pushIssue(issues, {
      code: 'negative_facts_without_entity_ref',
      severity: 'warning',
      detail: `Unknown acquisition record ${id || '(unknown)'} declares negativeFacts without entityRef.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  const loop = record.rediscoveryLoop
  if (loop !== undefined) {
    if (loop === null || typeof loop !== 'object' || !Object.prototype.hasOwnProperty.call(loop, 'loopCount')) {
      pushIssue(issues, {
        code: 'rediscovery_loop_missing_loop_count',
        severity: 'error',
        detail: `Unknown acquisition record ${id || '(unknown)'} rediscoveryLoop requires loopCount.`,
        relatedIds: id ? [id] : undefined,
      })
    } else if (!isValidLoopCount(loop.loopCount)) {
      pushIssue(issues, {
        code: 'invalid_rediscovery_loop_count',
        severity: 'error',
        detail: `Unknown acquisition record ${id || '(unknown)'} rediscoveryLoop loopCount must be a non-negative integer.`,
        relatedIds: id ? [id] : undefined,
      })
    } else if (
      loop.loopCount === 0 &&
      (typeof loop.lastAlarmWeek === 'number' || (loop.forgottenWarningRefs ?? []).some((ref) => normalizeToken(ref)))
    ) {
      pushIssue(issues, {
        code: 'rediscovery_loop_zero_with_alarm_ref',
        severity: 'error',
        detail: `Unknown acquisition record ${id || '(unknown)'} rediscoveryLoop loopCount 0 conflicts with alarm or warning refs.`,
        relatedIds: id ? [id] : undefined,
      })
    }
  }

  return freezeValidationResult(issues)
}

export function normalizeUnknownAcquisitionRecord(
  record: UnknownAcquisitionRecord
): UnknownAcquisitionRecord {
  const id = normalizeToken(record.id)
  const label = normalizeToken(record.label)
  const entityRef = normalizeToken(record.entityRef ?? '') || undefined
  const notes = normalizeToken(record.notes ?? '') || undefined

  const negativeFacts = asNegativeFacts(record.negativeFacts)
    .map((fact) => {
      const predicate = normalizeToken(fact?.predicate)
      const scope = normalizeToken(fact?.scope ?? '')
      if (!predicate) return null
      return Object.freeze({
        predicate,
        ...(scope ? { scope } : {}),
      })
    })
    .filter((fact): fact is NegativeFact => fact !== null)
    .sort((left, right) => left.predicate.localeCompare(right.predicate))

  const loop = record.rediscoveryLoop
  const rediscoveryLoop =
    loop && typeof loop === 'object' && isValidLoopCount(loop.loopCount)
      ? Object.freeze({
          loopCount: loop.loopCount,
          ...(typeof loop.lastAlarmWeek === 'number' && Number.isFinite(loop.lastAlarmWeek)
            ? { lastAlarmWeek: Math.trunc(loop.lastAlarmWeek) }
            : {}),
          ...(loop.forgottenWarningRefs
            ? {
                forgottenWarningRefs: Object.freeze(
                  [...loop.forgottenWarningRefs]
                    .map(normalizeToken)
                    .filter(Boolean)
                    .sort((left, right) => left.localeCompare(right))
                ),
              }
            : {}),
        })
      : undefined

  return Object.freeze({
    id,
    label,
    acquisitionState: isAcquisitionState(record.acquisitionState) ? record.acquisitionState : 'unknown',
    ...(negativeFacts.length > 0 ? { negativeFacts: Object.freeze(negativeFacts) } : {}),
    ...(rediscoveryLoop ? { rediscoveryLoop } : {}),
    ...(entityRef ? { entityRef } : {}),
    ...(notes ? { notes } : {}),
  })
}

export interface UnknownAcquisitionLookupResult {
  readonly status: 'found' | 'unknown' | 'ambiguous' | 'invalid'
  readonly record?: UnknownAcquisitionRecord
  readonly candidates?: readonly UnknownAcquisitionRecordId[]
}

export function lookupUnknownAcquisitionRecord(
  records: readonly UnknownAcquisitionRecord[],
  id: string
): UnknownAcquisitionLookupResult {
  const query = normalizeToken(id)
  if (!query) {
    return Object.freeze({ status: 'invalid' as const })
  }

  const matches = records.filter((record) => normalizeToken(record.id) === query)

  if (matches.length === 0) {
    return Object.freeze({ status: 'unknown' as const })
  }

  if (matches.length > 1) {
    return Object.freeze({
      status: 'ambiguous' as const,
      candidates: Object.freeze(matches.map((record) => normalizeToken(record.id)).sort()),
    })
  }

  const record = matches[0]
  const validation = validateUnknownAcquisitionRecord(record)
  if (!validation.valid) {
    return Object.freeze({ status: 'invalid' as const })
  }

  return Object.freeze({
    status: 'found' as const,
    record: normalizeUnknownAcquisitionRecord(record),
  })
}
