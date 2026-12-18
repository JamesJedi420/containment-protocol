import { describe, expect, it } from 'vitest'
import { revalidateOperationalPlanStep } from '../domain/operationalPlanStepRevalidation'
import type { ProcedureExecutionReceipt, ProcedureExecutionPrerequisiteDecision } from '../domain/procedureToActionAdapter'

describe('operational plan step revalidation (SPE-3807 slice 1)', () => {
  const baseReceipt = (key: string): ProcedureExecutionReceipt => ({
    executionKey: key,
    evaluationFingerprint: 'fp-' + key,
    consequenceApplied: true,
  })

  const satisfiedDecision = (cls: string): ProcedureExecutionPrerequisiteDecision => ({
    ownerRef: 'SPE-58',
    prerequisiteClass: cls as any,
    state: 'satisfied',
    reason: 'ok',
  })

  const blockedDecision = (cls: string): ProcedureExecutionPrerequisiteDecision => ({
    ownerRef: 'SPE-58',
    prerequisiteClass: cls as any,
    state: 'blocked',
    reason: 'now_blocked',
  })

  const steps = [
    { stepId: 'step-1', procedureId: 'proc-a', requiredPriorStepIds: [] },
    {
      stepId: 'step-2',
      procedureId: 'proc-b',
      requiredPriorStepIds: ['step-1'],
      fallbackStepId: 'step-2-fallback',
    },
  ]

  it('proceeds when priors completed and current conditions still satisfied', () => {
    const result = revalidateOperationalPlanStep({
      planSteps: steps,
      completedEvidence: [
        {
          stepId: 'step-1',
          receipt: baseReceipt('exec-1'),
          prerequisiteDecisionsAtCompletion: [satisfiedDecision('authorization')],
        },
      ],
      currentPrerequisiteDecisions: [satisfiedDecision('authorization')],
      targetStepId: 'step-2',
    })
    expect(result).toEqual({ ok: true, outcome: 'proceed', reason: 'prerequisites_satisfied' })
  })

  it('blocks on missing prior', () => {
    const result = revalidateOperationalPlanStep({
      planSteps: steps,
      completedEvidence: [],
      currentPrerequisiteDecisions: [],
      targetStepId: 'step-2',
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('missing_prior')
  })

  it('falls back when current conditions block previously satisfied class', () => {
    const result = revalidateOperationalPlanStep({
      planSteps: steps,
      completedEvidence: [
        {
          stepId: 'step-1',
          receipt: baseReceipt('exec-1'),
          prerequisiteDecisionsAtCompletion: [satisfiedDecision('authorization')],
        },
      ],
      currentPrerequisiteDecisions: [blockedDecision('authorization')],
      targetStepId: 'step-2',
    })
    expect(result).toMatchObject({
      ok: true,
      outcome: 'fallback',
      fallbackStepId: 'step-2-fallback',
      reason: 'prior_completed_but_current_blocked',
    })
  })

  it('blocks already applied target', () => {
    const result = revalidateOperationalPlanStep({
      planSteps: steps,
      completedEvidence: [
        {
          stepId: 'step-1',
          receipt: baseReceipt('exec-1'),
          prerequisiteDecisionsAtCompletion: [satisfiedDecision('authorization')],
        },
        {
          stepId: 'step-2',
          receipt: baseReceipt('exec-2'),
          prerequisiteDecisionsAtCompletion: [],
        },
      ],
      currentPrerequisiteDecisions: [satisfiedDecision('authorization')],
      targetStepId: 'step-2',
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toBe('already_applied')
  })
})
