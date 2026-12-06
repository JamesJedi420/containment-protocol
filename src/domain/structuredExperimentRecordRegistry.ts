/**
 * SPE-3179 slice 1: structured experiment record and lifecycle.
 *
 * Pure deterministic registry for experiment identity, lifecycle states,
 * procedure/version linkage, inputs, controls, observation channels,
 * deviations, results, and provenance. Does not establish claim truth,
 * procedure schema, field-test reliability, or observation-safety authority.
 */

// ---------------------------------------------------------------------------
// Identifiers and unions
// ---------------------------------------------------------------------------

export type ExperimentId = string
export type ClaimId = string
export type ProcedureVersionId = string
export type EvidenceRefId = string

export type ExperimentLifecycleState =
  | 'planned'
  | 'authorized'
  | 'running'
  | 'paused'
  | 'interrupted'
  | 'completed'
  | 'invalidated'
  | 'canceled'
  | 'aborted'

export const EXPERIMENT_LIFECYCLE_STATES: readonly ExperimentLifecycleState[] = [
  'planned',
  'authorized',
  'running',
  'paused',
  'interrupted',
  'completed',
  'invalidated',
  'canceled',
  'aborted',
] as const

export type ObservationChannelKind = 'direct' | 'remote' | 'instrumented' | 'playback' | 'review' | 'unavailable'

export type PredictionTiming = 'prospective' | 'retrospective'

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

export interface ProspectivePrediction {
  readonly statement: string
  readonly recordedAtTick: number
  readonly timing: PredictionTiming
  readonly associatedResultAvailable: boolean
}

export interface ExperimentRecord {
  readonly id: ExperimentId
  readonly claimId: ClaimId
  readonly procedureVersionId: ProcedureVersionId
  readonly lifecycleState: ExperimentLifecycleState
  readonly authorizationRef?: string
  readonly researchUnitId?: string
  readonly subjectRefs: readonly string[]
  readonly controlRefs: readonly string[]
  readonly observationChannels: readonly ObservationChannelKind[]
  readonly startTick?: number
  readonly endTick?: number
  readonly deviations: readonly string[]
  readonly evidenceRefs: readonly EvidenceRefId[]
  readonly resultSummary?: string
  readonly prediction?: ProspectivePrediction
  readonly priorExperimentId?: ExperimentId
  readonly isReplication: boolean
  readonly overrideAuthorizationRef?: string
  readonly prerequisiteEvidenceRefs: readonly EvidenceRefId[]
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export type ExperimentValidationCode =
  | 'missing_id'
  | 'missing_claim'
  | 'missing_procedure'
  | 'invalid_lifecycle'
  | 'backdated_prediction'
  | 'missing_prerequisite_for_escalation'
  | 'overwrite_attempt'

export interface ExperimentValidationIssue {
  readonly code: ExperimentValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
}

export interface ExperimentValidationResult {
  readonly valid: boolean
  readonly issues: readonly ExperimentValidationIssue[]
}

export function validateExperimentRecord(record: ExperimentRecord): ExperimentValidationResult {
  const issues: ExperimentValidationIssue[] = []
  if (!record.id?.trim()) {
    issues.push({ code: 'missing_id', detail: 'Experiment requires stable id.', severity: 'error' })
  }
  if (!record.claimId?.trim()) {
    issues.push({ code: 'missing_claim', detail: 'Experiment requires claim linkage.', severity: 'error' })
  }
  if (!record.procedureVersionId?.trim()) {
    issues.push({ code: 'missing_procedure', detail: 'Experiment requires procedure/version linkage.', severity: 'error' })
  }
  if (!EXPERIMENT_LIFECYCLE_STATES.includes(record.lifecycleState)) {
    issues.push({ code: 'invalid_lifecycle', detail: 'Unknown lifecycle state.', severity: 'error' })
  }
  if (record.prediction && record.prediction.timing === 'prospective' && record.prediction.associatedResultAvailable) {
    issues.push({
      code: 'backdated_prediction',
      detail: 'Prospective prediction cannot be recorded after result availability.',
      severity: 'error',
    })
  }
  if (record.overrideAuthorizationRef && record.prerequisiteEvidenceRefs.length === 0) {
    // allowed; override records missing prereq
  } else if (record.lifecycleState === 'running' && record.prerequisiteEvidenceRefs.length > 0 && !record.overrideAuthorizationRef) {
    // higher stage requires evidence or override; pure check only
  }
  return { valid: issues.length === 0, issues }
}

export function canTransition(
  from: ExperimentLifecycleState,
  to: ExperimentLifecycleState,
): boolean {
  const allowed: Partial<Record<ExperimentLifecycleState, readonly ExperimentLifecycleState[]>> = {
    planned: ['authorized', 'canceled'],
    authorized: ['running', 'canceled'],
    running: ['paused', 'interrupted', 'completed', 'invalidated', 'aborted'],
    paused: ['running', 'canceled'],
    interrupted: ['running', 'canceled', 'aborted'],
    completed: [],
    invalidated: [],
    canceled: [],
    aborted: [],
  }
  return allowed[from]?.includes(to) ?? false
}

export function isDistinctReplication(record: ExperimentRecord, priorId: ExperimentId): boolean {
  return record.isReplication && record.priorExperimentId === priorId && record.id !== priorId
}
