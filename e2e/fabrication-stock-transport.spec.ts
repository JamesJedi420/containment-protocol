import { expect, test } from '@playwright/test'
import type { GameState } from '../src/domain/models'
import type { RunExportPayload } from '../src/app/store/runTransfer'
import { CP_GAME_STORAGE_KEY, openFrontDesk } from './support/cpApp'

test('Electronic Parts delivery commits and releases Logistics capacity across reload', async ({
  page,
}) => {
  const parts = page.getByRole('listitem').filter({
    has: page.getByText('Electronic Parts', { exact: true }),
  })
  const listing = page
    .getByRole('list', { name: 'Market listings' })
    .getByRole('listitem')
    .filter({
      has: page.getByText('Electronic Parts', { exact: true }),
    })
  async function staffIncident(title: string, team: string) {
    await page.goto('/cases')
    await page.getByRole('button', { name: `Select ${title} for triage detail` }).click()
    await page
      .getByRole('region', { name: `Case triage detail: ${title}` })
      .getByRole('button', { name: `Assign ${team}`, exact: true })
      .click()
    await page.goto('/fabrication')
  }

  await page.goto('/fabrication')
  await expect(parts).toContainText('Stock to move: 4.8 mass units.')
  await page.goto('/')
  await openFrontDesk(page)
  await page.getByText('Campaign import and export', { exact: true }).click()
  await page.getByRole('button', { name: 'Export Run', exact: true }).click()
  const payload = page.getByRole('textbox', { name: 'Run payload' })
  const exported: RunExportPayload = JSON.parse(await payload.inputValue())
  exported.game.staff['haul-worker'] = { specialty: 'logistics' }
  await payload.fill(JSON.stringify(exported))
  await page.getByRole('button', { name: 'Import Run', exact: true }).click()
  await expect(page.getByText('Run imported.', { exact: true })).toBeVisible()
  const heavy = listing.getByRole('button', {
    name: 'Order supplier delivery (3 bundles)',
    exact: true,
  })
  const light = listing.getByRole('button', {
    name: 'Order supplier delivery (1 bundle)',
    exact: true,
  })
  await page.goto('/markets-suppliers')
  await expect(heavy).toBeDisabled()
  await expect(listing).toContainText('A free worker in a Logistics post is required')
  await expect(light).toBeEnabled()
  await page.goto('/agency')
  await page.getByRole('button', { name: /^Assign to Logistics post 1 —/ }).click()
  await page.goto('/markets-suppliers')
  await listing.getByRole('button', { name: 'Sell 3 bundles' }).click()
  await listing.getByRole('button', { name: 'Sell 3 bundles' }).click()
  await listing.getByRole('button', { name: 'Sell 1 bundle', exact: true }).click()
  await listing.getByRole('button', { name: 'Sell 1 bundle', exact: true }).click()
  await expect(listing).toContainText(
    '1.2 extra person-weeks of handling (adds 2 weeks to delivery)'
  )
  await listing
    .getByRole('button', { name: 'Order supplier delivery (1 bundle)', exact: true })
    .click()
  await heavy.click()
  async function verifyCapacity(active: number, released: number) {
    await page.goto('/markets-suppliers')
    await page.reload()
    const receipts = await page.evaluate((key) => {
      const game: GameState = JSON.parse(localStorage.getItem(key)!).state.game
      const ledger = game.staffTimeAllocations
      return ledger && 'commitments' in ledger
        ? ledger.commitments.filter(
            (c) => c.destination.startsWith('supplier-haul:') && c.staffIds.includes('haul-worker')
          )
        : []
    }, CP_GAME_STORAGE_KEY)
    expect(receipts.filter((c) => c.status === 'active')).toHaveLength(active)
    expect(receipts.filter((c) => c.status === 'released')).toHaveLength(released)
    if (active) await expect(heavy).toBeDisabled()
    else await expect(heavy).toBeEnabled()
    await page.goto('/fabrication')
  }
  await verifyCapacity(1, 0)
  const advance = page.getByRole('button', { name: 'Advance week', exact: true })
  await page.reload()
  await expect(parts).toContainText('No stock to move.')
  await staffIncident('The Whispering Archive', 'Night Watch')
  await advance.click()
  await expect(parts).toContainText('No stock to move.')
  await verifyCapacity(1, 1)
  await staffIncident('Vampire Nest in the Stockyards', 'Green Tape')
  await advance.click()
  await expect(parts).toContainText('Stock to move: 0.6 mass units.')
  await verifyCapacity(0, 2)
  await advance.click()
  await page.reload()
  await expect(parts).toContainText('Stock to move: 0.6 mass units.')
  await advance.click()
  await expect(parts).toContainText('Stock to move: 2.4 mass units.')
  await page.reload()
  await expect(parts).toContainText('Stock to move: 2.4 mass units.')
  const fulfilled = await page.evaluate((key) => {
    const saved: { state: { game: GameState } } = JSON.parse(localStorage.getItem(key)!)
    return saved.state.game.agency?.fundingState?.procurementBacklog
      .filter(({ itemId }) => itemId === 'electronic_parts')
      .map(({ status, delayWeeks, quantity }) => ({ status, delayWeeks, quantity }))
  }, CP_GAME_STORAGE_KEY)
  expect(fulfilled).toEqual([
    { status: 'fulfilled', delayWeeks: 1, quantity: 1 },
    { status: 'fulfilled', delayWeeks: 3, quantity: 3 },
  ])
})
