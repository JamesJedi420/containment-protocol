import { sanitizeAuthorityGraphState } from './authorityGraphPersistence'
import { lookupDepartmentWorkshopCaseWork } from './departmentWorkshopCaseWork'
import { routeAndEnqueueDepartmentWorkshopWorkOrder } from './departmentWorkshopRouting'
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

export function submitCaseWorkshopOrder(game: GameState, caseId: string) {
  const denial = authorizeCaseWorkshopCommand(game, caseId, 'submit')
  if (denial) return { state: 'blocked', reason: denial } as const
  const work = lookupDepartmentWorkshopCaseWork(game, caseId)
  if (!work) return { state: 'blocked', reason: 'case-ineligible' } as const
  const { graph } = sanitizeAuthorityGraphState(game.authorityGraphState)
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
  const reason =
    route.writeResult?.reasons[0]?.code ??
    route.workloadProjections.find((p) => p.state === 'blocked')?.reasons[0]?.code ??
    route.coordination?.reasons[0]?.code ??
    route.routingResolution.blockerCodes[0] ??
    'routing-blocked'
  return { state: 'blocked', reason } as const
}
