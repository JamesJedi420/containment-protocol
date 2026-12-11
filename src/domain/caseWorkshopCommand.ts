import { sanitizeAuthorityGraphState } from './authorityGraphPersistence'
import { lookupDepartmentWorkshopCaseWork } from './departmentWorkshopCaseWork'
import {
  isCanonicalDepartmentWorkshopState,
  readDepartmentWorkshopState,
  prioritizeDepartmentWorkshopWorkOrder,
  isSpecialistLaborConsumeBlocked,
  type DepartmentWorkshopState,
} from './departmentWorkshopQueue'
import { projectWorkshopAllocatedLabor } from './workshopStaffTime'
import { resolveFacilityMaintenanceWeekClose } from './facilityMaintenanceWeekClose'
import {
  projectDepartmentWorkshopRoute,
  routeAndEnqueueDepartmentWorkshopWorkOrder,
} from './departmentWorkshopRouting'
import { getAgentAvailabilityState } from './deploymentReadiness'
import type { GameState } from './models'

export const CASE_WORKSHOP_ORDER_ID = 'workshop:research:case-001'
const scope = {
  granteeId: 'a_mina',
  departmentId: 'department:records-analysis',
  caseId: 'case-001',
  issuedByEvent: 'starter-case-intake',
  issuedWeek: 1,
  // Covers intake and the first week a starter site can finish construction.
  expiresAfterWeek: 3,
} as const

export interface CaseWorkshopCommand {
  actingIssuerId: string
  mandate: typeof scope & {
    status: 'issued' | 'revoked'
    submit: boolean
    prioritize: boolean
  }
}

export function issueStarterWorkshopCommand(): CaseWorkshopCommand {
  return {
    actingIssuerId: scope.granteeId,
    mandate: {
      ...scope,
      status: 'issued',
      submit: true,
      prioritize: true,
    },
  }
}

export function readCaseWorkshopCommand(value: unknown): CaseWorkshopCommand | undefined {
  if (
    !value ||
    typeof value !== 'object' ||
    !('actingIssuerId' in value) ||
    typeof value.actingIssuerId !== 'string' ||
    !('mandate' in value) ||
    !value.mandate ||
    typeof value.mandate !== 'object'
  )
    return undefined
  const grant = value.mandate as Partial<CaseWorkshopCommand['mandate']>
  if (
    grant.caseId !== scope.caseId ||
    grant.departmentId !== scope.departmentId ||
    grant.granteeId !== scope.granteeId ||
    grant.issuedByEvent !== scope.issuedByEvent ||
    grant.issuedWeek !== scope.issuedWeek ||
    (grant.status !== 'issued' && grant.status !== 'revoked') ||
    typeof grant.submit !== 'boolean' ||
    typeof grant.prioritize !== 'boolean' ||
    grant.expiresAfterWeek !== scope.expiresAfterWeek
  )
    return undefined
  return {
    actingIssuerId: value.actingIssuerId,
    mandate: {
      ...scope,
      status: grant.status,
      submit: grant.submit,
      prioritize: grant.prioritize,
      expiresAfterWeek: grant.expiresAfterWeek,
    },
  }
}

export function authorizeCaseWorkshopCommand(
  game: GameState,
  caseId: string,
  action: 'submit' | 'prioritize'
) {
  const command = readCaseWorkshopCommand(game.caseWorkshopCommand)
  if (
    !command ||
    command.mandate.status !== 'issued' ||
    !command.mandate[action] ||
    command.actingIssuerId !== command.mandate.granteeId ||
    command.mandate.caseId !== caseId
  )
    return 'workshop-mandate-denied'
  if (
    !Number.isSafeInteger(game.week) ||
    game.week < command.mandate.issuedWeek ||
    game.week > command.mandate.expiresAfterWeek
  )
    return 'workshop-mandate-expired'
  const issuer = game.agents[command.actingIssuerId]
  if (
    !issuer ||
    issuer.id !== command.actingIssuerId ||
    getAgentAvailabilityState(issuer) !== 'idle'
  )
    return 'workshop-issuer-unavailable'
  if (game.gameOver) return 'campaign-ended'
  return null
}

export type CaseWorkshopAction = 'submit' | 'prioritize'
export type CaseWorkshopResult =
  | { state: 'blocked'; reason: string; departmentIds?: readonly string[] }
  | { state: 'enqueued' | 'prioritized'; workshopState: DepartmentWorkshopState }

export function evaluateCaseWorkshopOrder(
  game: GameState,
  caseId: string,
  action: CaseWorkshopAction
): CaseWorkshopResult {
  if (action !== 'submit' && action !== 'prioritize')
    return { state: 'blocked', reason: 'invalid-action' }
  const denial = authorizeCaseWorkshopCommand(game, caseId, action)
  if (denial) return { state: 'blocked', reason: denial } as const
  const work = lookupDepartmentWorkshopCaseWork(game, caseId)
  if (!work) return { state: 'blocked', reason: 'case-ineligible' } as const
  const { graph } = sanitizeAuthorityGraphState(game.authorityGraphState)
  const current = readDepartmentWorkshopState(game, undefined, graph)
  if (!isCanonicalDepartmentWorkshopState(game, current))
    return { state: 'blocked', reason: 'invalid-workshop-state' }

  if (action === 'prioritize') {
    const order = current.workOrders[CASE_WORKSHOP_ORDER_ID]
    if (
      !order ||
      order.caseId !== caseId ||
      order.departmentId !== work.departmentId ||
      order.taskType !== work.taskType ||
      order.requiredWork !== work.requiredWork
    )
      return { state: 'blocked', reason: 'missing-work-order' }
    const queue = current.snapshots[work.departmentId]?.queued
    const index = queue?.findIndex((item) => item.workOrderId === order.id) ?? -1
    if (!queue || index < 0) return { state: 'blocked', reason: 'work-order-not-queued' }
    if (index === 0) return { state: 'blocked', reason: 'already-first' }
    const ready = projectDepartmentWorkshopRoute(game, work.casePacket, undefined, graph)
    if (ready.state !== 'ready') return routingDenial(ready)
    const slots = current.snapshots[work.departmentId]
    const maintenance = resolveFacilityMaintenanceWeekClose(
      game.facilityLayoutSnapshot,
      game.facilityMaintenanceState,
      game.week
    )
    if (
      slots.active.length >= slots.slotCapacity ||
      maintenance.dependencyAvailability === 'unavailable'
    )
      return { state: 'blocked', reason: 'queue-head-blocked' }
    const labor = projectWorkshopAllocatedLabor(game)
    if (
      queue
        .slice(0, index + 1)
        .some((item) => isSpecialistLaborConsumeBlocked(labor, item.workOrderId))
    )
      return { state: 'blocked', reason: 'workshop-specialist-required' }
    const result = prioritizeDepartmentWorkshopWorkOrder(
      game,
      work.departmentId,
      order.id,
      undefined,
      graph
    )
    if (result.state === 'prioritized')
      return { state: 'prioritized', workshopState: result.workshopState }
    return { state: 'blocked', reason: result.reasons[0]?.code ?? 'invalid-workshop-state' }
  }

  const route = routeAndEnqueueDepartmentWorkshopWorkOrder(
    game,
    {
      workOrderId: CASE_WORKSHOP_ORDER_ID,
      casePacket: work.casePacket,
      requiredWork: work.requiredWork,
    },
    undefined,
    graph
  )
  if (route.writeResult?.state === 'enqueued') {
    return { state: 'enqueued', workshopState: route.writeResult.workshopState } as const
  }
  return routingDenial(route)
}

function routingDenial(
  route: ReturnType<typeof routeAndEnqueueDepartmentWorkshopWorkOrder>
): CaseWorkshopResult {
  const reason =
    route.writeResult?.reasons[0]?.code ??
    route.workloadProjections.find((p) => p.state === 'blocked')?.reasons[0]?.code ??
    route.coordination?.reasons[0]?.code ??
    route.routingResolution.blockerCodes[0] ??
    'routing-blocked'
  return { state: 'blocked', reason, departmentIds: route.coordination?.reasons[0]?.departmentIds }
}
