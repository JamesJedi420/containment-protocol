/**
 * SPE-3424 slice 1: protective-condition-constrained civilian extraction.
 *
 * Pure deterministic projection and validation for extraction milestones
 * under an explicitly maintained protective prerequisite. Consumes existing
 * owners for warning, rescue timing, routes, effects, and settlement;
 * does not introduce a parallel engine, registry, or state authority.
 */

export type ExtractionMilestone =
  | 'assistance_requested'
  | 'reserve_accepted'
  | 'responder_arrived'
  | 'movement_feasible'
  | 'civilian_extracted'
  | 'handoff_started'

export const EXTRACTION_MILESTONES: readonly ExtractionMilestone[] = [
  'assistance_requested',
  'reserve_accepted',
  'responder_arrived',
  'movement_feasible',
  'civilian_extracted',
  'handoff_started',
] as const

export type ProtectiveConditionState = 'active' | 'degraded' | 'lost' | 'absent'

export type ExtractionOutcome =
  | 'pending'
  | 'enabled'
  | 'interrupted'
  | 'fallback'
  | 'extracted'
  | 'partial'
  | 'rejected'

export interface ExtractionProjectionInput {
  readonly incidentId: string
  readonly civilianId: string
  readonly currentMilestone: ExtractionMilestone
  readonly protectiveState: ProtectiveConditionState
  readonly priorExtracted: boolean
  readonly claimOnly: boolean
}

export interface ExtractionProjection {
  readonly incidentId: string
  readonly civilianId: string
  readonly milestone: ExtractionMilestone
  readonly outcome: ExtractionOutcome
  readonly reason: string
  readonly settledIncident: false
  readonly settledThreat: false
}

export type ExtractionValidationCode =
  | 'missing_incident_id'
  | 'missing_civilian_id'
  | 'invalid_milestone'
  | 'invalid_protective_state'
  | 'request_alone_is_not_rescue'
  | 'already_extracted'
  | 'claim_without_proven_condition'
  | 'lost_protection_blocks_extraction'

export interface ExtractionValidationIssue {
  readonly code: ExtractionValidationCode
  readonly detail: string
}

export function projectExtraction(
  input: ExtractionProjectionInput,
): { ok: true; projection: ExtractionProjection } | { ok: false; issues: ExtractionValidationIssue[] } {
  const issues: ExtractionValidationIssue[] = []

  if (!input.incidentId || typeof input.incidentId !== 'string') {
    issues.push({ code: 'missing_incident_id', detail: 'incidentId is required' })
  }
  if (!input.civilianId || typeof input.civilianId !== 'string') {
    issues.push({ code: 'missing_civilian_id', detail: 'civilianId is required' })
  }
  if (!EXTRACTION_MILESTONES.includes(input.currentMilestone)) {
    issues.push({ code: 'invalid_milestone', detail: 'unknown milestone' })
  }
  if (!['active', 'degraded', 'lost', 'absent'].includes(input.protectiveState)) {
    issues.push({ code: 'invalid_protective_state', detail: 'unknown protective state' })
  }
  if (input.claimOnly && input.protectiveState !== 'active') {
    issues.push({
      code: 'claim_without_proven_condition',
      detail: 'character claim does not establish proven protection',
    })
  }
  if (input.priorExtracted && input.currentMilestone === 'civilian_extracted') {
    issues.push({ code: 'already_extracted', detail: 'same civilian cannot be extracted twice' })
  }
  if (input.currentMilestone === 'assistance_requested') {
    issues.push({
      code: 'request_alone_is_not_rescue',
      detail: 'assistance requested is not equivalent to rescue or extraction',
    })
  }
  if (input.protectiveState === 'lost' && input.currentMilestone === 'civilian_extracted') {
    issues.push({
      code: 'lost_protection_blocks_extraction',
      detail: 'lost protective condition interrupts extraction',
    })
  }

  if (issues.length > 0) {
    return { ok: false, issues }
  }

  let outcome: ExtractionOutcome = 'pending'
  let reason = 'milestone recorded; no extraction yet'
  if (input.protectiveState === 'active' && input.currentMilestone === 'movement_feasible') {
    outcome = 'enabled'
    reason = 'active protection enables movement'
  } else if (input.protectiveState === 'lost' || input.protectiveState === 'degraded') {
    outcome = input.protectiveState === 'lost' ? 'interrupted' : 'fallback'
    reason = `protective condition ${input.protectiveState}`
  } else if (input.currentMilestone === 'civilian_extracted') {
    outcome = 'extracted'
    reason = 'extraction completed under maintained protection; incident remains unresolved'
  } else if (input.currentMilestone === 'handoff_started') {
    outcome = 'partial'
    reason = 'handoff started after extraction'
  }

  return {
    ok: true,
    projection: {
      incidentId: input.incidentId,
      civilianId: input.civilianId,
      milestone: input.currentMilestone,
      outcome,
      reason,
      settledIncident: false,
      settledThreat: false,
    },
  }
}
