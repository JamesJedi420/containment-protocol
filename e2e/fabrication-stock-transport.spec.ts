import { expect, test } from '@playwright/test'
import type { GameState } from '../src/domain/models'
import { CP_GAME_STORAGE_KEY } from './support/cpApp'

test('supplier handling delays the heavier Electronic Parts order across reload', async ({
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
  await listing
    .getByRole('button', { name: 'Order supplier delivery (3 bundles)', exact: true })
    .click()

  await page.goto('/fabrication')
  const advance = page.getByRole('button', { name: 'Advance week', exact: true })
  await page.reload()
  await expect(parts).toContainText('No stock to move.')
  await staffIncident('The Whispering Archive', 'Night Watch')
  await advance.click()
  await expect(parts).toContainText('No stock to move.')
  await staffIncident('Vampire Nest in the Stockyards', 'Green Tape')
  await advance.click()
  await expect(parts).toContainText('Stock to move: 0.6 mass units.')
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
