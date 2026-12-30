import { test, expect } from './support/gameplayTest'
import type { RunExportPayload } from '../src/app/store/runTransfer'
import {
  buildRecruitmentGenerationState,
  generateCandidates,
} from '../src/domain/sim/candidateGenerator'
import { getXpThresholdForLevel } from '../src/domain/progression'
import { createStarterCase } from '../src/domain/templates/startingCases'
import {
  advanceOperationalWeek,
  assignFirstOpenTriageCase,
  attachPageErrorProbe,
  buyAgencyMaintenancePackage,
  clearCampaignStorage,
  CP_GAME_STORAGE_KEY,
  expectNoPageErrors,
  launchContractFromMissionBoard,
  openContainmentSiteAndIncidentDesk,
  openFrontDesk,
  openPrimaryNav,
} from './support/cpApp'

test.describe('SPE-3458 / SPE-3481 / SPE-3482 / SPE-3483 CP Chromium player smokes', () => {
  test('SPE-2711 describes unavailable Continue on a fresh Main Menu', async ({ page }) => {
    await page.goto('/main-menu')
    const heading = page.getByRole('heading', { name: 'Main Menu' })
    await expect(heading).toBeFocused()
    await expect(heading).toHaveAccessibleDescription('No campaign is ready to continue.')

    const continueButton = page.getByRole('button', { name: 'Continue', exact: true })
    await expect(continueButton).toBeDisabled()
    await expect(continueButton).toHaveAccessibleDescription('No campaign is ready to continue.')
    await expect(page.getByRole('status')).toHaveText('No campaign is ready to continue.')

    const settings = page.getByRole('button', { name: 'Settings', exact: true })
    await page.keyboard.press('Tab')
    await expect(settings).toBeFocused()

    const menuUrl = page.url()
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(heading).toBeFocused()
    await expect(heading).toHaveAccessibleDescription('No campaign is ready to continue.')
    await expect(page).toHaveURL(menuUrl)
    await page.keyboard.press('Tab')
    await expect(settings).toBeFocused()
  })

  test('SPE-2711 restores the Main Menu link after browser Back even after reload', async ({
    page,
  }) => {
    await page.goto('/')
    await openFrontDesk(page)
    const opener = page.getByRole('link', { name: 'Main Menu', exact: true })
    const heading = page.getByRole('heading', { name: 'Main Menu', exact: true })
    await opener.focus()
    await page.keyboard.press('Enter')
    await expect(heading).toBeFocused()

    await page.goBack()
    await expect(opener).toBeFocused()
    await page.goForward()
    await expect(heading).toBeFocused()
    await page.reload()
    await expect(heading).toBeFocused()
    await page.goBack()
    await expect(opener).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(heading).toBeFocused()
  })

  test('SPE-2711 restores Continue focus on browser Back after resuming a campaign', async ({
    page,
  }) => {
    await clearCampaignStorage(page)
    await advanceOperationalWeek(page)
    const opener = page.getByRole('link', { name: 'Main Menu', exact: true })
    const heading = page.getByRole('heading', { name: 'Main Menu', exact: true })
    const continueButton = page.getByRole('button', { name: 'Continue', exact: true })
    const overview = page.getByRole('region', { name: 'Operations hub overview' })

    await opener.focus()
    await page.keyboard.press('Enter')
    await expect(heading).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(continueButton).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(overview).toBeVisible()

    await page.goBack()
    await expect(continueButton).toBeFocused()
    await page.goForward()
    await expect(overview).toBeVisible()
    await page.goBack()
    await expect(continueButton).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(overview).toBeVisible()
  })

  test('SPE-2711 describes an unconfirmed save after Main Menu reload', async ({ page }) => {
    await clearCampaignStorage(page)
    await advanceOperationalWeek(page)
    await page.getByRole('link', { name: 'Main Menu', exact: true }).press('Enter')
    const continueButton = page.getByRole('button', { name: 'Continue', exact: true })
    await expect(continueButton).toBeEnabled()
    const saved = await page.evaluate((key) => localStorage.getItem(key), CP_GAME_STORAGE_KEY)
    expect(saved).not.toBeNull()

    await page.reload()
    const heading = page.getByRole('heading', { name: 'Main Menu' })
    await expect(heading).toBeFocused()
    await expect(heading).toHaveAccessibleDescription('A saved campaign could not be confirmed.')
    await expect(continueButton).toBeDisabled()
    await expect(continueButton).toHaveAccessibleDescription(
      'A saved campaign could not be confirmed.'
    )
    await expect(page.getByRole('status')).toHaveText('A saved campaign could not be confirmed.')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Settings', exact: true })).toBeFocused()
    expect(await page.evaluate((key) => localStorage.getItem(key), CP_GAME_STORAGE_KEY)).toBe(saved)
  })

  test('SPE-2711 opens and dismisses Main Menu Credits with focus return', async ({ page }) => {
    await clearCampaignStorage(page)
    await advanceOperationalWeek(page)
    await page.getByRole('link', { name: 'Main Menu' }).click()
    await expect(page.getByRole('heading', { name: 'Main Menu' })).toBeFocused()
    const campaign = await page.evaluate((key) => localStorage.getItem(key), CP_GAME_STORAGE_KEY)
    expect(campaign).not.toBeNull()

    const continueButton = page.getByRole('button', { name: 'Continue' })
    const creditsButton = page.getByRole('button', { name: 'Credits', exact: true })
    const credits = page.getByRole('dialog', { name: 'Credits' })
    const closeCredits = credits.getByRole('button', { name: 'Close credits' })

    await page.keyboard.press('Tab')
    await expect(continueButton).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(creditsButton).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(credits).toBeVisible()
    await expect(credits).toHaveAccessibleDescription(
      'Copyright © 2026 JamesJedi420. All rights reserved.'
    )
    await expect(
      credits.getByText('Copyright © 2026 JamesJedi420. All rights reserved.')
    ).toBeVisible()
    await expect(closeCredits).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(credits).toBeHidden()
    await expect(creditsButton).toBeFocused()

    await page.keyboard.press('Enter')
    await expect(closeCredits).toBeFocused()
    await page.keyboard.press('Alt+Shift+KeyX')
    await expect(credits).toBeHidden()
    await expect(creditsButton).toBeFocused()

    await creditsButton.click()
    await expect(closeCredits).toBeFocused()
    await closeCredits.click()
    await expect(credits).toBeHidden()
    await expect(creditsButton).toBeFocused()
    await expect(page).toHaveURL(/\/main-menu$/)
    expect(await page.evaluate((key) => localStorage.getItem(key), CP_GAME_STORAGE_KEY)).toBe(
      campaign
    )

    await continueButton.click()
    await expect(page.getByRole('region', { name: 'Operations hub overview' })).toBeVisible()
  })

  test('SPE-2711 explains browser Exit and restores Main Menu focus', async ({ page }) => {
    await clearCampaignStorage(page)
    await advanceOperationalWeek(page)
    await page.getByRole('link', { name: 'Main Menu' }).click()
    await expect(page.getByRole('heading', { name: 'Main Menu' })).toBeFocused()
    const campaign = await page.evaluate((key) => localStorage.getItem(key), CP_GAME_STORAGE_KEY)
    expect(campaign).not.toBeNull()

    const exit = page.getByRole('button', { name: 'Exit', exact: true })
    const dialog = page.getByRole('dialog', { name: 'Exit game' })
    const stay = dialog.getByRole('button', { name: 'Stay in game' })
    for (const name of ['Continue', 'Settings', 'Credits', 'Exit']) {
      await page.keyboard.press('Tab')
      await expect(page.getByRole('button', { name, exact: true })).toBeFocused()
    }
    await page.keyboard.press('Enter')
    await expect(dialog).toHaveAccessibleDescription('To exit the game, close this browser tab.')
    await expect(stay).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(exit).toBeFocused()

    await exit.click()
    await stay.click()
    await expect(dialog).toBeHidden()
    await expect(exit).toBeFocused()
    await expect(page).toHaveURL(/\/main-menu$/)
    expect(await page.evaluate((key) => localStorage.getItem(key), CP_GAME_STORAGE_KEY)).toBe(
      campaign
    )
  })

  test('SPE-2711 restores Main Menu keyboard focus when Continue rejects a changed save', async ({
    page,
    context,
  }) => {
    await clearCampaignStorage(page)
    await advanceOperationalWeek(page)
    const originalSave = await page.evaluate(
      (key) => localStorage.getItem(key),
      CP_GAME_STORAGE_KEY
    )
    expect(originalSave).not.toBeNull()

    await page.getByRole('link', { name: 'Main Menu' }).click()
    const heading = page.getByRole('heading', { name: 'Main Menu' })
    const continueButton = page.getByRole('button', { name: 'Continue' })
    await expect(heading).toBeFocused()
    await expect(continueButton).toBeEnabled()
    await expect(continueButton).toHaveAccessibleDescription('')

    const otherTab = await context.newPage()
    await otherTab.goto('/')
    await advanceOperationalWeek(otherTab)
    const changedSave = await otherTab.evaluate(
      (key) => localStorage.getItem(key),
      CP_GAME_STORAGE_KEY
    )
    expect(changedSave).not.toBeNull()
    expect(changedSave).not.toBe(originalSave)
    await otherTab.close()

    await page.keyboard.press('Tab')
    await expect(continueButton).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/main-menu$/)
    await expect(continueButton).toBeDisabled()
    await expect(page.getByText('A saved campaign could not be confirmed.')).toBeVisible()
    await expect(continueButton).toHaveAccessibleDescription(
      'A saved campaign could not be confirmed.'
    )
    await expect(heading).toBeFocused()
    await expect(heading).toHaveAccessibleDescription('A saved campaign could not be confirmed.')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused()
    expect(await page.evaluate((key) => localStorage.getItem(key), CP_GAME_STORAGE_KEY)).toBe(
      changedSave
    )
  })

  test('SPE-1354 opens eligible first-campaign evidence and triage from Needs Attention', async ({
    page,
    browser,
  }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    const dossier = page.getByRole('region', { name: 'First anomalous dossier' })
    const title = await dossier.getByRole('heading').innerText()
    await expect(dossier.getByText(/Intel confidence \d+%/)).toBeVisible()
    await expect(
      page.locator('details', { hasText: 'How the first week works' })
    ).not.toHaveAttribute('open')
    const opener = dossier.getByRole('link', { name: 'Review dossier and triage' })
    const saveBeforeNavigation = await page.evaluate(
      (key) => localStorage.getItem(key),
      CP_GAME_STORAGE_KEY
    )
    await opener.press('Enter')

    const triage = page.getByRole('region', { name: `Case triage detail: ${title}` })
    await expect(triage).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(triage.getByRole('link', { name: title, exact: true })).toBeFocused()

    const intelOpener = triage.getByRole('link', { name: 'Open intel dossier' })
    await intelOpener.press('Enter')
    const intelHeading = page
      .getByRole('region', { name: 'Intel dossier' })
      .getByRole('heading', { name: title, exact: true })
    await expect(intelHeading).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(
      page.getByRole('region', { name: 'Intel analysis layout' }).getByRole('link').first()
    ).toBeFocused()

    await page.goBack()
    await expect(intelOpener).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(triage.locator(':focus')).toBeVisible()
    await page.goForward()
    await expect(intelHeading).toBeVisible()
    await expect(intelHeading).not.toBeFocused()
    const directPage = await browser.newPage()
    await directPage.goto(page.url())
    const directHeading = directPage
      .getByRole('region', { name: 'Intel dossier' })
      .getByRole('heading', { name: title, exact: true })
    await expect(directHeading).toBeVisible()
    await expect(directHeading).not.toBeFocused()
    await directPage.close()
    await page
      .getByRole('navigation', { name: 'Navigation history' })
      .getByRole('button', { name: 'Back', exact: true })
      .press('Enter')
    await expect(intelOpener).toBeFocused()

    const caseSearch = page
      .getByRole('region', { name: 'Case filters' })
      .getByRole('searchbox', { name: 'Search', exact: true })
    const history = page.getByRole('navigation', { name: 'Navigation history' })
    const back = history.getByRole('button', { name: 'Back', exact: true })
    const forward = history.getByRole('button', { name: 'Forward', exact: true })
    for (const search of [title, title.split(' ')[0], title]) {
      await caseSearch.fill(search)
      await expect(page).toHaveURL(/[?&]q=/)
      await page.goBack()
      await expect(opener).toBeFocused()
      await expect(forward).toBeEnabled()
      await page.keyboard.press('Shift+Tab')
      await expect(page.getByRole('link', { name: 'Review routing', exact: true })).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(opener).toBeFocused()
      await page.goForward()
      await expect(triage).toBeVisible()
      await expect(caseSearch).toHaveValue(search)
      await expect(page.locator('#main-content')).toBeFocused()
      await expect(triage).not.toBeFocused()
      await expect(back).toBeEnabled()
      await back.press('Enter')
      await expect(opener).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(triage).toBeFocused()
    }
    expect(await page.evaluate((key) => localStorage.getItem(key), CP_GAME_STORAGE_KEY)).toBe(
      saveBeforeNavigation
    )

    await triage.getByRole('button', { name: 'Defer', exact: true }).press('Enter')
    const clearDisposition = triage.getByRole('button', { name: 'Clear disposition' })
    await expect(clearDisposition).toBeVisible()
    await clearDisposition.click()
    await triage.getByRole('button', { name: 'Assign Night Watch', exact: true }).click()

    await page.goBack()
    await openFrontDesk(page)
    await expect(dossier).toBeVisible()
    const nextTitle = await dossier.getByRole('heading').innerText()
    expect(nextTitle).not.toBe(title)
    await expect(page.locator('#main-content')).toBeFocused()
    await opener.press('Enter')
    const nextTriage = page.getByRole('region', { name: `Case triage detail: ${nextTitle}` })
    await expect(nextTriage).toBeFocused()

    await page.goto(page.url())
    await expect(nextTriage).toBeVisible()
    await expect(nextTriage).not.toBeFocused()
  })

  test('SPE-1354 preserves Week 1 planning with no eligible dossier after import and reload', async ({
    page,
  }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    const dossier = page.getByRole('region', { name: 'First anomalous dossier' })
    await expect(dossier).toBeVisible()

    await page.getByText('Campaign import and export', { exact: true }).click()
    const payload = page.getByRole('textbox', { name: 'Run payload' })
    await page.getByRole('button', { name: 'Export Run', exact: true }).click()
    const exported: RunExportPayload = JSON.parse(await payload.inputValue())
    expect(Object.keys(exported.game.cases).length).toBeGreaterThan(0)
    // The importer restores starter cases for an empty map. Resolved cases survive import
    // and are excluded by the ordinary dossier selector.
    const cases = Object.fromEntries(
      Object.entries(exported.game.cases).map(([id, entry]) => [
        id,
        { ...entry, status: 'resolved', assignedTeamIds: [] },
      ])
    )
    await payload.fill(JSON.stringify({ ...exported, game: { ...exported.game, cases } }))
    await page.getByRole('button', { name: 'Import Run', exact: true }).click()
    await expect(page.getByText('Run imported.', { exact: true })).toBeVisible()
    const imported: RunExportPayload = JSON.parse(await payload.inputValue())
    expect(Object.keys(imported.game.cases).sort()).toEqual(Object.keys(cases).sort())
    for (const entry of Object.values(imported.game.cases)) {
      expect(entry.status).toBe('resolved')
    }

    const guidance = page
      .getByRole('region', { name: 'Needs Attention' })
      .getByText(/No anomalous dossier is available/)
    await expect(guidance).toBeVisible()
    await expect(dossier).toHaveCount(0)
    await page.reload()
    await openFrontDesk(page)
    await expect(guidance).toBeVisible()
    await expect(dossier).toHaveCount(0)
    await expect(page.getByText('How the first week works', { exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Review routing', exact: true }).click()
    await expect(page).toHaveURL(/\/cases$/)
    await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('open')
    await expect(page.getByRole('region', { name: 'No matching cases' })).toBeVisible()
  })

  test('SPE-3768 keeps a fifth deferred mission actionable after reload', async ({ page }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    await advanceOperationalWeek(page)
    const opportunity = page.getByRole('region', { name: 'Staffing readiness opportunity' })
    await expect(opportunity).toHaveCount(0)

    await openPrimaryNav(page, 'Cases')
    const title = 'Eclipse Ritual at the Riverfront'
    await page.getByRole('button', { name: `Select ${title} for triage detail` }).press('Enter')
    const triage = page.getByRole('region', { name: `Case triage detail: ${title}` })
    await triage.getByRole('button', { name: 'Defer', exact: true }).press('Enter')
    await expect(triage.getByRole('button', { name: 'Clear disposition' })).toBeVisible()
    await openPrimaryNav(page, 'Operations Desk')
    await expect(opportunity).toContainText(`Deferred: ${title}`)
    await page.reload()
    await expect(opportunity).toContainText(`Deferred: ${title}`)
    await expect(opportunity).toContainText(
      '1 hard-blocked team pairing, 1 blocked or deferred mission'
    )
    await expect(page.getByRole('region', { name: 'Operations queues' })).toContainText(
      '1 blocked team pairing, 1 mission routing issue'
    )
    const review = opportunity.getByRole('link', { name: `Review deferral: ${title}` })
    await review.press('Enter')
    await expect(page).toHaveURL(/\/cases\?case=case-003$/)
    await expect(triage).toBeFocused()
    const clear = triage.getByRole('button', { name: 'Clear disposition' })
    await expect(clear).toBeVisible()
    await clear.press('Enter')
    await expect(clear).toHaveCount(0)
    await openPrimaryNav(page, 'Operations Desk')
    await expect(opportunity).toContainText(`Blocked: ${title}`)
    await expect(review).toHaveCount(0)
    await opportunity.getByRole('link', { name: 'Open teams' }).press('Enter')
    await expect(page).toHaveURL(/\/teams$/)
  })

  test('startup and player-visible navigation', async ({ page }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await openPrimaryNav(page, 'Cases')
      await expect(page).toHaveURL(/\/cases/)
      await expect(
        page.getByRole('heading', { name: /Cases|Mission|Triage/i }).first()
      ).toBeVisible()
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('SPE-1354 carries unresolved cases into the next week and through reload', async ({
    page,
  }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    await advanceOperationalWeek(page)
    const campaign = page.getByRole('region', { name: 'Current campaign state' })
    const pressure = campaign.getByRole('listitem').filter({
      has: page.getByText('Black Budget Programs pressure rising', { exact: true }),
    })
    const loss =
      'Week 1 report · Standing fell from 0 to -3 after The Whispering Archive escalated.'
    await expect(pressure).toContainText(loss)
    await page.reload()
    await expect(pressure).toContainText(loss)
    const response = pressure.getByRole('button', { name: 'Set Counter-Intelligence Posture' })
    await response.focus()
    await expect(response).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(campaign.getByText('Black Budget Programs response posture set')).toBeVisible()
    await expect(pressure).toHaveCount(0)
    const report = page.getByRole('region', { name: 'Latest report' })
    const carryover = report.getByRole('list', { name: 'Unresolved cases' })
    const expired = carryover.getByRole('listitem').filter({
      hasText: /Deadline expired\. Stage 1 → 3\. Case funding impact: -\d+\./,
    })
    await expect(expired).toHaveCount(1)
    await expect(expired).toBeVisible()
    const expiredAction = await expired
      .getByRole('link', { name: /^Review triage: / })
      .getAttribute('aria-label')
    expect(expiredAction).toBeTruthy()
    await advanceOperationalWeek(page)
    await expect(report.getByRole('link', { name: 'Week 2', exact: true })).toBeVisible()
    const sameCase = carryover.getByRole('listitem').filter({
      has: page.getByRole('link', { name: expiredAction!, exact: true }),
    })
    await expect(sameCase).toContainText(
      /Stage 3 → 5\. Deadline expired\. Case funding impact: -\d+\./
    )
    const completedWeekTotals = report.getByText(/^Week 2 totals: \d+ resolved, /)
    const currentCasesHeading = report.getByRole('heading', { name: 'Current unresolved cases' })
    await expect(completedWeekTotals).toBeVisible()
    await expect(currentCasesHeading).toBeVisible()
    await expect(carryover.getByText(/^Since the previous report:/).first()).toBeVisible()
    const triage = carryover.getByRole('link', { name: /^Review triage: / }).first()
    await expect(triage).toBeVisible()
    const name = await triage.getAttribute('aria-label')
    expect(name).toBeTruthy()
    const title = name!.replace('Review triage: ', '')
    const summary = await carryover.innerText()

    await page.reload()
    await expect(completedWeekTotals).toBeVisible()
    await expect(currentCasesHeading).toBeVisible()
    await expect(carryover).toHaveText(summary, { useInnerText: true })
    const row = carryover.getByRole('listitem').filter({
      has: page.getByRole('link', { name: `Review triage: ${title}`, exact: true }),
    })
    const timing = row.getByText(/^Open · \d+ weeks? remaining to act$/)
    await expect(timing).toBeVisible()
    await triage.focus()
    await expect(triage).toBeFocused()
    await expect(triage).toHaveAccessibleDescription(await timing.innerText())
    await page.keyboard.press('Enter')
    await expect(page.getByRole('region', { name: `Case triage detail: ${title}` })).toBeFocused()
  })

  test('SPE-1354 focuses the case queue from the report overflow link', async ({ page }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    await page.getByText('Campaign import and export', { exact: true }).click()
    const payload = page.getByRole('textbox', { name: 'Run payload' })
    await page.getByRole('button', { name: 'Export Run', exact: true }).click()
    const exported: RunExportPayload = JSON.parse(await payload.inputValue())
    const cases = Object.fromEntries(
      [1, 2, 3, 4].map((number) => {
        const id = `case-report-overflow-${number}`
        return [
          id,
          { ...createStarterCase({ id, templateId: 'ops-001' }), title: `Relay ${number}` },
        ]
      })
    )
    await payload.fill(JSON.stringify({ ...exported, game: { ...exported.game, cases } }))
    await page.getByRole('button', { name: 'Import Run', exact: true }).click()
    await expect(page.getByText('Run imported.', { exact: true })).toBeVisible()
    await advanceOperationalWeek(page)
    await page.reload()
    await expect(page.getByText(/Week 2\s*\/\s*Active cap/i).first()).toBeVisible()

    const report = page.getByRole('region', { name: 'Latest report' })
    const reportRows = report.getByRole('list', { name: 'Unresolved cases' }).getByRole('listitem')
    await expect(reportRows).toHaveCount(3)
    for (const row of await reportRows.all()) {
      const timing = row.getByText(/^Open · \d+ weeks? remaining to act$/)
      const link = row.getByRole('link', { name: /^Review triage: / })
      const timingId = await timing.getAttribute('id')
      expect(timingId).toBeTruthy()
      await expect(link).toHaveAttribute('aria-describedby', timingId!)
      await expect(link).toHaveAccessibleDescription(await timing.innerText())
    }
    const openBoard = report.getByRole('link', { name: 'Open Cases board (4 unresolved)' })
    await openBoard.press('Enter')
    await expect(page).toHaveURL(/\/cases$/)
    const queue = page.getByRole('region', { name: 'Case triage queue' })
    await expect(queue).toBeFocused()
    const rows = queue.getByRole('list', { name: 'Triage list' })
    for (const entry of Object.values(cases)) {
      await expect(rows.getByRole('link', { name: entry.title, exact: true })).toBeVisible()
    }
    await page.keyboard.press('Tab')
    await expect(rows.getByRole('link').first()).toBeFocused()

    // History traversal uses route focus. The queue handoff applies to a fresh link activation.
    await page.goBack()
    await expect(openBoard).toBeVisible()
    await expect(page.getByRole('main')).toBeFocused()
    await page.goForward()
    await expect(queue).toBeVisible()
    await expect(page.getByRole('main')).toBeFocused()
  })

  test('SPE-1354 carries a player-directed relationship change through week close and reload', async ({
    page,
  }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    await page.getByText('Campaign import and export', { exact: true }).click()
    const payload = page.getByRole('textbox', { name: 'Run payload' })
    await page.getByRole('button', { name: 'Export Run', exact: true }).click()
    const exported: RunExportPayload = JSON.parse(await payload.inputValue())
    const [left, right] = Object.values(exported.game.agents).filter(
      (agent) => agent.status === 'active' && agent.assignment?.state !== 'assigned'
    )
    expect(left).toBeTruthy()
    expect(right).toBeTruthy()
    const agents = {
      ...exported.game.agents,
      [left!.id]: { ...left!, relationships: { ...left!.relationships, [right!.id]: -1 } },
      [right!.id]: { ...right!, relationships: { ...right!.relationships, [left!.id]: -0.5 } },
    }
    const fixture = JSON.stringify({ ...exported, game: { ...exported.game, agents } })
    const importFixture = async () => {
      await payload.fill(fixture)
      await page.getByRole('button', { name: 'Import Run', exact: true }).click()
      await expect(page.getByText('Run imported.', { exact: true })).toBeVisible()
    }
    await importFixture()
    await advanceOperationalWeek(page)
    const report = page.getByRole('region', { name: 'Latest report' })
    await expect(
      report.getByText('No qualifying staff relationship changes recorded for this week.')
    ).toBeVisible()

    await importFixture()
    await page
      .getByRole('navigation', { name: 'MVP systems' })
      .getByRole('link', { name: 'Training Division', exact: true })
      .click()
    await page.getByRole('button', { name: 'Show advanced panels' }).click()
    const reconciliation = page.getByRole('article').filter({
      has: page.getByRole('heading', { name: 'Relationship Reconciliation' }),
    })
    const pair = reconciliation.getByRole('listitem').filter({ hasText: left!.name }).filter({
      hasText: right!.name,
    })
    await pair.getByRole('button', { name: /^Reconcile/ }).click()
    await expect(pair.getByText('Reconciled this week.')).toBeVisible()
    await openPrimaryNav(page, 'Operations Desk')
    await openFrontDesk(page)
    await advanceOperationalWeek(page)
    const changes = report.getByRole('list', { name: 'Relationship changes' })
    await expect(changes.getByText(`${left!.name} toward ${right!.name}`)).toBeVisible()
    await expect(changes.getByText(`${right!.name} toward ${left!.name}`)).toBeVisible()
    await expect(changes.getByText(/^-1\.00 → .*reconciliation · Record evt-/)).toBeVisible()
    const summary = await changes.innerText()
    await page.reload()
    await expect(changes).toHaveText(summary, { useInnerText: true })
    const chemistryLink = report.getByRole('link', { name: 'Review team chemistry' })
    const probe = attachPageErrorProbe(page)
    try {
      await chemistryLink.focus()
      await page.keyboard.press('Enter')
      const inspector = page.getByRole('heading', { name: 'Chemistry Inspector' })
      await expect(inspector).toBeFocused()
      const recordedPair = page
        .getByRole('article')
        .filter({ has: inspector })
        .getByRole('listitem')
        .filter({ hasText: left!.name })
        .filter({ hasText: right!.name })
      await expect(recordedPair.getByText(/reconciliation.*-1\.00 to/)).toBeVisible()
      await page.goBack()
      await expect(chemistryLink).toBeVisible()
      await page.goForward()
      await expect(inspector).toBeVisible()
      await expect(inspector).not.toBeFocused()
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('SPE-1354 shows realized containment movement after week close and reload', async ({
    page,
  }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    await advanceOperationalWeek(page)
    await advanceOperationalWeek(page)

    const report = page.getByRole('region', { name: 'Latest report' })
    await expect(report.getByRole('link', { name: 'Week 2', exact: true })).toBeVisible()
    await page.getByText('Campaign import and export', { exact: true }).click()
    await page.getByRole('button', { name: 'Export Run', exact: true }).click()
    const exported: RunExportPayload = JSON.parse(
      await page.getByRole('textbox', { name: 'Run payload' }).inputValue()
    )
    const update = exported.game.events.find(
      (event) => event.type === 'agency.containment_updated' && event.payload.week === 2
    )
    if (update?.type !== 'agency.containment_updated') throw new Error('Expected Week 2 update.')
    const { containmentRatingBefore: before, containmentRatingAfter: after } = update.payload
    expect(after).not.toBe(before)
    const digest = report.getByRole('region', { name: 'Containment rating' })
    await expect(digest.getByText(`${before}% → ${after}%`)).toBeVisible()
    await expect(digest.getByText(`Week-close agency update · Record ${update.id}`)).toBeVisible()
    const summary = await digest.innerText()

    const sort = page
      .getByRole('region', { name: 'Recruitment filters' })
      .getByRole('combobox', { name: 'Sort' })
    await openPrimaryNav(page, 'Recruitment')
    await sort.selectOption('name')
    await expect(page).toHaveURL(/\/recruitment\?sort=name$/)
    await openPrimaryNav(page, 'Operations Desk')

    await expect(digest).toBeVisible()
    await page.reload()
    await expect(digest).toHaveText(summary, { useInnerText: true })
    const recruitmentLink = digest.getByRole('link', { name: 'Review recruitment options' })
    const boardHeading = page.getByRole('heading', { name: 'Candidate board', exact: true })
    const probe = attachPageErrorProbe(page)
    try {
      await recruitmentLink.press('Enter')
      await expect(page).toHaveURL(/\/recruitment$/)
      await expect(sort).toHaveValue('name')
      await expect(boardHeading).toBeFocused()
      await expect(
        page.getByRole('article', { name: 'Candidate board' }).getByRole('listitem').first()
      ).toBeVisible()

      await page.goBack()
      await expect(recruitmentLink).toBeVisible()
      await page.goForward()
      await expect(sort).toHaveValue('name')
      await expect(boardHeading).toBeVisible()
      await expect(boardHeading).not.toBeFocused()
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('SPE-1354 estimates the shortest fabrication order and follows its actual completion', async ({
    page,
  }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    const snapshot = page.getByRole('region', { name: 'Procurement snapshot' })
    const link = snapshot.getByRole('link', { name: 'Open fabrication' })
    const active = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: 'Active lab queue' }) })
    const stock = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: 'Finished stock' }) })
    const medkits = stock.getByRole('listitem').filter({ hasText: 'Emergency Medkits' })

    await link.click()
    await expect(medkits.getByText('0', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Queue Ward Seal Batch' }).click()
    await page.getByRole('button', { name: 'Queue Emergency Medkits' }).click()
    await expect(active.getByRole('listitem')).toHaveText([
      /Ward Seal Batch.*2w remaining/,
      /Emergency Medkits.*1w remaining/,
    ])
    await openPrimaryNav(page, 'Operations Desk')
    const estimate = 'Fabrication estimate for Emergency Medkits: 1 week.'
    await expect(snapshot.getByText(estimate)).toBeVisible()
    await page.reload()
    await expect(page.getByText(estimate, { exact: true })).toHaveCount(3)
    await advanceOperationalWeek(page)
    await expect(snapshot.getByText('Fabrication estimate for Ward Seals: 1 week.')).toBeVisible()
    await expect(page.getByText(estimate, { exact: true })).toHaveCount(0)
    await link.focus()
    await expect(link).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(active.getByRole('listitem')).toHaveText([/Ward Seal Batch.*1w remaining/])
    await expect(medkits.getByText('1', { exact: true })).toBeVisible()
  })

  test('SPE-1354 separates week-close funding from current procurement funds after reload', async ({
    page,
  }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    await advanceOperationalWeek(page)

    const report = page.getByRole('region', { name: 'Latest report' })
    await expect(report.getByRole('link', { name: 'Week 1', exact: true })).toBeVisible()
    await page.getByText('Campaign import and export', { exact: true }).click()
    await page.getByRole('button', { name: 'Export Run', exact: true }).click()
    const exported: RunExportPayload = JSON.parse(
      await page.getByRole('textbox', { name: 'Run payload' }).inputValue()
    )
    const update = exported.game.events.find(
      (event) => event.type === 'agency.containment_updated' && event.payload.week === 1
    )
    const funding = report.getByRole('region', { name: 'Week-close funding' })
    // The existing fundingSnapshotRoundTrip oracle uses this same starting-state close.
    if (update?.type !== 'agency.containment_updated') throw new Error('Expected Week 1 update.')
    expect(update.payload).toMatchObject({
      fundingBefore: 110,
      fundingAfter: 53,
      fundingDelta: -17,
    })
    const reference = funding.getByText(`Funding source · Record ${update.id}`)
    await expect(funding.getByText('110 → 53 funding', { exact: true })).toBeVisible()
    await expect(reference).toBeVisible()

    await page.reload()
    await expect(funding.getByText('110 → 53 funding', { exact: true })).toBeVisible()
    await expect(reference).toBeVisible()
    await funding.getByRole('link', { name: 'Check procurement affordability' }).press('Enter')
    await expect(page).toHaveURL(/\/markets-suppliers$/)
    const procurement = page.getByRole('region', { name: 'Procurement overview' })
    await expect(procurement).toBeFocused()
    await expect(procurement.getByText('$57', { exact: true })).toBeVisible()
    const listings = page.getByRole('list', { name: 'Market listings' })
    await expect(listings.getByText(/^Buy: \$/).first()).toBeVisible()
  })

  test('SPE-1354 compares recorded clearance and hands off to current procurement after reload', async ({
    page,
  }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    // Controlled pre-close campaign. The two contracts use normal assignments and scoring.
    await page.evaluate(async () => {
      const storePath = '/src/app/store/gameStore.ts'
      const assignPath = '/src/domain/sim/assign.ts'
      const closePath = '/src/domain/sim/advanceWeek.ts'
      const casePath = '/src/domain/templates/startingCases.ts'
      const { useGameStore }: typeof import('../src/app/store/gameStore') = await import(storePath)
      const { assignTeam }: typeof import('../src/domain/sim/assign') = await import(assignPath)
      const { advanceWeek }: typeof import('../src/domain/sim/advanceWeek') = await import(
        closePath
      )
      const { createStarterCase }: typeof import('../src/domain/templates/startingCases') =
        await import(casePath)
      const startPath = '/src/data/startingState.ts'
      const { createStartingState }: typeof import('../src/data/startingState') = await import(
        startPath
      )
      const initial = createStartingState()
      const game = {
        ...initial,
        cases: {
          'case-002': createStarterCase({ id: 'case-002', templateId: 'ops-001' }),
          'case-003': createStarterCase({ id: 'case-003', templateId: 'ops-001' }),
        },
      }
      const first = advanceWeek(advanceWeek(assignTeam(game, 'case-002', 't_nightwatch')))
      const pending = advanceWeek(assignTeam(first, 'case-003', 't_nightwatch'))
      // Keep an open dossier so the campaign continues after the second resolution.
      useGameStore.setState({
        game: { ...pending, cases: { ...pending.cases, 'case-001': initial.cases['case-001']! } },
      })
    })
    const report = page.getByRole('region', { name: 'Latest report' })
    const clearance = report.getByRole('region', { name: 'Agency clearance' })
    await expect(clearance).toHaveText('Clearance held at level 1 across both reports.')
    await page.reload()
    await expect(report.getByRole('link', { name: 'Week 3', exact: true })).toBeVisible()
    await advanceOperationalWeek(page)
    await expect(report.getByRole('link', { name: 'Week 4', exact: true })).toBeVisible()
    await expect(clearance.getByText('Clearance level 1 → 2', { exact: true })).toBeVisible()
    const record = await page.evaluate(async () => {
      const storePath = '/src/app/store/gameStore.ts'
      const { useGameStore }: typeof import('../src/app/store/gameStore') = await import(storePath)
      const { events, reports, clearanceLevel } = useGameStore.getState().game
      const update = events.find(
        (event) => event.type === 'agency.containment_updated' && event.payload.week === 4
      )
      if (update?.type !== 'agency.containment_updated') throw new Error('Missing Week 4 update')
      return {
        id: update.id,
        before: update.payload.clearanceLevelBefore,
        after: update.payload.clearanceLevelAfter,
        clearanceLevel,
        resolved: reports.at(-1)?.resolvedCases,
      }
    })
    expect(record).toMatchObject({ before: 1, after: 2, clearanceLevel: 2, resolved: ['case-003'] })
    await expect(
      clearance.getByText(`Week-close agency update · Record ${record.id}`)
    ).toBeVisible()
    const summary = await clearance.innerText()
    await page.reload()
    await expect(clearance).toHaveText(summary, { useInnerText: true })
    await clearance.getByRole('link', { name: 'Review procurement restrictions' }).press('Enter')
    await expect(page).toHaveURL(/\/markets-suppliers$/)
    await expect(page.getByRole('region', { name: 'Procurement overview' })).toBeFocused()
  })

  test('SPE-1354 preserves a containment rating floored at zero after reload', async ({ page }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    await page.getByText('Campaign import and export', { exact: true }).click()
    const payload = page.getByRole('textbox', { name: 'Run payload' })
    await page.getByRole('button', { name: 'Export Run', exact: true }).click()
    const exported: RunExportPayload = JSON.parse(await payload.inputValue())
    expect(exported.game.agency).toBeDefined()
    // Start one point above the floor. The ordinary close still produces the report and event.
    const game = {
      ...exported.game,
      containmentRating: 1,
      agency: { ...exported.game.agency!, containmentRating: 1 },
    }
    await payload.fill(JSON.stringify({ ...exported, game }))
    await page.getByRole('button', { name: 'Import Run', exact: true }).click()
    await expect(page.getByText('Run imported.', { exact: true })).toBeVisible()
    await advanceOperationalWeek(page)

    const report = page.getByRole('region', { name: 'Latest report' })
    await expect(report.getByRole('link', { name: 'Week 1', exact: true })).toBeVisible()
    const digest = report.getByRole('region', { name: 'Containment rating' })
    await expect(digest.getByText('1% → 0%', { exact: true })).toBeVisible()
    const summary = await digest.innerText()
    await page.reload()
    await expect(digest).toHaveText(summary, { useInnerText: true })
  })

  test('SPE-1354 counts one team drill through reload and cancellation', async ({ page }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    const readiness = page.getByRole('region', { name: 'Team readiness and field status' })
    const nightWatch = readiness
      .getByRole('listitem')
      .filter({ has: page.getByRole('link', { name: 'Night Watch', exact: true }) })
    const ready = nightWatch.getByText('Ready', { exact: true })
    const inTraining = nightWatch.getByText('In training', { exact: true })
    await expect(ready).toBeVisible()
    const training = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: 'Training queue', exact: true }) })
    await expect(training.getByText('Idle', { exact: true })).toBeVisible()
    const academy = training.getByRole('link', { name: 'Open academy', exact: true })
    await academy.click()
    const drills = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: 'Team Drills', exact: true }) })
    const team = drills
      .getByRole('listitem')
      .filter({ has: page.getByRole('link', { name: /night watch/i }) })
    await team.getByRole('button', { name: /coordination drill/i }).click()
    const queue = page.locator('#training-active-queue')
    await expect(queue.getByText(/4 agents \/ coordination drill/i)).toBeVisible()
    await openPrimaryNav(page, 'Operations Desk')
    await expect(
      training.getByText('1 program in the academy queue.', { exact: true })
    ).toBeVisible()
    await expect(inTraining).toBeVisible()
    await expect(ready).toHaveCount(0)
    await page.reload()
    await expect(inTraining).toBeVisible()
    await expect(inTraining).toHaveClass(/text-amber-200/)
    await expect(nightWatch).toContainText('Training blocks deployment.')
    await expect(nightWatch).not.toContainText('Awaiting tasking')
    await expect(ready).toHaveCount(0)
    await expect(
      training.getByText('1 program in the academy queue.', { exact: true })
    ).toBeVisible()
    await expect(training.getByText('4 participants', { exact: true })).toBeVisible()
    await academy.focus()
    await expect(academy).toBeFocused()
    await page.keyboard.press('Enter')
    const cancel = queue.getByRole('button', { name: 'Cancel Training', exact: true })
    await expect(cancel).toHaveCount(1)
    await cancel.press('Enter')
    await expect(cancel).toHaveCount(0)
    await openPrimaryNav(page, 'Operations Desk')
    await expect(training.getByText('Idle', { exact: true })).toBeVisible()
    await expect(ready).toBeVisible()
    await expect(inTraining).toHaveCount(0)
  })
  test('SPE-1354 carries completed staff training through week close and reload', async ({
    page,
  }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)

    // Control only the starting XP. The player queues the course and the game grants the level.
    await page.getByText('Campaign import and export', { exact: true }).click()
    const payload = page.getByRole('textbox', { name: 'Run payload' })
    await page.getByRole('button', { name: 'Export Run', exact: true }).click()
    const exported: RunExportPayload = JSON.parse(await payload.inputValue())
    const progression = exported.game.agents.a_ava!.progression!
    expect(progression.level).toBe(1)
    expect(progression.skillTree?.skillPoints).toBe(0)
    progression.xp = getXpThresholdForLevel(2) - 1
    await payload.fill(JSON.stringify(exported))
    await page.getByRole('button', { name: 'Import Run', exact: true }).click()
    await expect(page.getByText('Run imported.', { exact: true })).toBeVisible()

    await page
      .getByRole('navigation', { name: 'MVP systems' })
      .getByRole('link', { name: 'Training Division', exact: true })
      .click()
    const agentName = 'Ava Brooks'
    const trainee = page
      .locator('#training-roster')
      .getByRole('listitem')
      .filter({ has: page.getByRole('link', { name: agentName, exact: true }) })
    const staffRecord = trainee.getByRole('link', { name: agentName, exact: true })
    const agentHref = await staffRecord.getAttribute('href')
    await trainee.getByRole('button', { name: 'Analysis Lab', exact: true }).click()
    await expect(
      page.locator('#training-active-queue').getByText('Analysis Lab', { exact: true })
    ).toBeVisible()

    await openPrimaryNav(page, 'Operations Desk')
    await openFrontDesk(page)
    await advanceOperationalWeek(page)
    const report = page.getByRole('region', { name: 'Latest report' })
    await expect(report.getByRole('link', { name: 'Week 1', exact: true })).toBeVisible()
    await expect(
      report.getByText('No individual training completions recorded for this week.')
    ).toBeVisible()
    await advanceOperationalWeek(page)
    await expect(report.getByRole('link', { name: 'Week 2', exact: true })).toBeVisible()
    const completions = report.getByRole('list', { name: 'Staff training completions' })
    await expect(completions.getByText(`${agentName} completed Analysis Lab`)).toBeVisible()
    await expect(completions.getByText(/^Training record evt-/)).toBeVisible()
    await expect(completions.getByText('Level 1 → 2 · 1 skill point earned')).toBeVisible()
    const summary = await completions.innerText()

    await page.reload()
    await expect(completions).toHaveText(summary, { useInnerText: true })
    await completions
      .getByRole('link', { name: `Review ${agentName} before assigning duties` })
      .press('Enter')
    await expect(page).toHaveURL((url) => url.pathname === agentHref)
    await expect(page.getByRole('heading', { name: agentName, exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Operational snapshot' })).toBeFocused()
    const assignment = page.getByText('Current assignment', { exact: true }).locator('..')
    await expect(
      assignment.getByText('Attached to Response Unit Night Watch', { exact: true })
    ).toBeVisible()
    await expect(assignment.getByText('Analysis Lab in progress', { exact: true })).toHaveCount(0)
    await page.getByRole('tab', { name: /history/i }).press('Enter')
    const points = page.getByText('Skill points', { exact: true }).locator('..')
    await expect(points.getByText('1', { exact: true })).toBeVisible()

    await openPrimaryNav(page, 'Operations Desk')
    // Remove only the award from the test save. Reload must retain the genuine completion.
    await page.evaluate((key) => {
      const save = JSON.parse(localStorage.getItem(key)!)
      const game: RunExportPayload['game'] = save.state.game
      const promotion = game.events.find(
        (event) => event.type === 'agent.promoted' && event.payload.agentId === 'a_ava'
      )
      if (!promotion) throw new Error('Expected a recorded promotion')
      Reflect.deleteProperty(promotion.payload, 'skillPointsGranted')
      localStorage.setItem(key, JSON.stringify(save))
    }, CP_GAME_STORAGE_KEY)
    await page.reload()
    await expect(completions.getByText(`${agentName} completed Analysis Lab`)).toBeVisible()
    await expect(completions).not.toContainText('skill point')
    await expect(report.getByRole('link', { name: 'Week 2', exact: true })).toBeVisible()
    await advanceOperationalWeek(page)
    await expect(report.getByRole('link', { name: 'Week 3', exact: true })).toBeVisible()
    await expect(
      report.getByText('No individual training completions recorded for this week.')
    ).toBeVisible()
  })

  // SPE-3348 — expand player-path smoke for primary Agents surface (shipped roster UI).
  test('primary Agents roster path loads without page errors', async ({ page }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await openPrimaryNav(page, 'Agents')
      await expect(page).toHaveURL(/\/agents/)
      await expect(page.getByRole('region', { name: 'Agent filters' })).toBeVisible()
      await expect(page.getByText(/shown\s*\/\s*\d+\s*total/i)).toBeVisible()
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('SPE-1354 scouting deadline survives reload and hands off to Recruitment', async ({
    page,
  }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    await page.getByText('Campaign import and export', { exact: true }).click()
    const payload = page.getByRole('textbox', { name: 'Run payload' })
    await page.getByRole('button', { name: 'Export Run', exact: true }).click()
    const exported: RunExportPayload = JSON.parse(await payload.inputValue())
    // Import a controlled Week 3 pool, then commission every report through the live board.
    const candidates = generateCandidates({
      ...buildRecruitmentGenerationState(exported.game),
      rngState: 65,
    })
    expect(candidates.map((c) => c.expiryWeek)).toEqual([4, 5, 5, 3])
    const game = { ...exported.game, week: 3, candidates, recruitmentPool: candidates }
    await payload.fill(JSON.stringify({ ...exported, game }))
    await page.getByRole('button', { name: 'Import Run', exact: true }).click()
    await expect(page.getByText('Run imported.', { exact: true })).toBeVisible()

    const recon = page
      .getByRole('article')
      .filter({ has: page.getByRole('heading', { name: 'Recon / scouting', exact: true }) })
    await expect(recon.getByText('Queue clear', { exact: true })).toBeVisible()
    await openPrimaryNav(page, 'Recruitment')
    const board = page.getByRole('article', { name: 'Candidate board' })
    const row = (name: string) => board.getByRole('listitem').filter({ hasText: name })
    for (const candidate of candidates) {
      await row(candidate.name)
        .getByRole('button', { name: /^Scout \(\$/ })
        .click()
    }
    await openPrimaryNav(page, 'Operations Desk')
    await expect(recon.getByText('4 leads', { exact: true })).toBeVisible()
    await expect(recon.getByRole('listitem')).toHaveText([
      /^Taylor Morrow: expires this week/,
      /^Eden Mercer: projected/,
      /^Morgan Morrow: projected/,
    ])
    const summary = await recon.innerText()
    await page.reload()
    await expect(recon).toHaveText(summary, { useInnerText: true })
    const link = recon.getByRole('link', { name: 'Open recruitment' })
    await link.focus()
    await expect(link).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/recruitment$/)
    await expect(page.getByRole('heading', { name: 'Candidate board', exact: true })).toBeVisible()
    const taylor = row('Taylor Morrow')
    await expect(taylor).toContainText('Expires week 3 / 0w remaining')
    const followUp = taylor.getByRole('button', { name: /^Follow-up scout/ })
    await followUp.focus()
    await expect(followUp).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(taylor.getByRole('button', { name: /^Deep recon scan/ })).toBeVisible()
  })

  test('SPE-3057 opens the live candidate from a scouting notice', async ({ page }) => {
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    await advanceOperationalWeek(page)
    await openPrimaryNav(page, 'Recruitment')
    await page.getByRole('combobox', { name: 'Sort', exact: true }).selectOption('name')
    await page.setViewportSize({ width: 390, height: 844 })

    const board = page.getByRole('article', { name: 'Candidate board' })
    const rows = board.getByRole('listitem')
    const initialCount = await rows.count()
    expect(initialCount).toBeGreaterThan(1)
    // Hold the actual button because the board can reorder and names can repeat.
    const enabledHire = page
      .getByRole('button', { name: 'Hire', exact: true })
      .and(page.locator(':enabled'))
    const scout = await rows
      .filter({ has: enabledHire })
      .getByRole('button', { name: /^Scout \(\$/ })
      .first()
      .elementHandle()
    const candidateName = await scout.evaluate(
      (button) => button.closest('li')?.querySelector('p')?.innerText
    )
    if (!candidateName) throw new Error('Expected a candidate name in the Scout button row')
    await scout.click()

    const notice = page.getByRole('link', {
      name: `View candidate: ${candidateName} scouting initiated`,
    })
    await notice.focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/recruitment\?candidate=/)
    await expect(board.getByRole('heading', { name: 'Candidate board' })).toBeFocused()
    await expect(
      board.getByRole('heading', { name: 'Candidate board' })
    ).toHaveAccessibleDescription('')
    await expect(rows).toHaveCount(1)
    await expect(board.getByText(candidateName, { exact: true })).toBeVisible()

    await page.goBack()
    await expect(page).toHaveURL(/\/recruitment\?sort=name$/)
    await expect(rows).toHaveCount(initialCount)
    await expect(notice).toBeFocused()

    await page.goForward()
    await expect(page).toHaveURL(/\/recruitment\?candidate=/)
    await expect(board.getByRole('heading', { name: 'Candidate board' })).toBeFocused()
    const hire = board.getByRole('button', { name: 'Hire', exact: true })
    await expect(hire).toBeEnabled()
    const fallbackDescription =
      'This scouting notice no longer opens a candidate. Showing the candidate board.'
    const heading = board.getByRole('heading', { name: 'Candidate board' })
    const firstFocus = await heading.evaluateHandle((element) => {
      const snapshot = { description: null as string | null, visible: false }
      element.addEventListener(
        'focus',
        () => {
          const descriptionId = element.getAttribute('aria-describedby')
          const description = descriptionId && element.ownerDocument.getElementById(descriptionId)
          if (description) {
            snapshot.description = description.textContent
            snapshot.visible = description.checkVisibility({ visibilityProperty: true })
          }
        },
        { once: true }
      )
      return snapshot
    })
    await hire.focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/recruitment$/)
    await expect(rows).toHaveCount(initialCount - 1)
    await expect(heading).toBeFocused()
    expect(await firstFocus.jsonValue()).toEqual({
      description: fallbackDescription,
      visible: true,
    })
    await firstFocus.dispose()
    await expect(heading).toHaveAccessibleDescription(fallbackDescription)

    await page.goBack()
    await expect(page).toHaveURL(/\/recruitment\?sort=name$/)
    await expect(rows).toHaveCount(initialCount - 1)
    await expect(notice).toBeFocused()

    // The recorded notice still exists after the candidate has been hired.
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/recruitment$/)
    await expect(rows).toHaveCount(initialCount - 1)
    await expect(board.getByRole('heading', { name: 'Candidate board' })).toBeFocused()
    await expect(board.getByText(fallbackDescription)).toBeVisible()
    await expect(
      board.getByRole('heading', { name: 'Candidate board' })
    ).toHaveAccessibleDescription(fallbackDescription)

    // Reopening the same unavailable notice must leave the original board one step back.
    await notice.press('Enter')
    await expect(page).toHaveURL(/\/recruitment$/)
    await expect(board.getByRole('heading', { name: 'Candidate board' })).toBeFocused()
    await page.goBack()
    await expect(page).toHaveURL(/\/recruitment\?sort=name$/)
    await expect(notice).toBeFocused()

    await page.goForward()
    await expect(page).toHaveURL(/\/recruitment$/)
    await expect(board.getByRole('heading', { name: 'Candidate board' })).toBeFocused()
    await expect(rows).toHaveCount(initialCount - 1)
    await page.goBack()
    await expect(page).toHaveURL(/\/recruitment\?sort=name$/)
    await expect(notice).toBeFocused()

    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/recruitment$/)
    await expect(board.getByRole('heading', { name: 'Candidate board' })).toBeFocused()
    await page.getByRole('link', { name: 'Open agency', exact: true }).press('Enter')
    await expect(page).toHaveURL(/\/agency$/)
    await page.goBack()
    await expect(page).toHaveURL(/\/recruitment$/)
    await expect(board.getByRole('heading', { name: 'Candidate board' })).toBeFocused()
    await expect(rows).toHaveCount(initialCount - 1)
    await page.goBack()
    await expect(page).toHaveURL(/\/recruitment\?sort=name$/)
    await expect(notice).toBeFocused()
    await expect(board.getByText(fallbackDescription)).toHaveCount(0)
  })

  test('SPE-3130 / SPE-3137 restore recruitment filters and support keyboard and controller reset', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const pad = { pressed: -1 }
      Object.assign(window, { recruitmentPad: pad })
      Object.defineProperty(navigator, 'getGamepads', {
        value: () => [
          {
            index: 0,
            connected: true,
            mapping: 'standard',
            buttons: Array.from({ length: 17 }, (_, button) => ({
              pressed: button === pad.pressed,
              value: Number(button === pad.pressed),
            })),
          },
        ],
      })
    })
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    await openPrimaryNav(page, 'Recruitment')
    const filters = page.getByRole('region', { name: 'Recruitment filters' })
    const category = filters.getByRole('combobox', { name: 'Category' })
    const sort = filters.getByRole('combobox', { name: 'Sort' })
    await category.selectOption('agent')
    await sort.selectOption('name')
    await expect(page).toHaveURL(/\/recruitment\?category=agent&sort=name$/)

    await openPrimaryNav(page, 'Operations Desk')
    await page.setViewportSize({ width: 390, height: 844 })
    await openPrimaryNav(page, 'Recruitment')
    await expect(category).toHaveValue('agent')
    await expect(sort).toHaveValue('name')
    await page.reload()
    await expect(filters.getByRole('status')).toHaveText('Saved filters restored')
    await expect(category).toHaveValue('agent')
    await expect(sort).toHaveValue('name')

    const reset = filters.getByRole('button', { name: 'Reset filters' })
    await reset.focus()
    await page.keyboard.press('Enter')
    await page.reload()
    await expect(category).toHaveValue('all')
    await expect(sort).toHaveValue('expiry')
    await expect(filters.getByRole('status')).toBeEmpty()

    await test.step('Traverse and activate recruitment controls using only gamepad input', async () => {
      const press = (button: number) =>
        page.evaluate(async (pressed) => {
          const pad = (window as unknown as { recruitmentPad: { pressed: number } }).recruitmentPad
          const pollFrames = () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
            )
          await pollFrames()
          pad.pressed = pressed
          await pollFrames()
          pad.pressed = -1
        }, button)
      const previous = 14
      const next = 15
      const activate = 0
      const expiring = filters.getByRole('checkbox', { name: 'Expiring soon only' })
      const board = page.getByRole('article', { name: 'Candidate board' })
      const rows = board.getByRole('listitem')
      const expiryBadge = page.getByText('Expiring soon', { exact: true })

      const visibleCandidateIds = (candidateRows = rows) =>
        candidateRows.evaluateAll((items, storageKey) => {
          const saved = localStorage.getItem(storageKey)
          if (!saved) throw new Error('Expected a saved campaign')
          const { state } = JSON.parse(saved) as {
            state: { game: { candidates: { id: string; name: string }[] } }
          }
          return items.map((item) => {
            const name = item.querySelector('p')?.textContent?.trim()
            const matches = state.game.candidates.filter((candidate) => candidate.name === name)
            const [candidate] = matches
            if (!candidate || matches.length !== 1) {
              throw new Error(`Expected one saved candidate for ${name}`)
            }
            return candidate.id
          })
        }, CP_GAME_STORAGE_KEY)

      // Week two has a populated board and no candidates expiring within one week.
      await openPrimaryNav(page, 'Operations Desk')
      await advanceOperationalWeek(page)
      await openPrimaryNav(page, 'Recruitment')
      await expect(rows).toHaveCount(4)
      await expiring.click()
      await expect(expiring).toBeChecked()
      await expect(rows).toHaveCount(0)
      const emptyWeekIds = await visibleCandidateIds()
      expect(emptyWeekIds).toEqual([])
      await page.goto('/recruitment')
      await expect(filters.getByRole('status')).toHaveText('Saved filters restored')
      await expect(expiring).toBeChecked()
      await expect(board.getByText('No candidates match the current filters.')).toBeVisible()
      await expect.poll(() => visibleCandidateIds()).toEqual(emptyWeekIds)
      await reset.click()
      await expect(rows).toHaveCount(4)

      // The next week has two expiring candidates alongside later arrivals.
      await openPrimaryNav(page, 'Operations Desk')
      await advanceOperationalWeek(page)
      await openPrimaryNav(page, 'Recruitment')
      await expect(rows).toHaveCount(8)
      const initialCount = await rows.count()
      const expiringIds = await visibleCandidateIds(rows.filter({ has: expiryBadge }))
      expect(expiringIds).toEqual(['cand-707858473', 'cand-536550149'])
      const expiringCount = expiringIds.length

      // Re-enter the visited board using the shell's controller history actions.
      await press(4)
      await expect(page.getByRole('heading', { name: 'Operations Overview' })).toBeVisible()
      await press(5)
      await expect(page.getByRole('main')).toBeFocused()
      await expect(expiring).not.toBeFocused()
      await press(next)
      await expect(expiring).toBeFocused()
      await expect(expiring).not.toBeChecked()
      await press(activate)
      await expect(expiring).toBeChecked()
      await expect(page).toHaveURL(/\/recruitment\?expiring=1$/)
      await expect(rows).toHaveCount(expiringCount)
      await expect.poll(() => visibleCandidateIds()).toEqual(expiringIds)
      await expect(expiring).toBeFocused()

      await press(next)
      await expect(reset).toBeFocused()
      await press(previous)
      await expect(expiring).toBeFocused()
      await press(activate)
      await expect(expiring).not.toBeChecked()
      await expect(rows).toHaveCount(initialCount)
      await press(activate)
      await expect(expiring).toBeChecked()

      // A fresh in-app visit uses the same live campaign and restores the exact filtered subset.
      await press(4)
      await expect(page.getByRole('heading', { name: 'Operations Overview' })).toBeVisible()
      const staffingLink = page
        .getByRole('banner', { name: 'Shell status bar' })
        .getByRole('link', { name: /^Staffing:/ })
      await staffingLink.click()
      await expect(staffingLink).toBeFocused()
      await expect(filters.getByRole('status')).toHaveText('Saved filters restored')
      await expect(expiring).toBeChecked()
      await expect(rows).toHaveCount(expiringCount)
      await expect.poll(() => visibleCandidateIds()).toEqual(expiringIds)
      await press(next)
      await expect(expiring).toBeFocused()

      // A fresh URL visit restores the preference and applies it to the hydrated candidates.
      await page.goto('/recruitment')
      await expect(filters.getByRole('status')).toHaveText('Saved filters restored')
      await expect(expiring).toBeChecked()
      await expect(rows).toHaveCount(expiringCount)
      await expect.poll(() => visibleCandidateIds()).toEqual(expiringIds)
      await expect(rows.filter({ hasNot: expiryBadge })).toHaveCount(0)
      await press(next)
      await expect(expiring).toBeFocused()
      await press(next)
      await expect(reset).toBeFocused()
      await press(activate)
      await expect(reset).toBeFocused()
      await expect(expiring).not.toBeChecked()
      await expect(rows).toHaveCount(initialCount)
      await page.goto('/recruitment')
      await expect(rows).toHaveCount(initialCount)
      await expect(filters.getByRole('status')).toBeEmpty()

      // The results-area Reset disappears on success, so focus returns to the persistent Reset.
      await page.goto('/recruitment?q=no-such-candidate&category=agent&sort=name&expiring=1')
      const emptyReset = board.getByRole('button', { name: 'Reset filters' })
      await expect(emptyReset).toBeVisible()
      await press(next)
      await expect(expiring).toBeFocused()
      await press(next)
      await expect(reset).toBeFocused()
      await press(next)
      await expect(emptyReset).toBeFocused()
      await press(activate)
      await expect(reset).toBeFocused()
      await expect(emptyReset).toHaveCount(0)
      await expect(page).toHaveURL(/\/recruitment$/)
      await expect(category).toHaveValue('all')
      await expect(sort).toHaveValue('expiry')
      await expect(expiring).not.toBeChecked()
      await expect(filters.getByRole('textbox', { name: 'Search' })).toBeEmpty()
      await expect(rows).toHaveCount(initialCount)

      await page.getByRole('button', { name: 'Advance week', exact: true }).click()
      await expect(page.getByTestId('shell-week-status')).toBeFocused()
      await press(next)
      await expect(expiring).toBeFocused()
      await press(next)
      await expect(reset).toBeFocused()
      await press(activate)
      await expect(reset).toBeFocused()
    })
  })

  test.describe('Recruitment query on a narrow touch viewport', () => {
    test.use({ hasTouch: true, locale: 'fr-FR', viewport: { width: 390, height: 844 } })

    test('SPE-3137 keeps name order and makes empty results and reset accessible', async ({
      page,
    }) => {
      await clearCampaignStorage(page)
      await advanceOperationalWeek(page)
      await openPrimaryNav(page, 'Recruitment')

      const filters = page.getByRole('region', { name: 'Recruitment filters' })
      const board = page.getByRole('article', { name: 'Candidate board' })
      const rows = board.getByRole('listitem')
      const sort = filters.getByRole('combobox', { name: 'Sort' })
      await sort.selectOption('name')
      await expect(page).toHaveURL(/sort=name$/)
      const names = await rows.evaluateAll((items) =>
        items.map((item) => item.querySelector('p')?.textContent ?? '')
      )
      expect(names.length).toBeGreaterThan(1)
      expect(names).toEqual([...names].sort())
      expect(await board.ariaSnapshot()).toContain('listitem')

      const expiring = filters.getByRole('checkbox', { name: 'Expiring soon only' })
      await expiring.tap()
      await expect(expiring).toBeChecked()
      await expect(page).toHaveURL(/expiring=1/)
      const query = filters.getByRole('textbox', { name: 'Search' })
      await query.fill('aucun résultat')
      await expect(page).toHaveURL((url) => url.searchParams.get('q') === 'aucun résultat')
      const count = filters.getByText(`Showing 0 of ${names.length}`)
      await expect(count).toHaveAttribute('aria-live', 'polite')
      await expect(board.getByText('No candidates match the current filters.')).toBeVisible()
      for (const region of [filters, board]) {
        const bounds = await region.boundingBox()
        expect(bounds?.x).toBeGreaterThanOrEqual(0)
        expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(390)
        expect(await region.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
          true
        )
      }

      const reset = filters.getByRole('button', { name: 'Reset filters' })
      await expiring.focus()
      await page.keyboard.press('Tab')
      await expect(reset).toBeFocused()
      await reset.tap()
      await expect(query).toBeEmpty()
      await expect(sort).toHaveValue('expiry')
      await expect(expiring).not.toBeChecked()
      await expect(rows).toHaveCount(names.length)
    })
  })

  test('advance one operational week through player controls', async ({ page }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await expect(
        page.getByRole('region', { name: 'Latest report' }).getByText(/No reports yet/i)
      ).toBeVisible()

      await advanceOperationalWeek(page)

      await expect(
        page.getByRole('region', { name: 'Latest report' }).getByRole('link', { name: /Week 1/i })
      ).toBeVisible()
      await expect(
        page.getByTestId('topbar-metrics-row').getByText('Weeks').locator('..')
      ).toContainText('1')
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('save continuity across hard reload (localStorage persist)', async ({ page }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await advanceOperationalWeek(page)

      const stored = await page.evaluate(
        (key) => window.localStorage.getItem(key),
        CP_GAME_STORAGE_KEY
      )
      expect(stored, 'campaign persistence must write after advance').toBeTruthy()

      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(page.getByText(/Week 2\s*\/\s*Active cap/i).first()).toBeVisible()
      await expect(
        page.getByRole('region', { name: 'Latest report' }).getByRole('link', { name: /Week 1/i })
      ).toBeVisible()
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  // SPE-3481 — shipped player acceptance actions (not page-count coverage).
  test('launch mission-board contract opens a case with assignment', async ({ page }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await launchContractFromMissionBoard(page)
      await expect(page.getByRole('region', { name: 'Case triage queue' })).toBeVisible()
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  // SPE-3483 — manual Assign distinct from Mission Board Launch-with-recommended.
  test('manual assign from open triage increases Assigned queue', async ({ page }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await assignFirstOpenTriageCase(page)
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('hire an operative after week advance', async ({ page }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await advanceOperationalWeek(page)

      await openPrimaryNav(page, 'Agents')
      const rosterTotal = page.getByText(/\d+\s*shown\s*\/\s*\d+\s*total/i)
      const agentsBefore = Number((await rosterTotal.innerText()).match(/\/\s*(\d+)\s*total/i)?.[1])

      await openPrimaryNav(page, 'Recruitment')
      await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('agent')
      await expect(page).toHaveURL(/\/recruitment\?category=agent$/)
      const board = page.getByRole('article', { name: 'Candidate board' })
      const hire = page
        .getByRole('button', { name: 'Hire', exact: true })
        .and(page.locator(':enabled'))
      const candidate = board.getByRole('listitem').filter({ has: hire }).first()
      const candidateName = await candidate.locator('p').first().innerText()
      await candidate.getByRole('button', { name: 'Hire', exact: true }).click()
      await expect(board.getByText(candidateName, { exact: true })).toHaveCount(0)

      await openPrimaryNav(page, 'Agents')
      await expect(rosterTotal).toHaveText(new RegExp(`/\\s*${agentsBefore + 1}\\s*total`, 'i'))
      await expect(
        page.getByRole('button').filter({ hasText: candidateName }).first()
      ).toBeVisible()
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('agency maintenance package is a completable player action', async ({ page }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await buyAgencyMaintenancePackage(page)
      const maintenance = page.getByRole('article', { name: 'Facility maintenance' })
      const budget = maintenance.getByText(/Recovery budget:\s*\d+\s*hours\s*\/\s*\d+\s*parts/i)
      const packageDetails = maintenance.getByText(
        /Price:\s*\d+\s*funding\s*·\s*Available funding:\s*\d+/i
      )
      const purchasedBudget = await budget.innerText()
      const purchasedDetails = await packageDetails.innerText()
      await expect(
        maintenance.getByRole('button', { name: 'Buy maintenance package' })
      ).toBeDisabled()

      await page.reload({ waitUntil: 'domcontentloaded' })
      await expect(budget).toHaveText(purchasedBudget, { useInnerText: true })
      await expect(packageDetails).toHaveText(purchasedDetails, { useInnerText: true })
      await expect(
        maintenance.getByRole('button', { name: 'Buy maintenance package' })
      ).toBeDisabled()
      await expect(maintenance).toContainText('Insufficient funding for a maintenance package.')
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('containment site loads and routes to incident desk', async ({ page }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await openContainmentSiteAndIncidentDesk(page)
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })
})
