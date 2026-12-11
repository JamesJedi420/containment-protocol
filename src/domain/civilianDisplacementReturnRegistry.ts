/**
 * SPE-3152 slice 1: pure civilian displacement return and reintegration disposition registry.
 *
 * Bounded population-scale transition states from emergency displacement into explicit
 * return, durable relocation, continued containment, or unresolved dispositions.
 * Does not implement evacuation logistics, hazard truth, individual custody, or demographic simulation.
 * No GameState persistence in this slice.
 */

export const CIVILIAN_DISPOSITIONS = [
  'displaced',
  'temporary_housing',
  'return_pending',
  'returned',
  'durably_relocated',
  'continued_containment',
  'unresolved',
] as const
export type CivilianDisposition = (typeof CIVILIAN_DISPOSITIONS)[number]

export const RETURN_PREREQUISITE_REASONS = [
  'destination_accessible',
  'destination_inaccessible',
  'hazard_cleared',
  'hazard_unresolved',
  'quarantine_lifted',
  'quarantine_active',
  'transport_available',
  'transport_unavailable',
  'protective_order_lifted',
  'protective_order_active',
  'none',
] as const
export type ReturnPrerequisiteReason = (typeof RETURN_PREREQUISITE_REASONS)[number]

export interface CivilianCohortDispositionRecord {
  readonly id: string
  readonly cohortRef: string
  readonly currentDisposition: CivilianDisposition
  readonly destinationRef?: string
  readonly lastTransitionReason: ReturnPrerequisiteReason
  readonly provenanceRef: string
}

export interface DispositionValidationIssue {
  readonly code: string
  readonly field: string
}

export interface DispositionValidationResult {
  readonly valid: boolean
  readonly issues: readonly DispositionValidationIssue[]
}

const DISPOSITION_SET: ReadonlySet<string> = new Set(CIVILIAN_DISPOSITIONS)
const REASON_SET: ReadonlySet<string> = new Set(RETURN_PREREQUISITE_REASONS)
const COHORT_ID = /^cohort:[a-z0-9]+(?:-[a-z0-9]+)*$/
const RECORD_ID = /^disposition-record:[a-z0-9]+(?:-[a-z0-9]+)*$/
const REF_TOKEN = /^[a-z][a-z0-9]*(?::[a-z0-9]+(?:-[a-z0-9]+)*)+$/

function token(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function issuesResult(issues: DispositionValidationIssue[]): DispositionValidationResult {
  return Object.freeze({
    valid: issues.length === 0,
    issues: Object.freeze(issues.map((i) => Object.freeze({ ...i }))),
  })
}

export function validateCivilianDispositionRecord(input: unknown): DispositionValidationResult {
  const issues: DispositionValidationIssue[] = []
  if (!isPlainRecord(input)) {
    return issuesResult([{ code: 'invalid_record', field: 'record' }])
  }
  const id = token(input.id)
  if (!RECORD_ID.test(id)) issues.push({ code: 'invalid_record_id', field: 'id' })
  const cohortRef = token(input.cohortRef)
  if (!COHORT_ID.test(cohortRef)) issues.push({ code: 'invalid_cohort_ref', field: 'cohortRef' })
  const disposition = token(input.currentDisposition)
  if (!DISPOSITION_SET.has(disposition))
    issues.push({ code: 'unknown_disposition', field: 'currentDisposition' })
  const reason = token(input.lastTransitionReason)
  if (!REASON_SET.has(reason))
    issues.push({ code: 'unknown_reason', field: 'lastTransitionReason' })
  const provenance = token(input.provenanceRef)
  if (!REF_TOKEN.test(provenance))
    issues.push({ code: 'invalid_provenance_ref', field: 'provenanceRef' })
  if (input.destinationRef !== undefined && !REF_TOKEN.test(token(input.destinationRef))) {
    issues.push({ code: 'invalid_destination_ref', field: 'destinationRef' })
  }
  // Terminal dispositions require a destination or explicit none for unresolved
  if (
    (disposition === 'returned' || disposition === 'durably_relocated') &&
    !input.destinationRef
  ) {
    issues.push({ code: 'missing_destination_for_return', field: 'destinationRef' })
  }
  return issuesResult(issues)
}

/**
 * Pure evaluator: given current disposition and a prerequisite reason, propose next disposition.
 * Does not mutate; returns a new record shape or blocked reason. Idempotent for same inputs.
 */
export function evaluateDispositionTransition(
  record: CivilianCohortDispositionRecord,
  prerequisite: ReturnPrerequisiteReason,
): { nextDisposition: CivilianDisposition; reason: ReturnPrerequisiteReason; blocked: boolean } {
  if (record.currentDisposition === 'returned' || record.currentDisposition === 'durably_relocated') {
    return { nextDisposition: record.currentDisposition, reason: 'none', blocked: false }
  }
  if (
    prerequisite === 'hazard_unresolved' ||
    prerequisite === 'quarantine_active' ||
    prerequisite === 'destination_inaccessible' ||
    prerequisite === 'transport_unavailable' ||
    prerequisite === 'protective_order_active'
  ) {
    const next: CivilianDisposition =
      record.currentDisposition === 'temporary_housing' ? 'temporary_housing' : 'displaced'
    return { nextDisposition: next, reason: prerequisite, blocked: true }
  }
  if (
    prerequisite === 'hazard_cleared' &&
    (record.currentDisposition === 'displaced' || record.currentDisposition === 'temporary_housing')
  ) {
    return { nextDisposition: 'return_pending', reason: prerequisite, blocked: false }
  }
  if (prerequisite === 'destination_accessible' && record.currentDisposition === 'return_pending') {
    return { nextDisposition: 'returned', reason: prerequisite, blocked: false }
  }
  if (prerequisite === 'none' && record.currentDisposition === 'return_pending') {
    return { nextDisposition: 'durably_relocated', reason: 'none', blocked: false }
  }
  return {
    nextDisposition: record.currentDisposition,
    reason: prerequisite,
    blocked: true,
  }
}

export const CIVILIAN_DISPOSITION_FIXTURE: readonly CivilianCohortDispositionRecord[] = Object.freeze([
  Object.freeze({
    id: 'disposition-record:evac-alpha-cohort-a',
    cohortRef: 'cohort:evac-alpha-a',
    currentDisposition: 'temporary_housing',
    destinationRef: 'site:shelter-beta',
    lastTransitionReason: 'none',
    provenanceRef: 'event:evac-alpha-complete',
  }),
  Object.freeze({
    id: 'disposition-record:evac-alpha-cohort-b',
    cohortRef: 'cohort:evac-alpha-b',
    currentDisposition: 'displaced',
    lastTransitionReason: 'hazard_unresolved',
    provenanceRef: 'event:evac-alpha-complete',
  }),
])
