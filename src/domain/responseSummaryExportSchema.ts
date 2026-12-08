/**
 * SPE-852 slice 1: response summary export schema.
 *
 * Pure deterministic registry for compact executive operational summaries
 * of intervention plans: completed/unfinished actions, partners, authorities,
 * and challenges. Distinct from live plan state and generic reporting notes.
 */

export type ResponseSummaryExportId = string

export type ExecutionPhase =
  | 'planning'
  | 'in_progress'
  | 'partial'
  | 'completed'
  | 'closed'

export const EXECUTION_PHASES: readonly ExecutionPhase[] = [
  'planning',
  'in_progress',
  'partial',
  'completed',
  'closed',
] as const

export interface ActionSummary {
  readonly id: string
  readonly label: string
  readonly status: 'completed' | 'unfinished' | 'blocked' | 'deferred'
  readonly ownerRef?: string
  readonly notes?: string
}

export interface PartnerRef {
  readonly partnerId: string
  readonly role: string
  readonly contribution?: string
}

export interface AuthorityUsed {
  readonly authorityRef: string
  readonly scope: string
  readonly exercised: boolean
}

export interface ChallengeRecord {
  readonly id: string
  readonly description: string
  readonly severity: 'low' | 'medium' | 'high' | 'critical'
  readonly status: 'open' | 'mitigated' | 'resolved'
}

export interface ResponseSummaryExport {
  readonly id: ResponseSummaryExportId
  readonly planRef: string
  readonly generatedWeek: number
  readonly executionPhase: ExecutionPhase
  readonly completedActions: readonly ActionSummary[]
  readonly unfinishedActions: readonly ActionSummary[]
  readonly keyPartners: readonly PartnerRef[]
  readonly authoritiesUsed: readonly AuthorityUsed[]
  readonly majorChallenges: readonly ChallengeRecord[]
  readonly operationalDelta?: string
  readonly tailoredProducts?: readonly string[]
  readonly promisingPractices?: readonly string[]
  readonly summaryNotes?: string
}

export interface ResponseSummaryExportValidationError {
  readonly code: string
  readonly message: string
  readonly field?: string
}

export function validateResponseSummaryExport(
  record: ResponseSummaryExport,
): ResponseSummaryExportValidationError[] {
  const errors: ResponseSummaryExportValidationError[] = []

  if (!record.id || record.id.trim() === '') {
    errors.push({ code: 'MISSING_ID', message: 'Export id is required', field: 'id' })
  }
  if (!record.planRef || record.planRef.trim() === '') {
    errors.push({ code: 'MISSING_PLAN_REF', message: 'Plan reference is required', field: 'planRef' })
  }
  if (typeof record.generatedWeek !== 'number' || record.generatedWeek < 0) {
    errors.push({
      code: 'INVALID_WEEK',
      message: 'generatedWeek must be a non-negative number',
      field: 'generatedWeek',
    })
  }
  if (!EXECUTION_PHASES.includes(record.executionPhase)) {
    errors.push({
      code: 'INVALID_PHASE',
      message: `executionPhase must be one of ${EXECUTION_PHASES.join(', ')}`,
      field: 'executionPhase',
    })
  }
  if (!Array.isArray(record.completedActions)) {
    errors.push({ code: 'INVALID_COMPLETED', message: 'completedActions must be an array', field: 'completedActions' })
  }
  if (!Array.isArray(record.unfinishedActions)) {
    errors.push({ code: 'INVALID_UNFINISHED', message: 'unfinishedActions must be an array', field: 'unfinishedActions' })
  }

  return errors
}

export function isValidResponseSummaryExport(record: ResponseSummaryExport): boolean {
  return validateResponseSummaryExport(record).length === 0
}
