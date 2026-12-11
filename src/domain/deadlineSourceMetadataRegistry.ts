/**
 * SPE-1585 slice 1: deadline source metadata registry.
 *
 * Pure deterministic registry for causal source metadata on contract clocks
 * and time limits. Distinguishes source tagging and source-linked shift
 * behavior from the clock itself.
 */

// ---------------------------------------------------------------------------
// Identifiers and unions
// ---------------------------------------------------------------------------

export type DeadlineSourceId = string

export type DeadlineSourceType =
  | 'social_event'
  | 'arrival'
  | 'season'
  | 'celestial_event'
  | 'construction_progress'
  | 'political_meeting'
  | 'ritual_stage'
  | 'player_triggered_escalation'
  | 'unknown'

export const DEADLINE_SOURCE_TYPES: readonly DeadlineSourceType[] = [
  'social_event',
  'arrival',
  'season',
  'celestial_event',
  'construction_progress',
  'political_meeting',
  'ritual_stage',
  'player_triggered_escalation',
  'unknown',
] as const

export type DeadlineShiftBehavior =
  | 'fixed'
  | 'extends_on_source_delay'
  | 'shortens_on_source_advance'
  | 'resets_on_source_change'
  | 'independent'

export const DEADLINE_SHIFT_BEHAVIORS: readonly DeadlineShiftBehavior[] = [
  'fixed',
  'extends_on_source_delay',
  'shortens_on_source_advance',
  'resets_on_source_change',
  'independent',
] as const

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

export interface DeadlineSourceMetadataRecord {
  readonly id: DeadlineSourceId
  readonly sourceType: DeadlineSourceType
  readonly sourceRef?: string
  readonly explanationTag: string
  readonly shiftBehavior: DeadlineShiftBehavior
  readonly shiftFactor?: number
  readonly notes?: string
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export type DeadlineSourceMetadataValidationCode =
  | 'missing_id'
  | 'missing_source_type'
  | 'invalid_source_type'
  | 'missing_explanation_tag'
  | 'empty_explanation_tag'
  | 'missing_shift_behavior'
  | 'invalid_shift_behavior'
  | 'invalid_shift_factor'
  | 'franchise_token_in_id'
  | 'franchise_token_in_field'

export interface DeadlineSourceMetadataValidationIssue {
  readonly code: DeadlineSourceMetadataValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
  readonly relatedIds?: readonly string[]
}

export interface DeadlineSourceMetadataValidationResult {
  readonly valid: boolean
  readonly issues: readonly DeadlineSourceMetadataValidationIssue[]
}

// ---------------------------------------------------------------------------
// Internal constants
// ---------------------------------------------------------------------------

const DEADLINE_SOURCE_TYPE_SET = new Set<string>(DEADLINE_SOURCE_TYPES)
const DEADLINE_SHIFT_BEHAVIOR_SET = new Set<string>(DEADLINE_SHIFT_BEHAVIORS)

const FRANCHISE_TOKEN_PATTERN =
  /\b(scp|mtf|mobile task force|foundation|goc|gru|uiu|chaos insurgency|goi-|group of interest)\b/i

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function normalizeToken(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function pushIssue(
  issues: DeadlineSourceMetadataValidationIssue[],
  issue: DeadlineSourceMetadataValidationIssue
) {
  issues.push(issue)
}

function sortValidationIssues(issues: DeadlineSourceMetadataValidationIssue[]) {
  return [...issues].sort((left, right) => {
    const codeCompare = left.code.localeCompare(right.code)
    if (codeCompare !== 0) {
      return codeCompare
    }
    return left.detail.localeCompare(right.detail)
  })
}

function freezeValidationResult(
  issues: DeadlineSourceMetadataValidationIssue[]
): DeadlineSourceMetadataValidationResult {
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

function containsFranchiseToken(value: string): boolean {
  return normalizeToken(value).length > 0 && FRANCHISE_TOKEN_PATTERN.test(normalizeToken(value))
}

function isValidShiftFactor(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 10
}

// ---------------------------------------------------------------------------
// Type guards
// ---------------------------------------------------------------------------

export function isDeadlineSourceType(value: string): value is DeadlineSourceType {
  return DEADLINE_SOURCE_TYPE_SET.has(value)
}

export function isDeadlineShiftBehavior(value: string): value is DeadlineShiftBehavior {
  return DEADLINE_SHIFT_BEHAVIOR_SET.has(value)
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function validateDeadlineSourceMetadataRecord(
  record: DeadlineSourceMetadataRecord
): DeadlineSourceMetadataValidationResult {
  const issues: DeadlineSourceMetadataValidationIssue[] = []
  const id = normalizeToken(record.id)
  const explanationTag = normalizeToken(record.explanationTag)

  if (!id) {
    pushIssue(issues, {
      code: 'missing_id',
      severity: 'error',
      detail: 'Deadline source metadata record is missing id.',
    })
  }

  if (!record.sourceType) {
    pushIssue(issues, {
      code: 'missing_source_type',
      severity: 'error',
      detail: `Deadline source metadata record ${id || '(unknown)'} is missing sourceType.`,
      relatedIds: id ? [id] : undefined,
    })
  } else if (!isDeadlineSourceType(record.sourceType)) {
    pushIssue(issues, {
      code: 'invalid_source_type',
      severity: 'error',
      detail: `Deadline source metadata record ${id || '(unknown)'} has invalid sourceType ${String(record.sourceType)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!explanationTag) {
    pushIssue(issues, {
      code: 'empty_explanation_tag',
      severity: 'error',
      detail: `Deadline source metadata record ${id || '(unknown)'} has empty explanationTag.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!record.shiftBehavior) {
    pushIssue(issues, {
      code: 'missing_shift_behavior',
      severity: 'error',
      detail: `Deadline source metadata record ${id || '(unknown)'} is missing shiftBehavior.`,
      relatedIds: id ? [id] : undefined,
    })
  } else if (!isDeadlineShiftBehavior(record.shiftBehavior)) {
    pushIssue(issues, {
      code: 'invalid_shift_behavior',
      severity: 'error',
      detail: `Deadline source metadata record ${id || '(unknown)'} has invalid shiftBehavior ${String(record.shiftBehavior)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (record.shiftFactor !== undefined && !isValidShiftFactor(record.shiftFactor)) {
    pushIssue(issues, {
      code: 'invalid_shift_factor',
      severity: 'error',
      detail: `Deadline source metadata record ${id || '(unknown)'} has invalid shiftFactor.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (containsFranchiseToken(id)) {
    pushIssue(issues, {
      code: 'franchise_token_in_id',
      severity: 'error',
      detail: `Deadline source metadata record id ${id || '(unknown)'} contains a franchise or source-literal token.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  const stringFields = [
    record.sourceRef,
    record.explanationTag,
    record.notes,
  ]
  for (const field of stringFields) {
    if (field && containsFranchiseToken(field)) {
      pushIssue(issues, {
        code: 'franchise_token_in_field',
        severity: 'error',
        detail: `Deadline source metadata record ${id || '(unknown)'} contains a franchise or source-literal token in a string field.`,
        relatedIds: id ? [id] : undefined,
      })
    }
  }

  return freezeValidationResult(issues)
}

/**
 * Produce a compact explanation string based on source type.
 * Different source types yield distinct explanation phrasing.
 */
export function explainDeadlineSource(record: DeadlineSourceMetadataRecord): string {
  const tag = normalizeToken(record.explanationTag) || 'unspecified'
  switch (record.sourceType) {
    case 'social_event':
      return `Deadline tied to social event: ${tag}`
    case 'arrival':
      return `Deadline tied to arrival: ${tag}`
    case 'season':
      return `Deadline tied to season: ${tag}`
    case 'celestial_event':
      return `Deadline tied to celestial event: ${tag}`
    case 'construction_progress':
      return `Deadline tied to construction progress: ${tag}`
    case 'political_meeting':
      return `Deadline tied to political meeting: ${tag}`
    case 'ritual_stage':
      return `Deadline tied to ritual stage: ${tag}`
    case 'player_triggered_escalation':
      return `Deadline tied to player-triggered escalation: ${tag}`
    default:
      return `Deadline source: ${tag}`
  }
}

/**
 * Compute a shifted deadline weeks value based on source shift behavior.
 * Pure; does not mutate input.
 */
export function applySourceShift(
  baseWeeks: number,
  record: DeadlineSourceMetadataRecord,
  sourceDeltaWeeks: number
): number {
  if (!Number.isFinite(baseWeeks) || baseWeeks < 0) {
    return baseWeeks
  }
  const factor = record.shiftFactor ?? 1
  switch (record.shiftBehavior) {
    case 'extends_on_source_delay':
      return baseWeeks + Math.max(0, sourceDeltaWeeks) * factor
    case 'shortens_on_source_advance':
      return Math.max(0, baseWeeks - Math.max(0, sourceDeltaWeeks) * factor)
    case 'resets_on_source_change':
      return sourceDeltaWeeks !== 0 ? baseWeeks : baseWeeks
    case 'independent':
      return baseWeeks
    case 'fixed':
    default:
      return baseWeeks
  }
}
