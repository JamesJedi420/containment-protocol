import { expect, test } from '@playwright/test'
import { runTransferControls } from './support/runTransferControls'
import type { RunExportPayload } from '../src/app/store/runTransfer'
import {
  advanceOperationalWeek,
  clearCampaignStorage,
  openFrontDesk,
  openPrimaryNav,
} from './support/cpApp'

test('SPE-1354 follows a training block from Teams to the dossier and back after cancel', async ({
  page,
}) => {
  await clearCampaignStorage(page)
  await openFrontDesk(page)
  const readiness = page.getByTestId('shell-status-readiness')
  await expect(readiness).toHaveAttribute('href', '/teams')
  await expect(readiness).toHaveAccessibleName(/conditional 2, blocked 0\./)
  await expect(readiness).toHaveAttribute('data-status-tone', 'warning')
  const academy = page.getByRole('link', { name: 'Open academy', exact: true })
  await academy.click()
  const trainee = page
    .locator('#training-roster')
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name: 'Ava Brooks', exact: true }) })
  await trainee.getByRole('button', { name: 'Analysis Lab', exact: true }).click()
  const queue = page.locator('#training-active-queue')
  await expect(queue.getByText('Analysis Lab', { exact: true })).toBeVisible()
  await expect(readiness).toHaveAccessibleName(/conditional 1, blocked 1\./)
  await expect(readiness).toHaveAttribute('data-status-tone', 'danger')

  const agency = page
    .getByRole('navigation', { name: 'Future expansion systems' })
    .getByRole('link', { name: 'Agency', exact: true })
  await agency.press('Enter')
  const restricted = page.getByText('Teams: 2 total / 1 ready / 1 blocked by training / 0 deployed', {
    exact: true,
  })
  await expect(restricted).toBeVisible()
  await page.reload()
  await expect(restricted).toBeVisible()
  await expect(readiness).toHaveAccessibleName(/conditional 1, blocked 1\./)
  await expect(readiness).toHaveAttribute('data-status-tone', 'danger')

  const teams = page.getByRole('link', { name: 'Teams', exact: true })
  await teams.press('Enter')
  const results = page.getByRole('list', { name: 'Team results' })
  const unit = { name: /response unit night watch/i }
  const squad = results.getByRole('listitem').filter({ has: page.getByRole('link', unit) })
  await expect(squad.getByText('In training', { exact: true })).toBeVisible()
  await expect(squad.getByText('ready', { exact: true })).toHaveCount(0)
  const link = results.getByRole('link', unit)
  await link.focus()
  await expect(link).toBeFocused()
  await page.keyboard.press('Enter')
  const status = page.getByText('Status: In training', { exact: true })
  await expect(status).toBeVisible()
  await page.reload()
  await expect(status).toBeVisible()
  await expect(page.getByText(/this squad cannot deploy right now/i)).toBeVisible()

  await openPrimaryNav(page, 'Operations Desk')
  await academy.press('Enter')
  const cancel = queue.getByRole('button', { name: 'Cancel Training', exact: true })
  await cancel.press('Enter')
  await expect(cancel).toHaveCount(0)
  await expect(readiness).toHaveAccessibleName(/conditional 2, blocked 0\./)
  await expect(readiness).toHaveAttribute('data-status-tone', 'warning')
  await agency.press('Enter')
  await expect(page.getByText('Teams: 2 total / 2 ready / 0 deployed', { exact: true })).toBeVisible()
  await expect(restricted).toHaveCount(0)
  await teams.press('Enter')
  await expect(squad.getByText('ready', { exact: true })).toBeVisible()
  await expect(squad.getByText('In training', { exact: true })).toHaveCount(0)
})

test('SPE-1354 keeps recorded coaching assignments separate from current coverage', async ({
  page,
}) => {
  await clearCampaignStorage(page)
  await openFrontDesk(page)
  await page.getByText('Campaign import and export', { exact: true }).click()
  const payload = page.getByRole('textbox', { name: 'Run payload' })
  await page.getByRole('button', { name: 'Export Run', exact: true }).click()
  const exported: RunExportPayload = JSON.parse(await payload.inputValue())
  // Supply an eligible instructor. The player actions below produce all assignment events.
  exported.game.staff['weekly-coaching-instructor'] = {
    role: 'instructor',
    name: 'Morgan Reed',
    efficiency: 80,
    instructorSpecialty: 'investigation',
  }
  await payload.fill(JSON.stringify(exported))
  await page.getByRole('button', { name: 'Import Run', exact: true }).click()
  await expect(page.getByText('Run imported.', { exact: true })).toBeVisible()

  await page
    .getByRole('navigation', { name: 'MVP systems' })
    .getByRole('link', { name: 'Training Division', exact: true })
    .click()
  const trainee = page
    .locator('#training-roster')
    .getByRole('listitem')
    .filter({
      has: page
        .getByRole('button', { name: 'Analysis Lab', exact: true })
        .and(page.locator(':enabled')),
    })
    .first()
  const agentName = await trainee.getByRole('link').first().innerText()
  await trainee.getByRole('button', { name: 'Analysis Lab', exact: true }).click()
  await page.getByRole('button', { name: 'Show advanced panels' }).click()
  const instructor = page.getByRole('listitem').filter({
    has: page.getByText('Morgan Reed', { exact: true }),
  })
  await instructor.getByRole('button', { name: `Assign to ${agentName}`, exact: true }).click()
  await expect(instructor.getByText(`Currently coaching ${agentName}.`)).toBeVisible()

  await openPrimaryNav(page, 'Operations Desk')
  await openFrontDesk(page)
  await advanceOperationalWeek(page)
  const digest = page.getByRole('region', { name: 'Coaching assignments' })
  await page.getByText('Campaign import and export', { exact: true }).click()
  await page.getByRole('button', { name: 'Export Run', exact: true }).click()
  const closed: RunExportPayload = JSON.parse(await payload.inputValue())
  const assignment = closed.game.events.find(
    (event) =>
      event.type === 'agent.instructor_assigned' &&
      event.payload.staffId === 'weekly-coaching-instructor'
  )
  if (assignment?.type !== 'agent.instructor_assigned') {
    throw new Error('Expected the recorded instructor assignment.')
  }
  expect(assignment.payload.agentName).toBe(agentName)
  const historicalAssignment = digest.getByText(`Morgan Reed was assigned to coach ${agentName}`)
  const reference = digest.getByText(`Coaching record ${assignment.id}`)
  await expect(historicalAssignment).toBeVisible()
  await expect(reference).toBeVisible()

  const checkAssignments = digest.getByRole('link', { name: 'Check current coaching assignments' })
  const assignments = page.getByRole('heading', { name: 'Instructor Assignments' })
  await checkAssignments.press('Enter')
  await expect(assignments).toBeFocused()
  const unassign = instructor.getByRole('button', { name: 'Unassign', exact: true })
  await page.keyboard.press('Tab')
  await expect(unassign).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(
    instructor.getByRole('button', { name: `Assign to ${agentName}`, exact: true })
  ).toBeVisible()

  await openPrimaryNav(page, 'Operations Desk')
  await page.reload()
  await expect(historicalAssignment).toBeVisible()
  await expect(reference).toBeVisible()
  await checkAssignments.press('Enter')
  await expect(assignments).toBeFocused()
  await expect(
    instructor.getByRole('button', { name: `Assign to ${agentName}`, exact: true })
  ).toBeVisible()

  await openPrimaryNav(page, 'Operations Desk')
  await advanceOperationalWeek(page)
  await expect(digest.getByText('No coaching assignments recorded for this week.')).toBeVisible()
})

test('SPE-1354 records an instructor hire through week close and reload', async ({ page }) => {
  await clearCampaignStorage(page)
  const { exportRun, importRun } = runTransferControls(page)
  const start = await exportRun()
  // Supply a candidate only. Recruitment must create the instructor and the event.
  const id = 'weekly-instructor-candidate'
  const name = 'Robin Vale'
  start.game.candidates.push({
    id,
    name,
    age: 42,
    category: 'instructor',
    hireStatus: 'candidate',
    weeklyCost: 15,
    weeklyWage: 15,
    revealLevel: 2,
    expiryWeek: 5,
    evaluation: { overallVisible: true, potentialVisible: true, rumorTags: [] },
    instructorData: { instructorSpecialty: 'investigation', efficiency: 80 },
  })
  expect(start.game.staff[id]).toBeUndefined()
  await importRun(start)
  await openPrimaryNav(page, 'Recruitment')
  const candidate = page
    .getByRole('article', { name: 'Candidate board' })
    .getByRole('listitem')
    .filter({ has: page.getByText(name, { exact: true }) })
  await candidate.getByRole('button', { name: 'Hire', exact: true }).click()
  await expect(candidate).toHaveCount(0)

  await openPrimaryNav(page, 'Operations Desk')
  await openFrontDesk(page)
  const intake = page.getByRole('region', { name: 'Instructor hiring' })
  await expect(intake).toHaveCount(0)
  await advanceOperationalWeek(page)
  const detail = intake.getByText(`${name} joined as an instructor.`, { exact: true })
  await expect(detail).toBeVisible()
  const closed = await exportRun()
  expect(closed.game.staff[id]).toMatchObject({ role: 'instructor', name })
  expect(closed.game.agents[id]).toBeUndefined()
  const hire = closed.game.events.find(
    (event) => event.type === 'agent.hired' && event.payload.candidateId === id
  )
  expect(hire?.payload).toMatchObject({
    week: start.game.week,
    agentId: id,
    agentName: name,
    recruitCategory: 'instructor',
  })

  await page.reload()
  await expect(detail).toBeVisible()
  await expect(intake.getByText(`Hiring record ${hire?.id}`, { exact: true })).toBeVisible()
  await intake.getByRole('link', { name: 'Review instructor assignments' }).press('Enter')
  await expect(page.getByRole('heading', { name: 'Instructor Assignments' })).toBeFocused()
  await expect(page.getByText(name, { exact: true }).first()).toBeVisible()
  await openPrimaryNav(page, 'Operations Desk')
  await advanceOperationalWeek(page)
  await expect(intake.getByText('No instructor hires recorded for this week.')).toBeVisible()
  await expect(intake.getByRole('link')).toHaveCount(0)
})

test('SPE-1354 compares an ordinary support hire with inaction and focuses operational posts', async ({
  page,
}) => {
  await clearCampaignStorage(page)
  await advanceOperationalWeek(page)
  const { exportRun, importRun } = runTransferControls(page)
  const start = await exportRun()
  const intake = page.getByRole('region', { name: 'Support staff hiring' })
  const review = intake.getByRole('link', { name: 'Review operational posts' })
  // Close the same ordinary week first without hiring, then restore the pre-decision export.
  await advanceOperationalWeek(page)
  await expect(intake.getByText('No support hires recorded for this week.')).toBeVisible()
  await expect(review).toHaveCount(0)
  await exportRun()
  await importRun(start)
  await openPrimaryNav(page, 'Recruitment')
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('staff')
  const board = page.getByRole('article', { name: 'Candidate board' })
  const enabled = page
    .getByRole('button', { name: 'Hire', exact: true })
    .and(page.locator(':enabled'))
  const row = board.getByRole('listitem').filter({ has: enabled }).first()
  const name = await row.locator('p').first().innerText()
  const candidate = start.game.candidates.find(
    (entry) => entry.category === 'staff' && entry.name === name
  )
  if (!candidate) throw new Error('Expected an ordinary staff candidate in the exported week.')
  expect(start.game.staff[candidate.id]).toBeUndefined()
  await row.getByRole('button', { name: 'Hire', exact: true }).press('Enter')
  await expect(board.getByText(name, { exact: true })).toHaveCount(0)
  await openPrimaryNav(page, 'Operations Desk')
  await expect(review).toHaveCount(0)
  await advanceOperationalWeek(page)
  const recorded = intake.getByText(`Support hire recorded as ${name}.`, { exact: true })
  await expect(recorded).toBeVisible()
  const { game: closed } = await exportRun()
  expect(closed.staff[candidate.id]).toBeDefined()
  expect(closed.agents[candidate.id]).toBeUndefined()
  const hire = closed.events.find(
    (event) => event.type === 'agent.hired' && event.payload.candidateId === candidate.id
  )
  expect(hire?.payload).toMatchObject({
    agentId: candidate.id,
    agentName: name,
    recruitCategory: 'staff',
    week: start.game.week,
  })
  await page.reload()
  await expect(recorded).toBeVisible()
  await expect(intake.getByText(`Hiring record ${hire?.id}`, { exact: true })).toBeVisible()
  await review.press('Enter')
  await expect(page).toHaveURL(/\/agency#operational-staff-posts$/)
  await expect(page.getByRole('heading', { name: 'Operational post assignments' })).toBeFocused()
  await expect(page.getByRole('group', { name, exact: true })).toBeVisible()
})
