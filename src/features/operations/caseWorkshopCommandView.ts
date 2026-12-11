import {
  CASE_WORKSHOP_ORDER_ID,
  evaluateCaseWorkshopOrder,
  readCaseWorkshopCommand,
  type CaseWorkshopAction,
  type CaseWorkshopResult,
} from '../../domain/caseWorkshopCommand'
import { DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY } from '../../domain/departmentCapabilities'
import { lookupDepartmentWorkshopCaseWork } from '../../domain/departmentWorkshopCaseWork'
import type { GameState } from '../../domain/models'

const blockers: Record<string, string> = {
  'workshop-mandate-denied': 'An effective Records and Analysis mandate is required.',
  'workshop-mandate-expired': 'The mandate is outside its authorized campaign weeks.',
  'workshop-issuer-unavailable': 'Mina Park must be available to issue this order.',
  'campaign-ended': 'The campaign has ended.',
  'case-ineligible': 'Research requires an open, unassigned case routed to Records and Analysis.',
  'missing-workload-snapshot': 'Activate the required workshop to submit work.',
  'zero-department-capacity': 'The required department has no workshop capacity.',
  'already-first': 'The order is already first in the queue.',
  'work-order-not-queued': 'Only queued orders can move to the front.',
  'queue-head-blocked': 'The queue must wait for an available slot and operating workshop.',
  'workshop-specialist-required': 'A queued order is waiting for eligible specialist labor.',
  'duplicate-work-order': 'This order has already been submitted.',
  'duplicate-case-workload': 'This case already has a workshop order.',
  'invalid-workshop-state': 'The workshop queue is inconsistent.',
  'missing-work-order': 'The queued order does not match the case mandate.',
}

export function describeCaseWorkshopResult(result: CaseWorkshopResult) {
  if (result.state !== 'blocked')
    return result.state === 'enqueued'
      ? 'Research order queued.'
      : 'Research order moved to the front.'
  const departments = (result.departmentIds ?? []).map(
    (id) =>
      DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY.departments.find((dept) => dept.id === id)?.label ?? id
  )
  const message =
    blockers[result.reason] ?? `Workshop command blocked (${result.reason.replaceAll('-', ' ')}).`
  return departments.length ? `${message} ${departments.join(', ')}.` : message
}

export function getCaseWorkshopCommandView(game: GameState) {
  const command = readCaseWorkshopCommand(game.caseWorkshopCommand)
  if (!command) return null
  const { caseId, departmentId } = command.mandate
  const order = game.departmentWorkshopWorkOrders?.[CASE_WORKSHOP_ORDER_ID]
  const action: CaseWorkshopAction = order ? 'prioritize' : 'submit'
  const result = evaluateCaseWorkshopOrder(game, caseId, action)
  const work = lookupDepartmentWorkshopCaseWork(game, caseId)
  // A saved ID alone cannot establish whose queue position is being shown.
  const matchesCase =
    order?.caseId === caseId &&
    order.departmentId === departmentId &&
    work !== null &&
    order.taskType === work.taskType &&
    order.requiredWork === work.requiredWork
  const queue =
    matchesCase && !(result.state === 'blocked' && result.reason === 'invalid-workshop-state')
      ? game.departmentWorkshopSnapshots?.[departmentId]?.queued
      : undefined
  const index = Array.isArray(queue)
    ? queue.findIndex((item) => item?.workOrderId === CASE_WORKSHOP_ORDER_ID)
    : -1
  return {
    caseId,
    title: game.cases[caseId]?.title ?? caseId,
    issuerName: game.agents[command.mandate.granteeId]?.name,
    departmentLabel:
      DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY.departments.find((dept) => dept.id === departmentId)
        ?.label ?? departmentId,
    action,
    requiredWork: work?.requiredWork,
    position: index < 0 ? null : index + 1,
    blocker: result.state === 'blocked' ? describeCaseWorkshopResult(result) : null,
  }
}
