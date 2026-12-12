import { expect, test } from '@playwright/test'

test('Ritual Components retains its paid binder in the order and tracked item after reload', async ({
  page,
}) => {
  const marketListing = (name: string) =>
    page
      .getByRole('list', { name: 'Market listings' })
      .getByRole('listitem')
      .filter({
        has: page.getByText(name, { exact: true }),
      })
  await page.goto('/markets-suppliers')
  const resin = marketListing('Warding Resin')
  await resin.getByRole('button', { name: 'Sell 3 bundles' }).click()
  await resin.getByRole('button', { name: 'Sell 3 bundles' }).click()

  await page.goto('/fabrication')
  const queue = page.getByRole('button', { name: 'Queue Ritual Components' })
  await expect(queue).toBeDisabled()
  await page.goto('/markets-suppliers')
  await marketListing('Pressed Sealant Pellets')
    .getByRole('button', { name: 'Buy 1 bundle' })
    .click()
  await page.goto('/fabrication')
  const materialStock = (name: string) =>
    page.getByRole('listitem').filter({ has: page.getByText(name, { exact: true }) })
  await expect(materialStock('Pressed Sealant Pellets')).toHaveText('Pressed Sealant Pellets1')
  await expect(materialStock('Occult Reagents').getByText('8', { exact: true })).toBeVisible()
  await expect(
    page.getByText('Materials: Occult Reagents x2, Pressed Sealant Pellets x1', { exact: true })
  ).toBeVisible()
  await queue.click()
  const receipt = page.getByText('Inputs: Occult Reagents x2, Pressed Sealant Pellets x1', {
    exact: true,
  })
  await expect(receipt).toBeVisible()
  await expect(materialStock('Occult Reagents').getByText('6', { exact: true })).toBeVisible()
  await expect(materialStock('Pressed Sealant Pellets')).toHaveText('Pressed Sealant Pellets0')
  await expect(materialStock('Warding Resin')).toHaveText('Warding Resin0')
  await expect(queue).toBeDisabled()

  await page.reload()
  await expect(queue).toBeDisabled()
  await expect(
    page.getByText('Materials: Occult Reagents x2, Warding Resin x1', { exact: true })
  ).toBeVisible()
  await expect(receipt).toHaveCount(1)
  await expect(receipt).toBeVisible()

  await page.getByRole('button', { name: 'Advance week', exact: true }).click()
  await expect(receipt).toHaveCount(0)
  await page.goto('/equipment')
  await page
    .getByRole('button', { name: /Track one Ritual Components copy from Fabricated batch/i })
    .click()
  await page.getByRole('button', { name: 'Confirm tracking', exact: true }).click()
  const composition = page.getByText(
    'Batch inputs: Occult Reagents (bulk, ultralight density) ×2, Pressed Sealant Pellets (pellet, density unknown) ×1',
    { exact: true }
  )
  await expect(composition).toBeVisible()
  const copy = composition.locator('..')
  const itemWeight = copy.getByText('Finished item weight: unknown', { exact: true })
  await expect(itemWeight).toBeVisible()
  const identity = await copy.getByText(/^Ritual Components — equipment-instance-/).innerText()
  await page.reload()
  await expect(composition).toBeVisible()
  await expect(copy.getByText(identity, { exact: true })).toBeVisible()
  await expect(itemWeight).toBeVisible()
})
