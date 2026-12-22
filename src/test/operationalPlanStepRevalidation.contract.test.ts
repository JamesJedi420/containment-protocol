import { describe, expect, it } from 'vitest'
import { createStartingState } from '../data/startingState'
import { loadGameSave, serializeGameSave } from '../app/store/saveSystem'
import { applyOperationalPlanStep } from '../domain/operationalPlanLivePath'
import {
  CLINICAL_OBSERVATION_SEQUENCE_STEPS,
  buildOperationalPlanStepAdapter,
  parseFacilityOperationalPlanExecutions,
} from '../domain/operationalPlanExecution'
import { revalidateOperationalPlanStep } from '../domain/operationalPlanStepRevalidation'
import { projectOperationalPlanGameplayView } from '../features/agency/operationalPlanGameplayView'
import { withBlockedAuthorizationDecision } from './helpers/canonicalProcedureAdapterFixture'

function qualifiedOperator() {
  const state = createStartingState()
  const operator = projectOperationalPlanGameplayView(state).operators.find(
    (entry) => entry.available && entry.qualified
  )
  if (!operator) throw new Error('expected a qualified available starter operator')
  return { state, operator }
}

function startPlan() {
  const { state, operator } = qualifiedOperator()
  const started = applyOperationalPlanStep(state, {
    kind: 'start',
    operatorRef: operator.id,
    operationKey: 'plan-start',
  })
  expect(started.ok).toBe(true)
  return { state: started.state!, operator, executionId: started.execution!.executionId }
}

describe('SPE-3807 operational plan step revalidation', () => {
  it('executes observe then attest through the procedure path and preserves receipts on replay', () => {
    const { state, executionId } = startPlan()
    const observed = applyOperationalPlanStep(state, {
      kind: 'execute_step',
      executionId,
      stepId: 'observe',
      operationKey: 'plan-observe',
    })
    expect(observed.ok).toBe(true)
    expect(observed.execution?.completedSteps.map((step) => step.stepId)).toEqual(['observe'])

    const attested = applyOperationalPlanStep(observed.state!, {
      kind: 'execute_step',
      executionId,
      stepId: 'attest',
      operationKey: 'plan-attest',
    })
    expect(attested.ok).toBe(true)
    expect(attested.execution?.stage).toBe('completed')

    const loaded = loadGameSave(serializeGameSave(attested.state!))
    const replay = applyOperationalPlanStep(loaded, {
      kind: 'execute_step',
      executionId,
      stepId: 'attest',
      operationKey: 'plan-attest',
    })
    expect(replay.ok).toBe(true)
    expect(replay.state).toBe(loaded)
    expect(replay.execution?.completedSteps).toHaveLength(2)
  })

  it('blocks reversed order, missing prior execution, and already-applied reapplication', () => {
    const { state, executionId } = startPlan()
    const reversed = applyOperationalPlanStep(state, {
      kind: 'execute_step',
      executionId,
      stepId: 'attest',
      operationKey: 'plan-attest-first',
    })
    expect(reversed).toMatchObject({ ok: false, code: 'missing_prior' })
    expect(reversed.execution?.completedSteps).toEqual([])

    const observed = applyOperationalPlanStep(reversed.state!, {
      kind: 'execute_step',
      executionId,
      stepId: 'observe',
      operationKey: 'plan-observe-after-reverse',
    })
    expect(observed.ok).toBe(true)
    const duplicate = applyOperationalPlanStep(observed.state!, {
      kind: 'execute_step',
      executionId,
      stepId: 'observe',
      operationKey: 'plan-observe-again',
    })
    expect(duplicate).toMatchObject({ ok: false, code: 'already_applied' })
    expect(duplicate.execution?.completedSteps).toHaveLength(1)
  })

  it('keeps completed observe effects when later conditions go stale, then supports fallback', () => {
    const { state, executionId } = startPlan()
    const observed = applyOperationalPlanStep(state, {
      kind: 'execute_step',
      executionId,
      stepId: 'observe',
      operationKey: 'plan-observe',
    })
    const disconnected = applyOperationalPlanStep(observed.state!, {
      kind: 'station_connected',
      connected: false,
      operationKey: 'plan-disconnect',
    })
    const stale = applyOperationalPlanStep(disconnected.state!, {
      kind: 'execute_step',
      executionId,
      stepId: 'attest',
      operationKey: 'plan-attest-stale',
    })
    expect(stale.ok).toBe(false)
    expect(stale.revalidation).toMatchObject({
      ok: true,
      outcome: 'fallback',
      fallbackStepId: 'hold_attest',
    })
    expect(stale.execution?.completedSteps.map((step) => step.stepId)).toEqual(['observe'])

    const fallback = applyOperationalPlanStep(stale.state!, {
      kind: 'fallback',
      executionId,
      operationKey: 'plan-fallback',
    })
    expect(fallback.ok).toBe(true)
    expect(fallback.execution?.stage).toBe('fallback_held')
    expect(fallback.execution?.completedSteps[0]?.receipt.consequenceApplied).toBe(true)
  })

  it('preserves partial history on interruption and refusal without inventing later effects', () => {
    const first = startPlan()
    const observed = applyOperationalPlanStep(first.state, {
      kind: 'execute_step',
      executionId: first.executionId,
      stepId: 'observe',
      operationKey: 'plan-observe',
    })
    const interrupted = applyOperationalPlanStep(observed.state!, {
      kind: 'interrupt',
      executionId: first.executionId,
      operationKey: 'plan-interrupt',
    })
    expect(interrupted.execution).toMatchObject({
      stage: 'interrupted',
      completedSteps: [expect.objectContaining({ stepId: 'observe' })],
    })

    const second = startPlan()
    const refused = applyOperationalPlanStep(second.state, {
      kind: 'refuse',
      executionId: second.executionId,
      operationKey: 'plan-refuse',
    })
    expect(refused.execution?.stage).toBe('aborted')
    expect(refused.execution?.completedSteps).toEqual([])
  })

  it('fails closed on malformed hydrate data and does not revalidate from a blocked adapter', () => {
    expect(parseFacilityOperationalPlanExecutions({ bad: { executionId: 'bad' } })).toBeUndefined()
    const { state, operator, executionId } = startPlan()
    const adapter = buildOperationalPlanStepAdapter(state, operator.id, executionId, 'observe')!
    const blocked = revalidateOperationalPlanStep({
      planSteps: CLINICAL_OBSERVATION_SEQUENCE_STEPS,
      completedEvidence: [],
      currentAdapter: {
        ...adapter,
        prerequisiteDecisions: withBlockedAuthorizationDecision(adapter.prerequisiteDecisions),
      },
      targetStepId: 'observe',
    })
    expect(blocked).toMatchObject({ ok: false, reason: 'no_fallback' })
  })
})
