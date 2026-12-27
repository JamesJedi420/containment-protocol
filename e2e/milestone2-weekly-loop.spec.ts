import { writeFile } from 'node:fs/promises'
import { isDeepStrictEqual } from 'node:util'
import { GAME_STORE_VERSION, type PersistedStore } from '../src/app/store/runTransfer'
import { expect, test, type Browser, type Page } from './support/gameplayTest'
import {
  advanceOperationalWeek,
  attachPageErrorProbe,
  clearCampaignStorage,
  CP_GAME_STORAGE_KEY,
  expectNoPageErrors,
  openFrontDesk,
  openFutureExpansionNav,
  openPrimaryNav,
} from './support/cpApp'

// Fresh campaign, default seed 1337. These names identify the shipped starting
// scenario; the simulation's general outcome rules remain covered by Vitest.
const deferredIncident = 'The Whispering Archive'
const archiveCaseId = 'case-002'
const deployedContract = 'Oversight Lockdown Retainer'

async function openReport(page: Page, week: number): Promise<void> {
  await page
    .getByRole('region', { name: 'Latest report' })
    .getByRole('link', { name: `Week ${week}`, exact: true })
    .click()
  await expect(page.getByRole('region', { name: 'Case outcomes' })).toBeVisible()
}

function reportGroup(page: Page, title: string) {
  return page
    .getByRole('region', { name: 'Case outcomes' })
    .locator('section')
    .filter({ has: page.getByText(title, { exact: true }) })
}

// Playwright traces evaluation results. Deliver the autosave to this page's Node callback
// and return nothing to the traced action. Each sequential read requires a fresh delivery.
async function createSaveReader(page: Page) {
  const deliveries: (string | null)[] = []
  await page.exposeFunction('receiveReplaySave', (raw: string | null) => {
    deliveries.push(raw)
  })

  return async function readSave() {
    await page.evaluate(async (key) => {
      const receiver = window as typeof window & {
        receiveReplaySave: (raw: string | null) => Promise<void>
      }
      await receiver.receiveReplaySave(localStorage.getItem(key))
    }, CP_GAME_STORAGE_KEY)
    if (deliveries.length !== 1) throw new Error('Expected one campaign autosave observation')
    const raw = deliveries.pop()
    if (raw === null) return null
    if (typeof raw !== 'string') throw new Error('Invalid campaign autosave delivery')

    let save: { version: number; state: PersistedStore }
    try {
      save = JSON.parse(raw)
    } catch {
      // A JSON parser error can include an excerpt of the save.
      throw new Error('Malformed campaign autosave JSON')
    }
    if (save?.version !== GAME_STORE_VERSION)
      throw new Error('Unexpected campaign autosave version')
    const game = save.state?.game
    if (
      !game ||
      !Number.isInteger(game.week) ||
      !Array.isArray(game.events) ||
      !Array.isArray(game.reports)
    ) {
      throw new Error('Malformed campaign autosave state')
    }
    return game
  }
}

type Checkpoints = Record<string, PersistedStore['game']>

// Arm before the first navigation. A remount gets a new hub element even if its route
// log is deduplicated. Only a successful campaign write while that hub is mounted counts.
async function observeDeskWrites(page: Page) {
  await page.addInitScript((campaignKey) => {
    const written = new WeakSet<Element>()
    const currentDesk = () => document.querySelector('[aria-label="Front Desk operations hub"]')
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      setItem.call(this, key, value)
      if (key !== campaignKey || this !== window.localStorage) return
      const desk = currentDesk()
      if (desk) written.add(desk)
    }
    Object.defineProperty(window, 'replayDeskSaved', {
      get() {
        const desk = currentDesk()
        return desk !== null && written.has(desk)
      },
    })
  }, CP_GAME_STORAGE_KEY)
}

async function deskSaveReady(
  page: Page,
  readSave: Awaited<ReturnType<typeof createSaveReader>>,
  week: number
) {
  const written = await page.evaluate(() => Reflect.get(window, 'replayDeskSaved') === true)
  const game = await readSave()
  if (game === null || !written || game.week !== week) return false
  const last = game.runtimeState?.ui.debug.eventLog?.at(-1)
  return last?.type === 'route.selected' && last.contextId === 'frontdesk' && last.week === week
}

async function campaignRecorder(page: Page, reference?: Checkpoints) {
  const readSave = await createSaveReader(page)
  const checkpoints: Checkpoints = {}

  async function capture(label: string, week: number) {
    const game = await readSave()
    if (game === null) throw new Error('Missing campaign autosave at ' + label)
    expect(game.week).toBe(week)
    expect(game.rngSeed).toBe(1337)
    expect(game.config).toBeDefined()
    if (week === 1 && label === 'entry') expect(game.rngState).toBe(1337)
    const completed = Array.from({ length: week - 1 }, (_, i) => i + 1)
    expect(game.reports.map((report) => report.week)).toEqual(completed)
    const markers = game.events.flatMap((event) =>
      event.type === 'intel.report_generated' ? [event.payload.week] : []
    )
    expect(markers).toEqual(completed)
    if (reference) {
      // Compare every persisted field and array in order without publishing hidden game data.
      expect(isDeepStrictEqual(game, reference[label]), `Full autosave replay at ${label}`).toBe(
        true
      )
    }
    checkpoints[label] = game
    return game
  }

  async function atDesk(label: string, week: number) {
    await expect(page.getByRole('heading', { name: 'Operations Overview' })).toBeVisible()
    await expect.poll(() => deskSaveReady(page, readSave, week)).toBe(true)
    return capture(label, week)
  }

  return { checkpoints, capture, atDesk }
}

function reportObservation(before: PersistedStore['game'], after: PersistedStore['game']) {
  const report = before.reports.at(-1)!
  const revisited = after.reports.at(-1)!
  expect(revisited.week).toBe(report.week)
  return {
    reportWeek: report.week,
    sameReport: isDeepStrictEqual(report, revisited),
    spawnedBeforeReload: report.spawnedCases.length,
    spawnedOnReturn: revisited.spawnedCases.length,
    retainedSpawned: report.spawnedCases.filter((id) => revisited.spawnedCases.includes(id)).length,
  }
}

async function runCampaign(browser: Browser, reference?: Checkpoints) {
  const context = await browser.newContext({
    baseURL: 'http://127.0.0.1:5173',
    locale: 'en-US',
    timezoneId: 'UTC',
  })
  const page = await context.newPage()
  const probe = attachPageErrorProbe(page)
  try {
    await observeDeskWrites(page)
    await clearCampaignStorage(page)
    await openFrontDesk(page)
    const { checkpoints, capture, atDesk } = await campaignRecorder(page, reference)
    await atDesk('entry', 1)
    await openFutureExpansionNav(page, 'Agency')
    await expect(page.getByText(/Comparative pressure balanced \(rank 50\)/)).toContainText(
      'no rival payout or staffing skew'
    )
    await openPrimaryNav(page, 'Cases')

    const triage = page.getByRole('region', { name: 'Case triage queue' })
    const incident = triage
      .getByRole('listitem')
      .filter({ has: page.getByTestId(`case-title-link-${archiveCaseId}`) })
    await expect(incident).toContainText('Incident')
    await incident
      .getByRole('button', { name: `Select ${deferredIncident} for triage detail` })
      .click()
    const detail = page.getByRole('region', { name: `Case triage detail: ${deferredIncident}` })
    await expect(detail).toContainText('Stage 1')
    await expect(detail).toContainText('Assign one team')
    await expect(detail).toContainText('Deadline: 1 week')
    const defer = detail.getByRole('button', { name: 'Defer', exact: true })
    const deferWarning = 'Accept delay; escalation may continue while deferred.'
    const warning = detail.getByText(deferWarning, { exact: true })
    await expect(warning).toBeVisible()
    await expect(defer).toHaveAccessibleDescription(deferWarning)
    await expect(defer).toHaveAttribute('aria-pressed', 'false')
    await expect(page.getByRole('tab', { name: 'Assigned (0)', exact: true })).toBeVisible()
    await detail.getByRole('button', { name: 'Route now', exact: true }).focus()
    await page.keyboard.press('Tab')
    await expect(defer).toBeFocused()
    const archivePreCommit = {
      warning: await warning.innerText(),
      knownContext: ['Stage 1', 'Assign one team', 'Deadline: 1 week'],
      accessibleDescriptionVerified: true,
      focusedByKeyboardBeforeCommit: true,
    }
    await page.keyboard.press('Enter')
    await expect(defer).toHaveAttribute('aria-pressed', 'true')
    await expect(detail).toContainText('escalation may continue while deferred')
    await expect(page.getByRole('tab', { name: 'Assigned (0)', exact: true })).toBeVisible()

    const board = page.getByRole('region', { name: 'Contract board' })
    await board.getByRole('button', { name: new RegExp(`^${deployedContract}`) }).click()
    await expect(board.getByRole('heading', { name: deployedContract })).toBeVisible()
    await board.getByRole('button', { name: 'Launch with Night Watch' }).click()
    await expect(page.getByRole('tab', { name: /Assigned \(1\)/ })).toBeVisible()

    await openPrimaryNav(page, 'Operations Desk')
    await atDesk('decisions', 1)
    await advanceOperationalWeek(page)
    await openReport(page, 1)
    const firstClose = await capture('close1', 2)
    const progressed = reportGroup(page, 'Progressed cases')
    await expect(progressed).toContainText(deployedContract)
    await expect(progressed).toContainText('Remaining 1 week')
    const unresolved = reportGroup(page, 'Unresolved cases')
    const deferredResult = unresolved
      .locator(':scope > ul > li')
      .filter({ has: page.getByText(archiveCaseId, { exact: true }) })
    await expect(deferredResult.getByText(deferredIncident, { exact: true })).toBeVisible()
    const expiry = deferredResult.getByText('Case deadline expired before successful resolution.', {
      exact: true,
    })
    await expect(expiry).toBeVisible()
    await expect(deferredResult).toContainText('Spawned follow-up case Campus Outbreak at stage 4.')
    const archiveEvidence = {
      caseId: archiveCaseId,
      title: deferredIncident,
      preCommit: archivePreCommit,
      selectedDisposition: 'Defer',
      postAction: {
        reportWeek: 1,
        reportGroup: 'Unresolved cases',
        visibleRow: await deferredResult.innerText(),
        reportedCause: await expiry.innerText(),
        procedureExecution: 'unknown',
        actualContainmentOutcome: 'unknown',
        epistemicUncertainty: 'unknown',
      },
    }

    await openPrimaryNav(page, 'Cases')
    await expect(page.getByRole('region', { name: 'Case triage queue' })).toContainText(
      'Campus Outbreak'
    )
    const escalatedIncident = page
      .getByRole('region', { name: 'Case triage queue' })
      .getByRole('listitem')
      .filter({ hasText: deferredIncident })
      .first()
    await escalatedIncident
      .getByRole('button', { name: `Select ${deferredIncident} for triage detail` })
      .click()
    const escalatedDetail = page.getByRole('region', {
      name: `Case triage detail: ${deferredIncident}`,
    })
    await expect(escalatedDetail).toContainText('Stage 3')
    await expect(escalatedDetail).toContainText('Requires 3 teams before launch.')
    // The deferred incident's consequence must remain available after loading,
    // not merely appear in the report produced during the transition.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('region', { name: 'Case triage queue' })).toContainText(
      'Campus Outbreak'
    )
    const reloadedIncident = page
      .getByRole('region', { name: 'Case triage queue' })
      .getByRole('listitem')
      .filter({ hasText: deferredIncident })
      .first()
    await reloadedIncident
      .getByRole('button', { name: `Select ${deferredIncident} for triage detail` })
      .click()
    const reloadedDetail = page.getByRole('region', {
      name: `Case triage detail: ${deferredIncident}`,
    })
    await expect(reloadedDetail).toContainText('Stage 3')
    await expect(reloadedDetail).toContainText('Requires 3 teams before launch.')
    await openPrimaryNav(page, 'Operations Desk')
    const weekTwo = await atDesk('return2', 2)
    await advanceOperationalWeek(page)
    await openReport(page, 2)
    const secondClose = await capture('close2', 3)
    const resolved = reportGroup(page, 'Resolved cases')
    const resolvedContract = resolved
      .locator(':scope > ul > li')
      .filter({ hasText: deployedContract })
    await expect(resolvedContract).toContainText('Resolved')
    await expect(resolvedContract).toContainText('Operation value')
    await expect(resolvedContract).toContainText('Funding +15, containment +6, reputation +7.')
    await expect(resolvedContract).toContainText('Detection confidence: 25%')
    await expect(resolvedContract).toContainText('Counter-detection: inactive')
    const outcome = await resolvedContract.innerText()

    await page.reload({ waitUntil: 'domcontentloaded' })
    const reloaded = reportGroup(page, 'Resolved cases')
      .locator(':scope > ul > li')
      .filter({ hasText: deployedContract })
    await expect(reloaded).toHaveText(outcome, { useInnerText: true })

    // Campaign outcomes feed the agency's comparative standing and the next
    // contract decision; both surfaces must retain that history after reload.
    await openFutureExpansionNav(page, 'Agency')
    const rivalSummary = page.getByText(/Comparative pressure severe \(rank 0\)/)
    await expect(rivalSummary).toContainText('contract payouts and recruit quality compress')
    await openPrimaryNav(page, 'Cases')
    const nextOffer = page
      .getByRole('region', { name: 'Contract board' })
      .getByRole('button', { name: /^Blacksite Recon Sweep/ })
    await expect(nextOffer).toContainText('Funding: $24-$42')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(nextOffer).toContainText('Funding: $24-$42')
    await openFutureExpansionNav(page, 'Agency')
    await expect(rivalSummary).toContainText('contract payouts and recruit quality compress')
    await openPrimaryNav(page, 'Operations Desk')
    await expect(page.getByText(/Week 3\s*\/\s*Active cap/i).first()).toBeVisible()
    const weekThree = await atDesk('return3', 3)
    // Leave the next offer uncommitted and observe the third ordinary close in both contexts.
    await advanceOperationalWeek(page)
    await openReport(page, 3)
    await capture('close3', 4)
    expectNoPageErrors(probe)
    return {
      outcome,
      archiveEvidence,
      checkpoints,
      reloadObservations: [
        reportObservation(firstClose, weekTwo),
        reportObservation(secondClose, weekThree),
      ],
    }
  } finally {
    probe.dispose()
    await context.close()
  }
}

test('connected multi-week player path preserves and replays its visible outcome', async ({
  browser,
}) => {
  test.setTimeout(180_000)
  const firstOutcome = await test.step('Fresh campaign through Week 4 and report reload', () =>
    runCampaign(browser))
  const replayOutcome = await test.step('Replay in a second fresh browser context', () =>
    runCampaign(browser, firstOutcome.checkpoints))
  await test.step('Verify persisted replay coverage independently of reload fidelity', async () => {
    const labels = Object.keys(firstOutcome.checkpoints)
    expect(labels).toEqual([
      'entry',
      'decisions',
      'close1',
      'return2',
      'close2',
      'return3',
      'close3',
    ])
    expect(Object.keys(replayOutcome.checkpoints)).toEqual(labels)
    const evidence = {
      seed: 1337,
      storageVersion: GAME_STORE_VERSION,
      equalPersistedGames: labels.map((label) => ({
        label,
        week: firstOutcome.checkpoints[label].week,
      })),
      // Identical losses can replay exactly. These observations do not certify persistence.
      firstReloadObservations: firstOutcome.reloadObservations,
      replayReloadObservations: replayOutcome.reloadObservations,
    }
    const path = test.info().outputPath('persisted-game-replay.json')
    await writeFile(path, JSON.stringify(evidence, null, 2))
    await test.info().attach('persisted-game-replay', { path, contentType: 'application/json' })
  })
  await test.step('Compare visible resolved outcome across both campaigns', async () => {
    expect(replayOutcome.outcome).toBe(firstOutcome.outcome)
    await test.info().attach('visible-outcome-replay', {
      body: JSON.stringify(
        { seed: 1337, firstOutcome: firstOutcome.outcome, replayOutcome: replayOutcome.outcome },
        null,
        2
      ),
      contentType: 'application/json',
    })
  })
  await test.step('Compare Archive decision and report evidence across both campaigns', async () => {
    expect(replayOutcome.archiveEvidence).toEqual(firstOutcome.archiveEvidence)
    await test.info().attach('archive-decision-replay', {
      body: JSON.stringify(
        { seed: 1337, first: firstOutcome.archiveEvidence, replay: replayOutcome.archiveEvidence },
        null,
        2
      ),
      contentType: 'application/json',
    })
  })
})
