import { test, expect } from '@playwright/test'
import {
  attachPageErrorProbe,
  clearCampaignStorage,
  CP_GAME_STORAGE_KEY,
  expectNoPageErrors,
  openFrontDesk,
  openFutureExpansionNav,
} from './support/cpApp'

test('Agency revalidates a later plan step, holds on stale station conditions, and restores receipts', async ({
  page,
}) => {
  const probe = attachPageErrorProbe(page)
  try {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    await openFutureExpansionNav(page, 'Agency')
    const panel = page.getByRole('article', { name: 'Observation sequence plan' })
    await panel
      .getByRole('radio', { name: /— qualified, available/ })
      .first()
      .check()
    await panel
      .getByRole('button', { name: 'Brief operator and start observation sequence' })
      .click()
    await expect(panel.getByRole('status')).toContainText('plan ready')
    await panel.getByRole('button', { name: 'Execute observe' }).click()
    await expect(panel.getByRole('status')).toContainText('observe completed')
    await panel.getByRole('button', { name: 'Disconnect observation station' }).click()
    await panel.getByRole('button', { name: 'Execute attest' }).click()
    await expect(panel.getByRole('status')).toContainText('stale conditions')
    await expect(panel).toContainText('Current blockers: station disconnected')
    await panel.getByRole('button', { name: 'Hold attestation and end plan' }).click()
    await expect(panel.getByRole('status')).toContainText('hold attest')
    const saved = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).state.game,
      CP_GAME_STORAGE_KEY
    )
    const plan = Object.values(saved.facilityOperationalPlanExecutions)[0] as {
      stage: string
      completedSteps: { stepId: string; receipt: { consequenceApplied: boolean } }[]
    }
    expect(plan.stage).toBe('fallback_held')
    expect(plan.completedSteps).toEqual([
      expect.objectContaining({
        stepId: 'observe',
        receipt: expect.objectContaining({ consequenceApplied: true }),
      }),
    ])
    await page.reload()
    await openFutureExpansionNav(page, 'Agency')
    await expect(panel).toContainText('fallback held')
    await expect(panel).toContainText('Completed steps: observe.')
    const restored = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).state.game,
      CP_GAME_STORAGE_KEY
    )
    expect(restored.facilityOperationalPlanExecutions).toEqual(
      saved.facilityOperationalPlanExecutions
    )
    expectNoPageErrors(probe)
  } finally {
    probe.dispose()
  }
})
