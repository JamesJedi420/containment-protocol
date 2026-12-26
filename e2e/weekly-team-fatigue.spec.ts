import { expect, test } from '@playwright/test'
import { createRunExportPayload } from '../src/app/store/runTransfer'
import { createStartingState } from '../src/data/startingState'
import type { GameState } from '../src/domain/models'
import { createStarterCase } from '../src/domain/templates/startingCases'
import {
  advanceOperationalWeek,
  clearCampaignStorage,
  CP_GAME_STORAGE_KEY,
  openFrontDesk,
  openPrimaryNav,
} from './support/cpApp'

test('SPE-1354 keeps week-close fatigue separate from a changed current roster', async ({
  page,
}) => {
  await clearCampaignStorage(page)
  await openFrontDesk(page)

  // Seed staff fatigue in a quiet campaign. The game still produces both reports through week close.
  const game = createStartingState()
  const team = game.teams.t_nightwatch!
  const returningTeam = game.teams.t_greentape!
  const reserveCandidate = game.agents.a_rook!
  game.cases = {
    'case-quiet-relay': createStarterCase({ id: 'case-quiet-relay', templateId: 'ops-001' }),
  }
  for (const id of team.agentIds) game.agents[id]!.fatigue = 65
  for (const id of returningTeam.agentIds) game.agents[id]!.fatigue = 23
  reserveCandidate.fatigue = 100
  await page.getByText('Campaign import and export', { exact: true }).click()
  await page
    .getByRole('textbox', { name: 'Run payload' })
    .fill(JSON.stringify(createRunExportPayload(game)))
  await page.getByRole('button', { name: 'Import Run', exact: true }).click()
  await expect(page.getByText('Run imported.', { exact: true })).toBeVisible()

  await advanceOperationalWeek(page)
  await advanceOperationalWeek(page)
  const saved: GameState = await page.evaluate(
    (storageKey) => JSON.parse(localStorage.getItem(storageKey)!).state.game,
    CP_GAME_STORAGE_KEY
  )
  const [first, second] = saved.reports.map((report) =>
    report.teamStatus.find((entry) => entry.teamId === team.id)
  )
  if (!first || !second) throw new Error('Expected two week-close fatigue records for Night Watch.')
  expect(first.avgFatigue).not.toBe(second.avgFatigue)
  expect(second.fatigueBand).toBe('critical')

  const cue = page.getByRole('region', { name: 'Week-close team fatigue' })
  const returning = cue.getByRole('listitem').filter({ hasText: returningTeam.name })
  expect(
    saved.reports.map((report) =>
      report.teamStatus.find((entry) => entry.teamId === returningTeam.id)
    )
  ).toMatchObject([
    { avgFatigue: 21, fatigueBand: 'strained' },
    { avgFatigue: 19, fatigueBand: 'steady' },
  ])
  const steady = returning.getByText('Week 1: 21 → Week 2: 19 average fatigue · returned to steady')
  await expect(steady).toBeVisible()
  const returningRoster = returning.getByRole('link', {
    name: `Check current roster for ${returningTeam.name}`,
  })
  const entry = cue.getByRole('listitem').filter({ hasText: team.name })
  const historical = entry.getByText(
    `Week 1: ${first.avgFatigue} → Week 2: ${second.avgFatigue} average fatigue · critical`
  )
  await expect(historical).toBeVisible()
  const currentRoster = entry.getByRole('link', { name: `Check current roster for ${team.name}` })
  await currentRoster.press('Enter')
  const roster = page.getByRole('region', { name: 'Squad roster' })
  await expect(roster).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(roster.getByRole('link').first()).toBeFocused()
  const agentRow = roster.getByRole('listitem').filter({
    has: page.getByRole('link', { name: reserveCandidate.name, exact: true }),
  })
  const closedAverage = page.getByText(`Avg fatigue ${second.avgFatigue}`, { exact: true })
  await expect(closedAverage).toBeVisible()
  await agentRow.getByRole('button', { name: 'Send to reserve' }).click()
  await expect(agentRow).toHaveCount(0)
  await expect(closedAverage).toHaveCount(0)

  await openPrimaryNav(page, 'Operations Desk')
  await page.reload()
  await expect(steady).toBeVisible()
  await returningRoster.press('Enter')
  await expect(roster).toBeFocused()
  await expect(page).toHaveURL(new RegExp(`/teams/${returningTeam.id}$`))
  await openPrimaryNav(page, 'Operations Desk')
  await expect(historical).toBeVisible()
  await currentRoster.press('Enter')
  await expect(roster).toBeFocused()
  await expect(agentRow).toHaveCount(0)

  const reserveButtons = roster.getByRole('button', { name: 'Send to reserve' })
  const remaining = await reserveButtons.count()
  for (let count = remaining; count > 0; count -= 1) {
    await reserveButtons.first().click()
    await expect(reserveButtons).toHaveCount(count - 1)
  }

  await openPrimaryNav(page, 'Operations Desk')
  await expect(historical).toBeVisible()
  await currentRoster.press('Enter')
  const transfer = page.getByRole('combobox', { name: 'Transfer agent into this squad' })
  await expect(transfer).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Transfer in' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(roster.getByRole('link')).toHaveCount(1)

  // Corrupt only the test campaign's saved average, then use the normal reload path.
  await openPrimaryNav(page, 'Operations Desk')
  await expect(steady).toBeVisible()
  await page.evaluate(
    ({ key, teamId }) => {
      const save = JSON.parse(localStorage.getItem(key)!)
      const game: GameState = save.state.game
      const row = game.reports.at(-1)?.teamStatus.find((entry) => entry.teamId === teamId)
      if (!row) throw new Error('Missing saved team status')
      Reflect.deleteProperty(row, 'avgFatigue')
      localStorage.setItem(key, JSON.stringify(save))
    },
    { key: CP_GAME_STORAGE_KEY, teamId: returningTeam.id }
  )
  await page.reload()
  await expect(cue).toContainText(`Fatigue comparison unavailable for ${returningTeam.name}`)
  await expect(cue).not.toContainText('returned to steady')
  await expect(historical).toBeVisible()
  const latest = page.getByRole('region', { name: 'Latest report', exact: true })
  await latest.getByRole('link', { name: 'Week 2', exact: true }).click()
  const status = page.getByRole('region', { name: 'Team status', exact: true })
  await expect(status.getByText(returningTeam.name, { exact: true })).toBeVisible()
})
