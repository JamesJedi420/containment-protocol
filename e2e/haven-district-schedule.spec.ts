import { runTransferControls } from './support/runTransferControls'
import { advanceOperationalWeek, openPrimaryNav } from './support/cpApp'
import { expect, test, type Page } from './support/gameplayTest'

async function openEncounterProfile(page: Page, incidentId: string) {
  await openPrimaryNav(page, 'Cases')
  await page.getByRole('tab', { name: /^All\b/ }).click()
  await page.getByTestId(`case-title-link-${incidentId}`).click()
  return page.getByRole('region', { name: 'Encounter profile' })
}

for (const [band, seed] of [
  ['afternoon', 3],
  ['night', 15],
] as const) {
  test(`dock unloading during the ${band} incident window`, async ({ page }) => {
    const { exportRun, importRun } = runTransferControls(page)
    const before = await exportRun()
    before.game.rngSeed = seed
    before.game.containmentRating = 30
    before.game.agency!.containmentRating = 30
    before.game.config.maxActiveCases = 12
    await importRun(before)
    await page.reload()
    await advanceOperationalWeek(page)

    const after = await exportRun()
    const incident = Object.values(after.game.cases).find(
      (entry) => !before.game.cases[entry.id] && entry.tags.includes('district:docks')
    )
    if (!incident) throw new Error('Expected a dock incident at week close')
    expect(incident.tags).toContain(`timeband:${band}`)
    expect(incident.tags.includes('schedule-event:docks_unloading')).toBe(band === 'night')
    const profile = await openEncounterProfile(page, incident.id)
    const schedule = before.game.districtScheduleState!
    await expect(profile).toContainText(
      `Schedule: ${schedule.districts.docks.label} / ${schedule.timeBands[band].label}`
    )
    if (band === 'night') await expect(profile).toContainText('docks_unloading')
    else await expect(profile).not.toContainText('docks_unloading')
  })
}

test('a Haven district window shapes the next incident and survives replay', async ({ page }) => {
  const { exportRun, importRun } = runTransferControls(page)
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
    const profile = await openEncounterProfile(page, scheduled.id)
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
