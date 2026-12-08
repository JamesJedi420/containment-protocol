import { test, expect } from '@playwright/test'
import {
  advanceOperationalWeek,
  attachPageErrorProbe,
  clearCampaignStorage,
  expectNoPageErrors,
  openFrontDesk,
  openPrimaryNav,
} from './support/cpApp'

/**
 * SPE-1080 — durable browser coverage for the shell accessibility contract.
 *
 * This spec asserts what the browser accessibility tree and focus model can prove:
 * keyboard bypass, a single `main` landmark, and a polite week-close announcement.
 * It is NOT a screen-reader pass — NVDA/VoiceOver rows S5–S6 in
 * `docs/accessibility-audit.md` stay open until a human runs them.
 */
test.describe('SPE-1080 keyboard bypass, landmarks, and week-close announcement', () => {
  test('skip link is the first tab stop and moves focus into the only main', async ({ page }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)

      const skipLink = page.getByRole('link', { name: 'Skip to main content' })
      await expect(skipLink).toHaveCount(1)

      await page.keyboard.press('Tab')
      await expect(skipLink).toBeFocused()

      // Off-screen-until-focused is only bypass-safe if it comes back on-screen.
      const box = await skipLink.boundingBox()
      expect(box, 'focused skip link must expose a layout box').not.toBeNull()
      if (!box) {
        throw new Error('focused skip link has no layout box')
      }
      expect(box.x, 'focused skip link must not stay off-screen').toBeGreaterThanOrEqual(0)
      expect(box.y, 'focused skip link must sit at the top of the viewport').toBeLessThan(80)

      await page.keyboard.press('Enter')

      const main = page.getByRole('main')
      await expect(main).toHaveCount(1)
      await expect(main).toHaveAttribute('id', 'main-content')
      await expect(main).toBeFocused()

      // Routed content lives inside the landmark; shell navigation must not.
      expect(
        await main.getByRole('region').count(),
        'expected routed regions nested inside main'
      ).toBeGreaterThan(4)
      expect(
        await main.getByRole('navigation', { name: 'Primary operations' }).count(),
        'primary navigation must stay outside main'
      ).toBe(0)

      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('Latest Report hands off keyboard focus to the selected completed week', async ({
    page,
  }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await advanceOperationalWeek(page)
      await advanceOperationalWeek(page)
      await page.reload()

      const latestReport = page.getByRole('region', { name: 'Latest report' })
      const opener = latestReport.getByRole('link', { name: 'Week 2', exact: true })
      await opener.press('Enter')
      await expect(page).toHaveURL(/\/report\/2$/)
      const dossier = page.getByRole('region', { name: 'Weekly report dossier' })
      await expect(dossier).toBeFocused()
      await expect(dossier).toHaveAccessibleDescription('Week 2')
      await page.keyboard.press('Tab')
      await expect(dossier.getByRole('radio', { checked: true })).toBeFocused()

      await dossier.getByRole('link', { name: 'Previous week (1)' }).press('Enter')
      await expect(page).toHaveURL(/\/report\/1$/)
      await expect(dossier).toHaveAccessibleDescription('Week 1')
      await expect(dossier).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(dossier.getByRole('radio', { checked: true })).toBeFocused()

      await dossier.getByRole('link', { name: 'Next week (2)' }).press('Enter')
      await expect(page).toHaveURL(/\/report\/2$/)
      await expect(dossier).toHaveAccessibleDescription('Week 2')
      await expect(dossier).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(dossier.getByRole('radio', { checked: true })).toBeFocused()

      await page.goBack()
      await expect(page).toHaveURL(/\/report\/1$/)
      await expect(dossier).not.toBeFocused()

      await page.goBack()
      await expect(page).toHaveURL(/\/report\/2$/)
      await expect(dossier).toHaveAccessibleDescription('Week 2')
      await expect(dossier).not.toBeFocused()
      await page.goBack()
      await expect(opener).toBeFocused()
      await page.goForward()
      await expect(dossier).toHaveAccessibleDescription('Week 2')
      await expect(page.getByRole('main')).toBeFocused()
      await page
        .getByRole('navigation', { name: 'Navigation history' })
        .getByRole('button', { name: 'Back', exact: true })
        .press('Enter')
      await expect(opener).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(dossier).toBeFocused()
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('Latest Report hands off focus to the archive and restores its keyboard opener', async ({
    page,
  }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)

      const allReports = page
        .getByRole('region', { name: 'Latest report' })
        .getByRole('link', { name: 'All reports' })
      const recentReports = page
        .getByRole('region', { name: 'Recent reports and events' })
        .getByRole('link', { name: 'All reports' })
      const emptyArchive = page.getByText('No reports yet. Advance a week to begin the run.')

      await allReports.press('Enter')
      await expect(page).toHaveURL(/\/report$/)
      await expect(emptyArchive).toBeFocused()
      await page.goBack()
      await expect(allReports).toBeFocused()

      await recentReports.press('Enter')
      await expect(emptyArchive).toBeFocused()
      await page.goBack()
      await expect(recentReports).toBeFocused()

      await advanceOperationalWeek(page)
      await advanceOperationalWeek(page)
      await allReports.press('Enter')
      await expect(page).toHaveURL(/\/report$/)
      const reports = page.getByRole('list', { name: 'Weekly reports' })
      await expect(reports).toBeFocused()
      const weekOne = reports.getByRole('link', { name: 'Week 1', exact: true })
      const weekTwo = reports.getByRole('link', { name: 'Week 2', exact: true })
      await expect(weekOne).toBeVisible()
      await page.keyboard.press('Tab')
      await expect(weekTwo).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/\/report\/2$/)
      const dossier = page.getByRole('region', { name: 'Weekly report dossier' })
      await expect(dossier).toHaveAccessibleDescription('Week 2')
      await expect(dossier).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(dossier.getByRole('radio', { checked: true })).toBeFocused()

      await page.goBack()
      await expect(weekTwo).toBeFocused()
      await page.goForward()
      await expect(page).toHaveURL(/\/report\/2$/)
      await expect(page.getByRole('main')).toBeFocused()
      await page.goBack()
      await expect(weekTwo).toBeFocused()

      await page.keyboard.press('Tab')
      await expect(weekOne).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page).toHaveURL(/\/report\/1$/)
      await expect(dossier).toHaveAccessibleDescription('Week 1')
      await expect(dossier).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(dossier.getByRole('radio', { checked: true })).toBeFocused()
      const historyBack = page
        .getByRole('navigation', { name: 'Navigation history' })
        .getByRole('button', { name: 'Back', exact: true })
      await historyBack.press('Enter')
      await expect(weekOne).toBeFocused()
      await page.goBack()
      await expect(allReports).toBeFocused()
      await page.goForward()
      await expect(reports).toBeVisible()
      await expect(page.getByRole('main')).toBeFocused()

      await historyBack.press('Enter')
      await expect(allReports).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(reports).toBeFocused()

      await page.goBack()
      await recentReports.press('Enter')
      await expect(reports).toBeFocused()
      await page.goBack()
      await expect(recentReports).toBeFocused()
      await page.goForward()
      await expect(page.getByRole('main')).toBeFocused()
      await page.goBack()
      await expect(recentReports).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(reports).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(weekTwo).toBeFocused()
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('advancing a week announces the close once and updates the same region in place', async ({
    page,
  }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await expect(page.getByTestId('shell-week-status')).toHaveCount(0)

      const initialStatus = page.getByTestId('shell-week-live')
      await initialStatus.evaluate((node) => {
        node.setAttribute('data-live-probe', 'mounted')
      })
      await advanceOperationalWeek(page)

      const panel = page.getByTestId('shell-week-status')
      await expect(panel).toBeVisible()
      // The existing live region updates while the report panel receives focus.
      await expect(panel).toBeFocused()

      const status = panel.getByRole('status')
      await expect(status).toHaveAttribute('data-live-probe', 'mounted')
      await expect(status).toHaveAttribute('aria-live', 'polite')
      await expect(status).toHaveAttribute('aria-atomic', 'true')
      await expect(status).toContainText(/Week 1 closed/i)
      await expect(status).toContainText(/\d+ resolved, \d+ partial, \d+ failed/i)
      await expect(status).toContainText(/Week 2 started/i)

      const reportLink = panel.getByRole('link', { name: /Open week 1 report/i })
      await expect(reportLink).toHaveAttribute('href', '/report/1')

      const firstMessage = normalize(await status.textContent())

      // Identity probe: an in-place update reuses the live region, while a remount
      // would drop this attribute. Remounts are not reliably re-announced.
      await panel.evaluate((node) => {
        node.dataset.announcementProbe = 'kept'
      })

      // Audit row S6: wait without touching focus; the message must not change.
      await page.waitForTimeout(3_000)
      expect(normalize(await status.textContent())).toBe(firstMessage)
      await expect(panel).toHaveAttribute('data-announcement-probe', 'kept')

      await advanceOperationalWeek(page)
      await expect(status).toContainText(/Week 2 closed/i)
      await expect(panel).toHaveAttribute('data-announcement-probe', 'kept')
      await expect(panel.getByRole('link', { name: /Open week 2 report/i })).toHaveAttribute(
        'href',
        '/report/2'
      )

      // Audit row S13: the second close replaces the first, never concatenates both.
      expect(normalize(await status.textContent())).not.toContain('Week 1 closed')
      expect(normalize(await status.textContent())).toContain('Week 2 closed')

      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('agent dossier routes expose one main with a named dossier region', async ({ page }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await openPrimaryNav(page, 'Agents')
      await expect(page).toHaveURL(/\/agents$/)
      await expect(page.getByRole('main')).toHaveCount(1)
      await expect(
        page.getByRole('main').getByRole('region', { name: 'Agent detail panel' })
      ).toHaveCount(1)

      const agentLink = page.locator('a[href^="/agents/"]').first()
      await expect(agentLink).toHaveCount(1)
      const href = await agentLink.getAttribute('href')
      expect(href, 'expected a roster link to an agent detail route').toMatch(/^\/agents\/[^/?#]+/)
      const agentPath = (href ?? '').split(/[?#]/)[0]
      const agentId = agentPath.split('/').filter(Boolean).pop()
      expect(agentId, `expected an agent id in ${href}`).toBeTruthy()

      // A11Y-04: the dossier was a second `main`; it must now be a nested region.
      for (const path of [agentPath, `/registry/${agentId}`]) {
        await page.goto(path, { waitUntil: 'domcontentloaded' })
        await expect(page.getByRole('main')).toHaveCount(1)
        const dossier = page.getByRole('main').getByRole('region', { name: 'Agent detail panel' })
        await expect(dossier).toHaveCount(1)
        await expect(dossier).toBeVisible()
      }

      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('keyboard focus returns to the week-close announcement from the completed report', async ({
    page,
  }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      const panel = page.getByTestId('shell-week-status')
      const dossier = page.getByRole('region', { name: 'Weekly report dossier' })

      for (const week of [1, 2]) {
        await page.getByTestId('topbar-advance-button').press('Enter')
        await expect(panel).toBeFocused()
        const reportLink = panel.getByRole('link', { name: `Open week ${week} report` })
        await page.keyboard.press('Tab')
        await expect(reportLink).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(page).toHaveURL(new RegExp(`/report/${week}$`))
        await expect(dossier).toHaveAccessibleDescription(`Week ${week}`)
        await expect(dossier).toBeFocused()
        await page.keyboard.press('Tab')
        await expect(dossier.getByRole('radio', { checked: true })).toBeFocused()

        await page.goBack()
        await expect(dossier).toHaveCount(0)
        await expect(reportLink).toBeFocused()
        await page.goForward()
        await expect(dossier).toHaveAccessibleDescription(`Week ${week}`)
        await expect(page.getByRole('main')).toBeFocused()
        await page.getByRole('button', { name: 'Back', exact: true }).press('Enter')
        await expect(dossier).toHaveCount(0)
        await expect(reportLink).toBeFocused()
      }

      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('the topbar Weekly report link focuses the empty archive and completed dossier', async ({
    page,
  }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      const topbarReport = page.getByTestId('topbar-weekly-report-button')
      const dossier = page.getByRole('region', { name: 'Weekly report dossier' })

      await topbarReport.press('Enter')
      await expect(page).toHaveURL(/\/report$/)
      await expect(dossier).toHaveCount(0)
      const emptyArchive = page.getByText('No reports yet. Advance a week to begin the run.')
      await expect(emptyArchive).toBeFocused()
      await topbarReport.press('Enter')
      await expect(emptyArchive).toBeFocused()
      await page.goBack()
      await expect(page).not.toHaveURL(/\/report$/)
      await expect(topbarReport).toBeFocused()
      await page.goForward()
      await expect(emptyArchive).toBeVisible()
      await expect(page.getByRole('main')).toBeFocused()
      await page.goBack()
      await expect(page).not.toHaveURL(/\/report$/)

      await page.getByTestId('topbar-advance-button').press('Enter')
      await expect(page.getByTestId('shell-week-status')).toBeFocused()
      await expect(topbarReport).toHaveAccessibleName('Weekly report for week 1')
      await topbarReport.press('Enter')
      await expect(page).toHaveURL(/\/report\/1$/)
      await expect(dossier).toHaveAccessibleDescription('Week 1')
      await expect(dossier).toBeFocused()
      await topbarReport.press('Enter')
      await expect(dossier).toHaveAccessibleDescription('Week 1')
      await expect(dossier).toBeFocused()
      await page.keyboard.press('Tab')
      await expect(dossier.getByRole('radio', { checked: true })).toBeFocused()

      await page.goBack()
      await expect(dossier).toHaveCount(0)
      await expect(topbarReport).toBeFocused()
      await page.goForward()
      await expect(dossier).toHaveAccessibleDescription('Week 1')
      await expect(page.getByRole('main')).toBeFocused()

      await page.getByTestId('topbar-advance-button').press('Enter')
      await expect(topbarReport).toHaveAccessibleName('Weekly report for week 2')
      await page.goBack()
      await expect(dossier).toHaveCount(0)
      await expect(page.getByRole('main')).toBeFocused()
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('in-game Back restores the topbar archive link on the originating Agents screen', async ({
    page,
  }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await page
        .getByRole('navigation', { name: 'Primary operations' })
        .getByRole('link', { name: 'Agents', exact: true })
        .press('Enter')
      const origin = page.url()
      const topbarReport = page.getByRole('link', { name: 'Weekly reports', exact: true })
      const emptyArchive = page.getByText('No reports yet. Advance a week to begin the run.')
      await topbarReport.press('Enter')
      await expect(emptyArchive).toBeFocused()
      await page
        .getByRole('navigation', { name: 'Navigation history' })
        .getByRole('button', { name: 'Back', exact: true })
        .press('Enter')
      await expect(page).toHaveURL(origin)
      await expect(topbarReport).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(emptyArchive).toBeFocused()
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('in-game Back restores the topbar completed report link on Agents', async ({ page }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)
      await page.getByTestId('topbar-advance-button').press('Enter')
      await expect(page.getByTestId('shell-week-status')).toBeFocused()
      await page
        .getByRole('navigation', { name: 'Primary operations' })
        .getByRole('link', { name: 'Agents', exact: true })
        .press('Enter')
      const origin = page.url()
      const topbarReport = page.getByRole('link', { name: 'Weekly report for week 1', exact: true })
      const dossier = page.getByRole('region', { name: 'Weekly report dossier' })
      await topbarReport.press('Enter')
      await expect(dossier).toBeFocused()
      await page
        .getByRole('navigation', { name: 'Navigation history' })
        .getByRole('button', { name: 'Back', exact: true })
        .press('Enter')
      await expect(page).toHaveURL(origin)
      await expect(topbarReport).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(dossier).toBeFocused()
      await expect(dossier).toHaveAccessibleDescription('Week 1')
      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })

  test('advancing from the Front Desk control also announces the close', async ({ page }) => {
    const probe = attachPageErrorProbe(page)
    try {
      await clearCampaignStorage(page)
      await openFrontDesk(page)

      // The dashboard advances through the store directly rather than through the
      // shell button, so a click-scoped announcement guard would leave `/` silent.
      const frontDeskAdvance = page.getByRole('button', { name: /^advance week\s*→$/i })
      await expect(frontDeskAdvance).toBeVisible()
      await frontDeskAdvance.click()

      const panel = page.getByTestId('shell-week-status')
      await expect(panel).toBeVisible()
      await expect(panel).toBeFocused()
      await expect(panel.getByRole('status')).toContainText(/Week 1 closed/i)
      await expect(panel.getByRole('link', { name: /Open week 1 report/i })).toHaveAttribute(
        'href',
        '/report/1'
      )

      expectNoPageErrors(probe)
    } finally {
      probe.dispose()
    }
  })
})

function normalize(text: string | null): string {
  return (text ?? '').replace(/\s+/g, ' ').trim()
}
