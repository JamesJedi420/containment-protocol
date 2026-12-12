import type { RunExportPayload } from '../src/app/store/runTransfer'
import { advanceOperationalWeek, openPrimaryNav } from './support/cpApp'
import { expect, test } from './support/gameplayTest'

test('a Haven district window shapes the next incident and survives replay', async ({ page }) => {
  const payload = page.getByRole('textbox', { name: 'Run payload' })
  async function exportRun(): Promise<RunExportPayload> {
    await page.goto('/')
    await page.getByText('Campaign import and export', { exact: true }).click()
    await page.getByRole('button', { name: 'Export Run', exact: true }).click()
    return JSON.parse(await payload.inputValue())
  }
  async function importRun(save: RunExportPayload) {
    await payload.fill(JSON.stringify(save))
    await page.getByRole('button', { name: 'Import Run', exact: true }).click()
    await expect(page.getByText('Run imported.', { exact: true })).toBeVisible()
  }
  const before = await exportRun()
  const schedule = before.game.districtScheduleState!
  expect(schedule.settlementId).toBe('haven')
  before.game.containmentRating = 30
  before.game.agency!.containmentRating = 30
  before.game.config.maxActiveCases = 12

  async function advanceAndReadWindow() {
    await advanceOperationalWeek(page)
    const after = await exportRun()
    const scheduled = Object.values(after.game.cases).find(
      (entry) =>
        !before.game.cases[entry.id] && entry.tags.some((tag) => tag.startsWith('district:'))
    )
    if (!scheduled) throw new Error('No scheduled incident after a low-containment week close.')
    const district = scheduled.tags
      .find((tag) => tag.startsWith('district:'))!
      .slice('district:'.length)
    const band = scheduled.tags
      .find((tag) => tag.startsWith('timeband:'))!
      .slice('timeband:'.length)
    const window = `Schedule: ${schedule.districts[district].label} / ${schedule.timeBands[band].label}`
    await openPrimaryNav(page, 'Cases')
    await page.getByRole('tab', { name: /^All\b/ }).click()
    await page.getByTestId(`case-title-link-${scheduled.id}`).click()
    const profile = page.getByRole('region', { name: 'Encounter profile' })
    await expect(profile.getByText(window, { exact: false })).toBeVisible()
    await expect(profile).not.toContainText('Inputs:')
    return { id: scheduled.id, templateId: scheduled.templateId, tags: scheduled.tags }
  }

  await importRun(before)
  const original = await advanceAndReadWindow()
  await exportRun()
  await importRun(before)
  await page.reload()
  expect(await advanceAndReadWindow()).toEqual(original)
})
