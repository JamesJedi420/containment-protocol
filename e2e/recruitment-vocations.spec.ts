import { runTransferControls } from './support/runTransferControls'
import { advanceOperationalWeek, openPrimaryNav } from './support/cpApp'
import { expect, test } from './support/gameplayTest'

test('hire a research fellow and restore their investigator vocation from a saved run', async ({
  page,
}) => {
  const { exportRun, importRun } = runTransferControls(page)

  const startingSave = await exportRun()
  const institutions = startingSave.game.factions!.institutions
  institutions.reputation = 80
  institutions.contacts = institutions.contacts!.filter(
    (contact) => contact.id === 'institutions-halden'
  )
  await importRun(startingSave)
  await advanceOperationalWeek(page)

  const offer = (await exportRun()).game.candidates.find(
    (candidate) => candidate.sourceContactId === 'institutions-halden'
  )
  if (!offer) throw new Error('Week close produced no research fellow from Miren Halden.')
  expect(offer.agentData?.domainStats?.cognitive?.investigation).toEqual(expect.any(Number))
  await openPrimaryNav(page, 'Recruitment')
  const row = page
    .getByRole('article', { name: 'Candidate board' })
    .getByRole('listitem')
    .filter({
      has: page.getByText(offer.name, { exact: true }),
    })
  await expect(row).toContainText('analyst / forensics')
  await expect(row).toContainText('Hire outcome: Case Investigator')
  await row.getByRole('button', { name: 'Hire', exact: true }).click()
  await expect(row).toHaveCount(0)

  const hiredSave = await exportRun()
  const fellow = hiredSave.game.agents[offer.id]
  expect(fellow).toMatchObject({
    name: offer.name,
    role: 'investigator',
    specialization: 'forensics',
    stats: { cognitive: offer.agentData!.domainStats!.cognitive },
  })
  await importRun(startingSave)
  await page.reload()
  expect((await exportRun()).game.agents[offer.id]).toBeUndefined()
  await importRun(hiredSave)
  await page.reload()
  const restored = (await exportRun()).game.agents[offer.id]
  expect(restored).toMatchObject({
    id: fellow.id,
    role: fellow.role,
    specialization: fellow.specialization,
    stats: { cognitive: fellow.stats?.cognitive },
  })
})
