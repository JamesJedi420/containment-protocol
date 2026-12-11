import {
  getProductionMaterial,
  getProductionRecipe,
  resolveFabricationInputs,
} from '../data/production'
import {
  isCanonicalDepartmentWorkshopState,
  readDepartmentWorkshopState,
} from './departmentWorkshopQueue'
import type { CaseInstance, GameState } from './models'
import {
  planPrerequisiteProcessing,
  type PrerequisiteProcessingRecipe,
} from './prerequisiteProcessing'
import {
  createCaseScopedPrerequisiteProcessingOrders,
  createCaseScopedWorkshopFinalizationRequest,
  registerCaseScopedPrerequisiteProcessingTerminalSignal,
  reserveAndEnqueueCaseScopedPrerequisiteProcessingOrder,
} from './prerequisiteProcessingOrders'

export const ECLIPSE_WARD_RECIPE_ID = 'ward-seals'
const caseId = 'case-003'
const producer = {
  recipeId: 'reconstitute-warding-resin',
  inputMaterials: [{ materialId: 'pressed_sealant_pellets', quantity: 1 }],
  outputMaterialId: 'warding_resin',
  outputQuantity: 1,
  departmentId: 'department:procurement-logistics',
  taskType: 'procurement_support',
  requiredWork: 1,
} as const satisfies PrerequisiteProcessingRecipe

type SupplyDecision =
  | { status: 'hidden' }
  | { status: 'blocked' | 'needs-workshop' | 'pending' | 'accepted'; message: string }
  | { status: 'ready'; message: string; next: GameState }

export function isEclipseWardSupplyRequest(owner: CaseInstance) {
  return (
    owner.id === caseId &&
    owner.templateId === 'mixed_eclipse_ritual' &&
    owner.departmentWorkshopFinalizationRequest?.purpose === 'incident-supply' &&
    owner.departmentWorkshopFinalizationRequest.finalRecipeId === ECLIPSE_WARD_RECIPE_ID
  )
}

/** Evaluate against current stock and workshop state both at display time and on submit. */
export function evaluateEclipseWardSupply(game: GameState): SupplyDecision {
  const owner = game.cases[caseId]
  const recipe = getProductionRecipe(ECLIPSE_WARD_RECIPE_ID)
  if (
    !recipe ||
    !owner ||
    owner.id !== caseId ||
    owner.templateId !== 'mixed_eclipse_ritual' ||
    (owner.status !== 'open' && owner.status !== 'in_progress') ||
    game.gameOver
  )
    return { status: 'hidden' }

  const request = owner.departmentWorkshopFinalizationRequest
  if (request && isEclipseWardSupplyRequest(owner)) {
    if (owner.departmentWorkshopFinalizationFabricationQueueId)
      return { status: 'accepted', message: 'The Riverfront supply request entered Fabrication.' }
    if (
      request.requiredWorkOrderIds.some(
        (id) => game.caseScopedPrerequisiteProcessingTerminalSignals?.[id]
      )
    )
      return {
        status: 'blocked',
        message: 'Workshop processing stopped for the Riverfront supply request.',
      }
    if (owner.departmentWorkshopFinalizationHandoff)
      return {
        status: 'pending',
        message: 'Processing complete. Fabrication is waiting for funds or materials.',
      }
    const [id] = request.requiredWorkOrderIds
    const lanes = game.departmentWorkshopSnapshots?.[producer.departmentId]
    const lane = (['active', 'queued', 'paused'] as const).find((key) =>
      lanes?.[key].some((item) => item.workOrderId === id)
    )
    if (!lane || !game.caseScopedPrerequisiteProcessingReservations?.[id])
      return {
        status: 'blocked',
        message: 'The Riverfront supply request is missing its reserved workshop order.',
      }
    return {
      status: 'pending',
      message: `Workshop ${lane}: one Pressed Sealant Pellet reserved for one Warding Resin.`,
    }
  }
  const inputs = resolveFabricationInputs(recipe, game.inventory)
  if (!inputs.valid || !inputs.missing.some((row) => row.materialId === producer.outputMaterialId))
    return { status: 'hidden' }
  if (
    request ||
    owner.departmentWorkshopFinalizationHandoff ||
    owner.departmentWorkshopFinalizationFabricationQueueId
  )
    return { status: 'blocked', message: 'This incident already has a workshop request.' }
  if (
    !getProductionMaterial(producer.outputMaterialId) ||
    !producer.inputMaterials.every((row) => getProductionMaterial(row.materialId))
  )
    return { status: 'blocked', message: 'The processing recipe contains an unknown material.' }
  const plan = planPrerequisiteProcessing(recipe, game.inventory, [producer])
  if (plan.state === 'blocked') {
    const reason = plan.reasons[0]
    const missing = reason && getProductionMaterial(reason.materialId)
    return {
      status: 'blocked',
      message: missing
        ? `Processing needs ${missing.name} in stock.`
        : 'The processing requirements cannot be fulfilled.',
    }
  }
  if (!isCanonicalDepartmentWorkshopState(game, readDepartmentWorkshopState(game)))
    return { status: 'blocked', message: 'The current workshop records cannot accept this order.' }
  const orders = createCaseScopedPrerequisiteProcessingOrders(plan, caseId, game)
  const finalRequest = createCaseScopedWorkshopFinalizationRequest(plan, caseId, game)
  if (!finalRequest || finalRequest.requiredWorkOrderIds.length !== 1)
    return { status: 'blocked', message: 'The prerequisite order could not be prepared.' }
  const [id] = finalRequest.requiredWorkOrderIds
  if (game.caseScopedPrerequisiteProcessingOrders?.[id])
    return { status: 'blocked', message: 'This processing order already exists.' }
  const allOrders = { ...game.caseScopedPrerequisiteProcessingOrders, ...orders }
  const reserved = reserveAndEnqueueCaseScopedPrerequisiteProcessingOrder(
    { ...game, caseScopedPrerequisiteProcessingOrders: allOrders },
    id
  )
  if (reserved.state !== 'reserved-and-enqueued') {
    if (reserved.reasons.includes('missing-workshop-snapshot'))
      return {
        status: 'needs-workshop',
        message: 'Activate the Procurement and Logistics workshop to process Warding Resin.',
      }
    return { status: 'blocked', message: 'The workshop cannot accept this processing order.' }
  }
  return {
    status: 'ready',
    message:
      'Reserve one Pressed Sealant Pellet to process Warding Resin. Fabrication will queue one Ward Seal Batch for the incident when funding and materials are available.',
    next: {
      ...game,
      cases: {
        ...game.cases,
        [caseId]: {
          ...owner,
          departmentWorkshopFinalizationRequest: { ...finalRequest, purpose: 'incident-supply' },
        },
      },
      inventory: { ...reserved.inventory },
      caseScopedPrerequisiteProcessingOrders: allOrders,
      caseScopedPrerequisiteProcessingReservations: reserved.reservations,
      departmentWorkshopWorkOrders: reserved.workshopWorkOrders,
      departmentWorkshopSnapshots: reserved.workshopSnapshots,
    },
  }
}

/** A successful field mission cancels its still-reserved supply work. Completed work wins. */
export function cancelResolvedEclipseSupply(
  previous: GameState,
  current: GameState,
  resolvedCaseIds: readonly string[]
) {
  if (!resolvedCaseIds.includes(caseId) || current.cases[caseId]?.status !== 'resolved') return
  const owner = previous.cases[caseId]
  if (!owner || !isEclipseWardSupplyRequest(owner)) return
  const id = owner.departmentWorkshopFinalizationRequest?.requiredWorkOrderIds[0]
  if (!id || !current.caseScopedPrerequisiteProcessingReservations?.[id]) return
  const result = registerCaseScopedPrerequisiteProcessingTerminalSignal(
    { ...current, cases: previous.cases },
    id,
    'cancelled',
    previous.week
  )
  if (result.registeredWorkOrderIds.length) return result.signals
}
