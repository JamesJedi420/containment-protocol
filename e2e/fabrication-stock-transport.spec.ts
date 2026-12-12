import { expect, test } from '@playwright/test'

test('bulk Electronic Parts carry burden follows traded stock after reload', async ({ page }) => {
  const parts = page.getByRole('listitem').filter({
    has: page.getByText('Electronic Parts', { exact: true }),
  })
  const listing = page
    .getByRole('list', { name: 'Market listings' })
    .getByRole('listitem')
    .filter({
      has: page.getByText('Electronic Parts', { exact: true }),
    })
  await page.goto('/fabrication')
  await expect(parts).toContainText(
    'Stock to move: 4.8 mass units. Each unit exceeds one-person carry.'
  )
  await page.goto('/markets-suppliers')
  await listing.getByRole('button', { name: 'Sell 3 bundles' }).click()
  await listing.getByRole('button', { name: 'Sell 3 bundles' }).click()
  await listing.getByRole('button', { name: 'Sell 1 bundle', exact: true }).click()
  await listing.getByRole('button', { name: 'Sell 1 bundle', exact: true }).click()

  await page.goto('/fabrication')
  await expect(parts).toContainText('No stock to move.')
  await page.reload()
  await expect(parts).toContainText('No stock to move.')
  await page.goto('/markets-suppliers')
  await listing.getByRole('button', { name: 'Buy 1 bundle', exact: true }).click()
  await page.goto('/fabrication')
  const handling = parts.getByText(
    'Stock to move: 0.6 mass units. Each unit exceeds one-person carry.',
    { exact: true }
  )
  await expect(handling).toBeVisible()
  await page.reload()
  await expect(handling).toBeVisible()
})
