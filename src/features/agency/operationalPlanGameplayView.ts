import type { GameState } from '../../domain/models'
import {
  parseFacilityOperationalPlanExecutions,
  projectOperationalPlanExplainability,
} from '../../domain/operationalPlanExecution'
import { projectProtectedRemoteWorkGameplayView } from './protectedRemoteWorkGameplayView'
import { parseProtectedRemoteWorkStation } from '../../domain/protectedRemoteWorkLab'

function compareCodeUnit(left: string, right: string): number {
  if (left < right) return -1
  if (left > right) return 1
  return 0
}

export type OperationalPlanGameplayView = Readonly<{
  stationAvailable: boolean
  stationConnected: boolean
  canStart: boolean
  startOperationKey: string
  operators: ReturnType<typeof projectProtectedRemoteWorkGameplayView>['operators']
  rows: readonly (ReturnType<typeof projectOperationalPlanExplainability> & {
    readonly operatorRef: string
    readonly canExecuteNext: boolean
    readonly canFallback: boolean
    readonly canInterrupt: boolean
    readonly canRefuse: boolean
  })[]
}>

export function projectOperationalPlanGameplayView(game: GameState): OperationalPlanGameplayView {
  const remote = projectProtectedRemoteWorkGameplayView(game)
  const station = parseProtectedRemoteWorkStation(game.facilityProtectedRemoteWorkStation)
  const executions = parseFacilityOperationalPlanExecutions(game.facilityOperationalPlanExecutions)
  let startSequence = Object.keys(executions ?? {}).length
  let startOperationKey = `agency-plan:${game.week}:${startSequence}`
  while (
    executions &&
    Object.hasOwn(executions, `clinical-observation-plan:${startOperationKey}`)
  ) {
    startSequence += 1
    startOperationKey = `agency-plan:${game.week}:${startSequence}`
  }
  const active = Object.values(executions ?? {}).some((record) =>
    ['ready', 'awaiting_next', 'blocked'].includes(record.stage)
  )
  return {
    stationAvailable: station !== undefined,
    stationConnected: station?.connected === true,
    canStart: station !== undefined && !active,
    startOperationKey,
    operators: remote.operators,
    rows: Object.keys(executions ?? {})
      .sort(compareCodeUnit)
      .map((id) => {
        const record = executions![id]!
        const explained = projectOperationalPlanExplainability(record)
        return {
          ...explained,
          operatorRef: record.operatorRef,
          canExecuteNext: explained.nextStepId !== null,
          canFallback:
            explained.fallbackAvailable &&
            record.completedSteps.length > 0 &&
            station?.connected !== true,
          canInterrupt: ['ready', 'awaiting_next', 'blocked'].includes(record.stage),
          canRefuse: ['ready', 'awaiting_next', 'blocked'].includes(record.stage),
        }
      }),
  }
}
