import { describe, expect, it } from 'vitest'
import { createStartingState } from '../../data/startingState'
import { applyOperationalPlanStep } from '../../domain/operationalPlanLivePath'
import { projectOperationalPlanGameplayView } from './operationalPlanGameplayView'

describe('operational plan Agency projection', () => {
  it('starts with no invented plan rows and projects completed observe history', () => {
    const initial = createStartingState()
    expect(projectOperationalPlanGameplayView(initial).rows).toEqual([])
    const operator = projectOperationalPlanGameplayView(initial).operators.find(
      (entry) => entry.available && entry.qualified
    )!
    const started = applyOperationalPlanStep(initial, {
      kind: 'start',
      operatorRef: operator.id,
      operationKey: 'view-start',
    })
    const observed = applyOperationalPlanStep(started.state!, {
      kind: 'execute_step',
      executionId: started.execution!.executionId,
      stepId: 'observe',
      operationKey: 'view-observe',
    })
    expect(projectOperationalPlanGameplayView(observed.state!).rows[0]).toMatchObject({
      stage: 'awaiting_next',
      completedStepIds: ['observe'],
      nextStepId: 'attest',
      canFallback: false,
    })
    const disconnected = applyOperationalPlanStep(observed.state!, {
      kind: 'station_connected',
      connected: false,
      operationKey: 'view-disconnect',
    })
    expect(projectOperationalPlanGameplayView(disconnected.state!).rows[0]?.canFallback).toBe(true)

    // Disabling leaves the station connected, but attestation still cannot proceed.
    const disabled = {
      ...observed.state!,
      facilityProtectedRemoteWorkStation: {
        ...observed.state!.facilityProtectedRemoteWorkStation!,
        enabled: false,
      },
    }
    expect(projectOperationalPlanGameplayView(disabled)).toMatchObject({
      stationConnected: true,
      rows: [{ canFallback: true }],
    })
  })
})
