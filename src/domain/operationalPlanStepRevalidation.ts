// SPE-3807 Operational plan step revalidation and resolved-effect sequencing (slice 1)
// Pure deterministic revalidation; reuses SPE-2995 readiness/receipts without persistence or automatic authorization.

import type {
  ProcedureExecutionPrerequisiteDecision,
  ProcedureExecutionReceipt,
} from './procedureToActionAdapter'

export interface OperationalPlanStep {
  readonly stepId: string
  readonly procedureId: string
  readonly requiredPriorStepIds: readonly string[]
  readonly fallbackStepId?: string
}

export interface CompletedActionEvidence {
  readonly stepId: string
  readonly receipt: ProcedureExecutionReceipt
  readonly prerequisiteDecisionsAtCompletion: readonly ProcedureExecutionPrerequisiteDecision[]
}

export interface RevalidationInput {
  readonly planSteps: readonly OperationalPlanStep[]
  readonly completedEvidence: readonly CompletedActionEvidence[]
  readonly currentPrerequisiteDecisions: readonly ProcedureExecutionPrerequisiteDecision[]
  readonly targetStepId: string
}

export type RevalidationOutcome =
  | { ok: true; outcome: 'proceed'; reason: 'prerequisites_satisfied' }
  | { ok: true; outcome: 'fallback'; fallbackStepId: string; reason: 'prior_completed_but_current_blocked' }
  | { ok: false; outcome: 'blocked'; reason: 'missing_prior' | 'stale_conditions' | 'already_applied' | 'no_fallback' }

function normalize(id: string): string {
  return id.trim()
}

/**
 * Revalidate whether a later step may proceed after prior completed actions.
 * Completed effects are preserved via caller-owned receipts; never reapplied here.
 * Supports one bounded fallback when current conditions no longer permit the original path.
 */
export function revalidateOperationalPlanStep(input: RevalidationInput): RevalidationOutcome {
  const targetId = normalize(input.targetStepId)
  const targetStep = input.planSteps.find((s) => normalize(s.stepId) === targetId)
  if (!targetStep) {
    return { ok: false, outcome: 'blocked', reason: 'missing_prior' }
  }

  const completedByStep = new Map(
    input.completedEvidence.map((e) => [normalize(e.stepId), e])
  )

  // Check required priors completed and not already applied for target
  for (const priorId of targetStep.requiredPriorStepIds) {
    const prior = completedByStep.get(normalize(priorId))
    if (!prior || !prior.receipt.consequenceApplied) {
      return { ok: false, outcome: 'blocked', reason: 'missing_prior' }
    }
  }

  const targetCompleted = completedByStep.get(targetId)
  if (targetCompleted?.receipt.consequenceApplied) {
    return { ok: false, outcome: 'blocked', reason: 'already_applied' }
  }

  // Recheck current prerequisites against those required by prior completion evidence
  // Simplified: if any current decision is blocked for a class that was satisfied at prior, treat as stale
  const priorSatisfiedClasses = new Set(
    input.completedEvidence.flatMap((e) =>
      e.prerequisiteDecisionsAtCompletion
        .filter((d) => d.state === 'satisfied')
        .map((d) => d.prerequisiteClass)
    )
  )
  const currentBlocked = input.currentPrerequisiteDecisions.some(
    (d) => d.state === 'blocked' && priorSatisfiedClasses.has(d.prerequisiteClass)
  )

  if (currentBlocked) {
    if (targetStep.fallbackStepId) {
      return {
        ok: true,
        outcome: 'fallback',
        fallbackStepId: targetStep.fallbackStepId,
        reason: 'prior_completed_but_current_blocked',
      }
    }
    return { ok: false, outcome: 'blocked', reason: 'stale_conditions' }
  }

  return { ok: true, outcome: 'proceed', reason: 'prerequisites_satisfied' }
}
