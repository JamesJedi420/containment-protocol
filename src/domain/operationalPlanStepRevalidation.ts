/**
 * SPE-3807 — operational plan step revalidation and resolved-effect sequencing.
 *
 * Pure deterministic checks over one authored plan. Consumes SPE-2995 readiness
 * and caller-owned receipts. Does not authorize, apply consequences, persist a
 * second ledger, or project future plan state (SPE-3000 remains prospective).
 */

import {
  evaluateCanonicalProcedureExecutionReadiness,
  type ProcedureExecutionPrerequisiteDecision,
  type ProcedureExecutionReceipt,
  type ProcedureToActionAdapterInput,
} from './procedureToActionAdapter'

export const OPERATIONAL_PLAN_STEP_REVALIDATION_OWNER = 'SPE-3807' as const

export interface OperationalPlanStep {
  readonly stepId: string
  readonly procedureId: string
  readonly requiredPriorStepIds: readonly string[]
  readonly fallbackStepId?: string
}

export interface CompletedPlanStepEvidence {
  readonly stepId: string
  readonly receipt: ProcedureExecutionReceipt
  readonly prerequisiteDecisionsAtCompletion: readonly ProcedureExecutionPrerequisiteDecision[]
}

export interface RevalidationInput {
  readonly planSteps: readonly OperationalPlanStep[]
  readonly completedEvidence: readonly CompletedPlanStepEvidence[]
  readonly currentAdapter: ProcedureToActionAdapterInput
  readonly targetStepId: string
}

export type RevalidationOutcome =
  | { readonly ok: true; readonly outcome: 'proceed'; readonly reason: 'prerequisites_satisfied' }
  | {
      readonly ok: true
      readonly outcome: 'fallback'
      readonly fallbackStepId: string
      readonly reason: 'prior_completed_but_current_blocked'
    }
  | {
      readonly ok: false
      readonly outcome: 'blocked'
      readonly reason:
        | 'unknown_step'
        | 'missing_prior'
        | 'stale_conditions'
        | 'already_applied'
        | 'no_fallback'
        | 'malformed_input'
    }

function normalize(id: string): string {
  return id.trim()
}

function completedMap(
  evidence: readonly CompletedPlanStepEvidence[]
): ReadonlyMap<string, CompletedPlanStepEvidence> {
  return new Map(evidence.map((entry) => [normalize(entry.stepId), entry]))
}

/**
 * Recheck whether a later plan step may proceed after completed prior actions.
 * Completed receipts stay caller-owned; this helper never reapplies them.
 */
export function revalidateOperationalPlanStep(input: RevalidationInput): RevalidationOutcome {
  const targetId = normalize(input.targetStepId)
  if (targetId === '' || !Array.isArray(input.planSteps)) {
    return { ok: false, outcome: 'blocked', reason: 'malformed_input' }
  }

  const targetStep = input.planSteps.find((step) => normalize(step.stepId) === targetId)
  if (!targetStep) {
    return { ok: false, outcome: 'blocked', reason: 'unknown_step' }
  }

  const completedByStep = completedMap(input.completedEvidence)
  for (const priorId of targetStep.requiredPriorStepIds) {
    const prior = completedByStep.get(normalize(priorId))
    if (!prior || prior.receipt.consequenceApplied !== true) {
      return { ok: false, outcome: 'blocked', reason: 'missing_prior' }
    }
  }

  const targetCompleted = completedByStep.get(targetId)
  if (targetCompleted?.receipt.consequenceApplied === true) {
    return { ok: false, outcome: 'blocked', reason: 'already_applied' }
  }

  const readiness = evaluateCanonicalProcedureExecutionReadiness(input.currentAdapter)
  if (!readiness.ok) {
    if (targetStep.fallbackStepId && targetStep.requiredPriorStepIds.length > 0) {
      return {
        ok: true,
        outcome: 'fallback',
        fallbackStepId: targetStep.fallbackStepId,
        reason: 'prior_completed_but_current_blocked',
      }
    }
    return {
      ok: false,
      outcome: 'blocked',
      reason: targetStep.requiredPriorStepIds.length > 0 ? 'stale_conditions' : 'no_fallback',
    }
  }

  return { ok: true, outcome: 'proceed', reason: 'prerequisites_satisfied' }
}
