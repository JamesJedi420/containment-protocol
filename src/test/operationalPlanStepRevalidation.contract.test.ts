import { describe, expect, it } from 'vitest'
import { createStartingState } from '../data/startingState'
import { loadGameSave, serializeGameSave } from '../app/store/saveSystem'
import { applyOperationalPlanStep } from '../domain/operationalPlanLivePath'
import {
  CLINICAL_OBSERVATION_SEQUENCE_STEPS,
  buildOperationalPlanStepAdapter,
  parseFacilityOperationalPlanExecutions,
  projectOperationalPlanExplainability,
} from '../domain/operationalPlanExecution'
import { revalidateOperationalPlanStep } from '../domain/operationalPlanStepRevalidation'
import { applyProtectedRemoteWorkStep } from '../domain/protectedRemoteWorkCellLivePath'
import { buildProtectedLabFacts } from '../domain/protectedRemoteWorkLab'
import { withBlockedAuthorizationDecision } from './helpers/canonicalProcedureAdapterFixture'

function qualifiedOperator() {
  const state = createStartingState()
  const operator = Object.values(state.agents).find((agent) => {
    const { gates } = buildProtectedLabFacts(state, agent.id, 'operator-selection')
    return gates.operatorAvailable && gates.operatorQualified
  })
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

  it('lets a rejected command be retried with the same key once its blocker clears', () => {
    const { state, executionId } = startPlan()
    const attest = {
      kind: 'execute_step',
      executionId,
      stepId: 'attest',
      operationKey: 'retry-attest',
    } as const
    const observe = {
      kind: 'execute_step',
      executionId,
      stepId: 'observe',
      operationKey: 'retry-observe',
    } as const
    const setConnected = (current: typeof state, connected: boolean) =>
      applyOperationalPlanStep(current, {
        kind: 'station_connected',
        connected,
        operationKey: `retry-station-${connected}`,
      }).state!

    const early = applyOperationalPlanStep(state, attest)
    expect(early).toMatchObject({ ok: false, code: 'missing_prior' })
    const offline = applyOperationalPlanStep(setConnected(early.state!, false), observe)
    expect(offline).toMatchObject({ ok: false, execution: { stage: 'blocked' } })
    expect(
      projectOperationalPlanExplainability(offline.state!, offline.execution!).nextStepId
    ).toBe('observe')

    const observed = applyOperationalPlanStep(setConnected(offline.state!, true), observe)
    expect(observed.ok).toBe(true)
    const attested = applyOperationalPlanStep(observed.state!, attest)
    expect(attested.execution?.stage).toBe('completed')
    expect(attested.execution?.completedSteps.map((step) => step.stepId)).toEqual([
      'observe',
      'attest',
    ])
  })

  it('briefs only on the explicit start decision, never as a side effect of execution', () => {
    const { state, operator, executionId } = startPlan()
    expect(state.facilityProtectedRemoteWorkStation?.briefedOperatorRefs).toContain(operator.id)
    const unbriefed = {
      ...state,
      facilityProtectedRemoteWorkStation: {
        ...state.facilityProtectedRemoteWorkStation!,
        briefedOperatorRefs: [],
      },
    }
    const attempt = applyOperationalPlanStep(unbriefed, {
      kind: 'execute_step',
      executionId,
      stepId: 'observe',
      operationKey: 'unbriefed-observe',
    })
    expect(attempt.ok).toBe(false)
    expect(attempt.execution?.completedSteps).toEqual([])
    expect(attempt.state?.facilityProtectedRemoteWorkStation?.briefedOperatorRefs).toEqual([])
  })

  it('holds remote work under way when the plan disconnects the shared station', () => {
    const { state, operator } = startPlan()
    let current = applyProtectedRemoteWorkStep(state, {
      kind: 'request_lab',
      operatorRef: operator.id,
      operationKey: 'shared-request',
    }).state!
    const workId = Object.keys(current.facilityProtectedRemoteWorkCells!)[0]!
    let attempts = 0
    const labStep = (action: 'authorize' | 'begin' | 'complete' | 'resume') => {
      const result = applyProtectedRemoteWorkStep(current, {
        kind: 'lab_step',
        workId,
        action,
        operationKey: `shared-${action}-${attempts++}`,
      })
      current = result.state!
      return result
    }
    labStep('authorize')
    expect(labStep('begin').work?.stage).toBe('in_progress')
    for (const connected of [false, true]) {
      current = applyOperationalPlanStep(current, {
        kind: 'station_connected',
        connected,
        operationKey: `shared-station-${connected}`,
      }).state!
    }
    current = loadGameSave(serializeGameSave(current))
    expect(current.facilityProtectedRemoteWorkCells?.[workId]).toMatchObject({
      stage: 'held',
      reasonCodes: expect.arrayContaining(['connection_lost']),
      pendingCorrectiveAction: 'restore_station_and_resume_or_abort',
    })
    expect(labStep('complete').ok).toBe(false)
    expect(labStep('resume').ok).toBe(true)
    expect(labStep('complete').work?.stage).toBe('completed')
  })

  it('names the station or operator fact that blocks a step', () => {
    const { state, operator, executionId } = startPlan()
    const station = state.facilityProtectedRemoteWorkStation!
    const observe = (current: typeof state) =>
      applyOperationalPlanStep(current, {
        kind: 'execute_step',
        executionId,
        stepId: 'observe',
        operationKey: 'blocked-observe',
      })
    const withStation = (patch: Partial<typeof station>) => ({
      ...state,
      facilityProtectedRemoteWorkStation: { ...station, ...patch },
    })
    expect(observe(withStation({ connected: false })).reasonCodes).toEqual(['station_disconnected'])
    expect(observe(withStation({ targetPresent: false })).reasonCodes).toEqual(['target_absent'])
    expect(observe(withStation({ enabled: false })).reasonCodes).toContain('station_not_ready')
    expect(observe(withStation({ briefedOperatorRefs: [] })).reasonCodes).toEqual([
      'zone_access_denied',
    ])

    const unqualified = Object.values(state.agents).find(
      (agent) => !buildProtectedLabFacts(state, agent.id, 'probe').gates.operatorQualified
    )!
    expect(unqualified.id).not.toBe(operator.id)
    const other = applyOperationalPlanStep(state, {
      kind: 'start',
      operatorRef: unqualified.id,
      operationKey: 'unqualified-start',
    })
    const refused = applyOperationalPlanStep(other.state!, {
      kind: 'execute_step',
      executionId: other.execution!.executionId,
      stepId: 'observe',
      operationKey: 'unqualified-observe',
    })
    expect(refused.reasonCodes).toContain('operator_unqualified')
  })

  it('records why attest was blocked, and drops the current blocker once it clears', () => {
    const { state, executionId } = startPlan()
    const step = (current: typeof state, stepId: string) =>
      applyOperationalPlanStep(current, {
        kind: 'execute_step',
        executionId,
        stepId,
        operationKey: `record-${stepId}`,
      })
    const setConnected = (current: typeof state, connected: boolean) =>
      applyOperationalPlanStep(current, {
        kind: 'station_connected',
        connected,
        operationKey: `record-station-${connected}`,
      }).state!
    const blocked = step(setConnected(step(state, 'observe').state!, false), 'attest')
    const loaded = loadGameSave(serializeGameSave(blocked.state!))
    const record = loaded.facilityOperationalPlanExecutions![executionId]!
    expect(record).toMatchObject({
      stage: 'awaiting_next',
      reasonCodes: ['stale_conditions', 'station_disconnected'],
      completedSteps: [{ stepId: 'observe' }],
    })
    expect(projectOperationalPlanExplainability(loaded, record).currentBlockers).toEqual([
      'station_disconnected',
    ])
    const restored = setConnected(loaded, true)
    expect(projectOperationalPlanExplainability(restored, record).currentBlockers).toEqual([])
    expect(step(restored, 'attest').execution?.stage).toBe('completed')
  })

  it('drops loaded records whose stage, steps or receipts contradict each other', () => {
    const { state, executionId } = startPlan()
    const run = (current: typeof state, stepId: string) =>
      applyOperationalPlanStep(current, {
        kind: 'execute_step',
        executionId,
        stepId,
        operationKey: `parse-${stepId}`,
      })
    const observed = run(state, 'observe')
    const done = run(observed.state!, 'attest').execution!
    const [observe, attest] = done.completedSteps
    const parse = (record: object) =>
      parseFacilityOperationalPlanExecutions({ [executionId]: record })
    for (const valid of [
      startPlan().state.facilityOperationalPlanExecutions![executionId]!,
      observed.execution!,
      done,
    ]) {
      expect(parse(valid)?.[executionId]).toEqual(valid)
    }
    const contradictions = [
      { stage: 'completed', completedSteps: [] },
      { stage: 'completed', completedSteps: [observe] },
      { stage: 'awaiting_next' },
      { stage: 'interrupted' },
      { completedSteps: [attest] },
      { completedSteps: [attest, observe] },
      { completedSteps: [observe, observe] },
      { completedSteps: [observe, { ...attest, stepId: 'unknown' }] },
      { completedSteps: [observe, { ...attest, receipt: observe!.receipt }] },
      {
        completedSteps: [
          { ...observe, receipt: { ...observe!.receipt, consequenceApplied: false } },
          attest,
        ],
      },
    ]
    for (const patch of contradictions) {
      expect(parse({ ...done, ...patch }), JSON.stringify(patch).slice(0, 80)).toBeUndefined()
    }
  })
})
