import { expect, test, type Page } from '@playwright/test'
import { createRunExportPayload } from '../src/app/store/runTransfer'
import { createStartingState } from '../src/data/startingState'
import { getProductionRecipe } from '../src/data/production'
import type { GameState } from '../src/domain/models'
import { planPrerequisiteProcessing } from '../src/domain/prerequisiteProcessing'
import {
  createCaseScopedPrerequisiteProcessingOrders,
  createCaseScopedWorkshopFinalizationRequest,
  reserveAndEnqueueCaseScopedPrerequisiteProcessingOrder,
} from '../src/domain/prerequisiteProcessingOrders'
import { createStarterCase } from '../src/domain/templates/startingCases'
import { clearCampaignStorage, CP_GAME_STORAGE_KEY, openFrontDesk } from './support/cpApp'

const caseId = 'case-saved-workshop'
const recipeId = 'ward-seals'

function pendingOrderSave() {
  const game = createStartingState()
  // This imported case owns the request only in the fixture.
  game.cases = {
    // Keep the campaign running after finalization closes its owner.
    'case-quiet-relay': createStarterCase({
      id: 'case-quiet-relay',
      templateId: 'ops-001',
      deadlineRemaining: 8,
    }),
    [caseId]: createStarterCase({
      id: caseId,
      templateId: 'mixed_eclipse_ritual',
      title: 'Saved workshop request',
    }),
  }
  const recipe = getProductionRecipe(recipeId)!
  const departmentId = 'department:procurement-logistics'
  const producer = {
    recipeId: 'reconstitute-warding-resin',
    inputMaterials: [{ materialId: 'pressed_sealant_pellets', quantity: 1 }],
    outputMaterialId: 'warding_resin',
    outputQuantity: 1,
    departmentId,
    taskType: 'procurement_support',
    requiredWork: 1,
  }
  // Fund the replay control through the later week-close expenses.
  game.funding = 500
  if (game.agency) game.agency.funding = game.funding
  game.inventory.warding_resin = 0
  game.inventory.occult_reagents = 2
  game.inventory.pressed_sealant_pellets = 2
  game.departmentWorkshopSnapshots = {
    [departmentId]: { departmentId, slotCapacity: 1, queued: [], active: [], paused: [] },
  }
  const plan = planPrerequisiteProcessing(recipe, game.inventory, [producer])
  game.caseScopedPrerequisiteProcessingOrders = createCaseScopedPrerequisiteProcessingOrders(
    plan,
    caseId,
    game
  )
  const request = createCaseScopedWorkshopFinalizationRequest(plan, caseId, game)
  if (!request || request.requiredWorkOrderIds.length !== 1)
    throw new Error('Expected one prerequisite for the saved request')
  game.cases[caseId].departmentWorkshopFinalizationRequest = request
  const [workOrderId] = request.requiredWorkOrderIds
  const reserved = reserveAndEnqueueCaseScopedPrerequisiteProcessingOrder(game, workOrderId)
  if (reserved.state !== 'reserved-and-enqueued') throw new Error(reserved.reasons.join(', '))
  const payload = createRunExportPayload({
    ...game,
    inventory: { ...reserved.inventory },
    caseScopedPrerequisiteProcessingReservations: reserved.reservations,
    departmentWorkshopWorkOrders: reserved.workshopWorkOrders,
    departmentWorkshopSnapshots: reserved.workshopSnapshots,
  })
  return { payload: JSON.stringify(payload), workOrderId }
}

function savedGame(page: Page): Promise<GameState> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    if (!raw) throw new Error(`Missing persisted campaign at ${key}`)
    return JSON.parse(raw).state.game
  }, CP_GAME_STORAGE_KEY)
}

test('a saved prerequisite queues its dependent Ward Seal Batch exactly once across reload', async ({
  page,
}) => {
  const { payload, workOrderId } = pendingOrderSave()
  await clearCampaignStorage(page)
  await openFrontDesk(page)
  await page.getByText('Campaign import and export', { exact: true }).press('Enter')
  const transfer = page.getByRole('region', { name: 'Run Transfer', exact: true })
  await transfer.getByRole('textbox', { name: 'Run payload' }).fill(payload)
  await transfer.getByRole('button', { name: 'Import Run', exact: true }).press('Enter')
  await expect(transfer.getByRole('status')).toHaveText('Run imported.')
  await page.goto('/fabrication')
  await page.reload()
  const receipt = page.getByText('Inputs: Occult Reagents x1, Warding Resin x1', { exact: true })
  const queue = page.getByRole('button', { name: 'Queue Ward Seal Batch' })
  const advance = page.getByRole('button', { name: 'Advance week', exact: true })
  await expect(queue).toBeDisabled()
  await expect(receipt).toHaveCount(0)
  const pending = await savedGame(page)
  expect(pending.productionQueue).toHaveLength(0)
  expect(pending.departmentWorkshopCompletionOutcomes?.[workOrderId]).toBeUndefined()
  expect(
    pending.caseScopedPrerequisiteProcessingReservations?.[workOrderId]?.inputMaterials
  ).toEqual([{ materialId: 'pressed_sealant_pellets', quantity: 1 }])
  expect(pending.inventory).toMatchObject({
    warding_resin: 0,
    pressed_sealant_pellets: 1,
    occult_reagents: 2,
  })

  await advance.press('Enter')
  await expect(receipt).toBeVisible()
  const queued = await savedGame(page)
  const queueId = queued.cases[caseId].departmentWorkshopFinalizationFabricationQueueId
  expect(queueId).toBeTruthy()
  expect(
    queued.productionQueue.filter((job) => job.recipeId === recipeId).map((job) => job.id)
  ).toEqual([queueId])
  expect(queued.departmentWorkshopCompletionOutcomes?.[workOrderId]?.outcome).toBe('completed')
  expect(queued.caseScopedPrerequisiteProcessingReservations?.[workOrderId]).toBeUndefined()
  expect(queued.inventory).toMatchObject({
    warding_resin: 0,
    pressed_sealant_pellets: 1,
    occult_reagents: 1,
    ward_seals: 0,
  })
  await page.reload()
  await expect(receipt).toHaveCount(1)
  expect(
    (await savedGame(page)).cases[caseId].departmentWorkshopFinalizationFabricationQueueId
  ).toBe(queueId)

  // Restore sufficient stock so a repeated enqueue would succeed and leave evidence.
  await page.goto('/markets-suppliers')
  await page
    .getByRole('listitem')
    .filter({ has: page.getByText('Warding Resin', { exact: true }) })
    .getByRole('button', { name: 'Buy 1 bundle' })
    .click()
  await page.goto('/fabrication')
  await expect(queue).toBeEnabled()
  expect((await savedGame(page)).inventory).toMatchObject({ warding_resin: 1, occult_reagents: 1 })
  await expect(advance).toBeEnabled()
  await advance.press('Enter')
  await expect.poll(async () => (await savedGame(page)).week).toBe(queued.week + 1)
  await expect(advance).toBeEnabled()
  await advance.press('Enter')
  await expect.poll(async () => (await savedGame(page)).week).toBe(queued.week + 2)
  await page.reload()
  await expect(receipt).toHaveCount(0)
  await expect(queue).toBeEnabled()
  const finished = await savedGame(page)
  expect(finished.productionQueue.filter((job) => job.recipeId === recipeId)).toHaveLength(0)
  expect(
    finished.events.filter(
      (event) => event.type === 'production.queue_started' && event.payload.recipeId === recipeId
    )
  ).toHaveLength(1)
  expect(
    finished.events.filter(
      (event) => event.type === 'production.queue_completed' && event.payload.recipeId === recipeId
    )
  ).toHaveLength(1)
  expect(finished.cases[caseId].departmentWorkshopFinalizationFabricationQueueId).toBe(queueId)
  expect(finished.inventory).toMatchObject({
    warding_resin: 1,
    pressed_sealant_pellets: 1,
    occult_reagents: 1,
    ward_seals: 2,
  })
})
