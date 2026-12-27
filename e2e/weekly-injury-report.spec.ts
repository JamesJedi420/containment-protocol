import { expect, test } from '@playwright/test'
import { createRunExportPayload } from '../src/app/store/runTransfer'
import { createStartingState } from '../src/data/startingState'
import { instantiateEquipmentInstance } from '../src/domain/equipmentInstance'
import {
  advanceOperationalWeek,
  clearCampaignStorage,
  openFrontDesk,
  openPrimaryNav,
} from './support/cpApp'
import { runTransferControls } from './support/runTransferControls'

test('SPE-1354 shows a week-close injury and links to current readiness after reload', async ({
  page,
}) => {
  await clearCampaignStorage(page)
  await openFrontDesk(page)

  // Control the outcome using the injury-recovery test setup. Play produces the injury and report.
  const start = createStartingState()
  start.inventory.tactical_radio = 1
  const equipped = instantiateEquipmentInstance(start, 'tactical_radio', {
    location: { state: 'equipped', agentId: 'a_ava', slot: 'utility1' },
  })
  if (!equipped.ok) throw new Error(equipped.code)
  const game = equipped.state
  const agent = game.agents.a_ava!
  agent.fatigue = 90
  const incident = game.cases['case-003']!
  incident.mode = 'threshold'
  incident.weights = { combat: 1, investigation: 0, utility: 0, social: 0 }
  incident.difficulty = { combat: 999, investigation: 0, utility: 0, social: 0 }
  incident.durationWeeks = 1
  incident.weeksRemaining = 1
  incident.stage = 3
  game.cases = { [incident.id]: incident }
  await test.step('Import the controlled campaign through Operations Desk', async () => {
    await page.getByText('Campaign import and export', { exact: true }).press('Enter')
    const transfer = page.getByRole('region', { name: 'Run Transfer', exact: true })
    const payload = transfer.getByRole('textbox', { name: 'Run payload' })
    await payload.fill(JSON.stringify(createRunExportPayload(game)))
    await transfer.getByRole('button', { name: 'Import Run', exact: true }).press('Enter')
    await expect(transfer.getByRole('status')).toHaveText('Run imported.')
  })

  await test.step('Commit Night Watch through Cases with the keyboard', async () => {
    await openPrimaryNav(page, 'Cases')
    const select = page.getByRole('button', { name: `Select ${incident.title} for triage detail` })
    await select.press('Enter')
    const detail = page.getByRole('region', { name: `Case triage detail: ${incident.title}` })
    const assign = detail.getByRole('button', { name: 'Assign Night Watch', exact: true })
    await assign.press('Enter')
    await expect(detail.getByText('Remaining: 1 week', { exact: true })).toBeVisible()
  })

  await openPrimaryNav(page, 'Operations Desk')
  await advanceOperationalWeek(page)
  const injuries = page.getByRole('region', { name: 'Staff injuries' })
  const injury = injuries.getByRole('listitem').filter({ hasText: `${agent.name} was injured` })
  await expect(injury).toContainText('Recorded severity: moderate')

  const losses = injuries.getByRole('list', { name: 'Recorded equipment losses' })
  await expect(losses).toContainText('Tactical Radio · Record evt-')
  const record = await losses.innerText()
  await page.reload()
  await expect(losses).toHaveText(record)
  await injuries.getByRole('link', { name: 'Review loadouts in Equipment' }).press('Enter')
  await expect(page).toHaveURL(/\/equipment$/)
  await expect(page.getByRole('heading', { name: 'Tracked equipment copies' })).toBeVisible()
  await page.goBack()
  await expect(injury).toContainText('Recorded severity: moderate')
  await injury
    .getByRole('link', { name: `Check current readiness for ${agent.name}` })
    .press('Enter')
  await expect(page).toHaveURL(new RegExp(`/agents/${agent.id}$`))
  await expect(page.getByRole('heading', { name: agent.name })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Operational snapshot' })).toBeFocused()
  await expect(page.getByText('Not eligible', { exact: true })).toBeVisible()
})

test('SPE-1354 records a resignation after mission failure and opens the candidate board', async ({
  page,
}) => {
  await clearCampaignStorage(page)
  const { exportRun, importRun } = runTransferControls(page)
  const start = await exportRun()
  // Control prior trust and mission difficulty only. Assignment and resolution produce the exit.
  const { game } = start
  const mission = game.cases['case-001']!
  mission.mode = 'threshold'
  mission.weights = { combat: 1, investigation: 0, utility: 0, social: 0 }
  mission.difficulty = { combat: 100, investigation: 0, utility: 0, social: 0 }
  mission.durationWeeks = 1
  mission.weeksRemaining = 1
  mission.stage = 3
  game.cases = { [mission.id]: mission }
  const kellan = game.agents.a_kellan!
  const ava = game.agents.a_ava!
  kellan.relationships.a_ava = -1.9
  ava.relationships.a_kellan = -1.9
  kellan.trustDamageByAgent = { a_ava: 1.9 }
  ava.trustDamageByAgent = { a_kellan: 1.9 }
  expect(kellan.status).toBe('active')
  expect(game.events.some((event) => event.type === 'agent.resigned')).toBe(false)
  await importRun(start)
  await openPrimaryNav(page, 'Cases')
  await page
    .getByRole('button', { name: `Select ${mission.title} for triage detail` })
    .press('Enter')
  const detail = page.getByRole('region', { name: `Case triage detail: ${mission.title}` })
  await detail.getByRole('button', { name: 'Assign Night Watch', exact: true }).press('Enter')
  await expect(detail.getByText('Remaining: 1 week', { exact: true })).toBeVisible()
  await openPrimaryNav(page, 'Operations Desk')
  await advanceOperationalWeek(page)
  const digest = page.getByRole('region', { name: 'Field resignations' })
  const loss = digest.getByText('Father Kellan resigned after cumulative loss of trust.', {
    exact: true,
  })
  await expect(loss).toBeVisible()
  const { game: closed } = await exportRun()
  expect(closed.agents.a_kellan?.status).toBe('resigned')
  const exit = closed.events.findIndex((event) => event.type === 'agent.resigned')
  expect(exit).toBeGreaterThanOrEqual(0)
  expect(closed.events[exit]?.payload).toMatchObject({
    week: game.week,
    agentId: kellan.id,
    counterpartId: ava.id,
    reason: 'trust_failure_cumulative',
  })
  expect(
    closed.events.findIndex(
      (event) => event.type === 'intel.report_generated' && event.payload.week === game.week
    )
  ).toBeGreaterThan(exit)
  await page.reload()
  await expect(loss).toBeVisible()
  await expect(
    digest.getByText(`Resignation record ${closed.events[exit]?.id}`, { exact: true })
  ).toBeVisible()
  await digest.getByRole('link', { name: 'Review candidates for team coverage' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Candidate board', exact: true })).toBeFocused()
})
