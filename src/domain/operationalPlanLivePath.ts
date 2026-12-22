/**
 * SPE-3807 live Agency/store path for one authored operational plan.
 *
 * Recomputes current lab facts, revalidates the requested step, and persists
 * caller-owned receipts. Does not invent a second procedure engine.
 */

import type { GameState } from './models'
import {
  applyOperationalPlanFallback,
  createOperationalPlanExecution,
  executeOperationalPlanStep,
  interruptOperationalPlan,
  parseFacilityOperationalPlanExecutions,
  type OperationalPlanResult,
} from './operationalPlanExecution'
import { applyProtectedLabStationControl } from './protectedRemoteWorkCellLivePath'

export type OperationalPlanStepCommand =
  | {
      readonly kind: 'start'
      readonly operatorRef: string
      readonly operationKey: string
    }
  | {
      readonly kind: 'execute_step'
      readonly executionId: string
      readonly stepId: string
      readonly operationKey: string
    }
  | {
      readonly kind: 'fallback'
      readonly executionId: string
      readonly operationKey: string
    }
  | {
      readonly kind: 'interrupt'
      readonly executionId: string
      readonly operationKey: string
    }
  | {
      readonly kind: 'refuse'
      readonly executionId: string
      readonly operationKey: string
    }
  | {
      readonly kind: 'station_connected'
      readonly connected: boolean
      readonly operationKey: string
    }

export function applyOperationalPlanStep(
  state: GameState,
  command: OperationalPlanStepCommand
): OperationalPlanResult {
  if (typeof command.operationKey !== 'string' || command.operationKey.trim() === '') {
    return { ok: false, code: 'malformed_input', reasonCodes: ['malformed_input'], state }
  }

  if (command.kind === 'start') {
    const executionId = `clinical-observation-plan:${command.operationKey.trim()}`
    return createOperationalPlanExecution(state, {
      executionId,
      operatorRef: command.operatorRef,
      operationKey: command.operationKey,
    })
  }

  if (command.kind === 'station_connected') {
    if (typeof command.connected !== 'boolean') {
      return { ok: false, code: 'malformed_input', reasonCodes: ['malformed_input'], state }
    }
    const next = applyProtectedLabStationControl(state, {
      control: 'connected',
      value: command.connected,
      operationKey: command.operationKey,
    })
    return { ok: true, state: next, reasonCodes: [] }
  }

  const executions = parseFacilityOperationalPlanExecutions(state.facilityOperationalPlanExecutions)
  const execution =
    executions && Object.hasOwn(executions, command.executionId)
      ? executions[command.executionId]
      : undefined
  if (!execution) {
    return { ok: false, code: 'stale_operation', reasonCodes: ['stale_operation'], state }
  }

  switch (command.kind) {
    case 'execute_step':
      return executeOperationalPlanStep(state, command)
    case 'fallback':
      return applyOperationalPlanFallback(state, command)
    case 'interrupt':
      return interruptOperationalPlan(state, { ...command, reason: 'interrupted' })
    case 'refuse':
      return interruptOperationalPlan(state, { ...command, reason: 'refused' })
    default: {
      const exhaustive: never = command
      return exhaustive
    }
  }
}
