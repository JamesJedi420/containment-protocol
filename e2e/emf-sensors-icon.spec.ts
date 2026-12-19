import { expect, test } from './support/gameplayTest'
import { runTransferControls } from './support/runTransferControls'

test('renders the approved EMF Sensors icon in both live Equipment layouts', async ({
  page,
  request,
}, testInfo) => {
  const { exportRun, importRun } = runTransferControls(page)
  const campaign = await exportRun()
  campaign.game.inventory.emf_sensors = 1
  await importRun(campaign)
  await page.goto('/equipment')
  const tracked = page.getByRole('article', { name: 'Tracked equipment copies' })
  const card = tracked.getByRole('listitem').filter({ hasText: 'EMF Sensors' }).first()
  const label = card.getByText('EMF Sensors', { exact: true })
  const icon = card.locator('img')
  await expect(icon).toHaveAttribute('alt', '')
  const source = await icon.getAttribute('src')
  expect(source).toBeTruthy()
  const asset = await request.get(source!)
  expect(asset.ok()).toBe(true)
  expect(await asset.text()).toContain('color="#c4e1e6"')

  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await label.scrollIntoViewIfNeeded()
    await expect(icon).toBeVisible()
    await expect.poll(() => icon.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(24)
    const [iconBox, labelBox, cardBox] = await Promise.all([
      icon.boundingBox(),
      label.boundingBox(),
      card.boundingBox(),
    ])
    expect(iconBox).toMatchObject({ width: 24, height: 24 })
    expect(labelBox!.x - (iconBox!.x + iconBox!.width)).toBeCloseTo(8, 2)
    expect(labelBox!.x + labelBox!.width).toBeLessThan(cardBox!.x + cardBox!.width)
    await expect(
      card.getByRole('button', { name: /track one catalog emf sensors copy/i })
    ).toBeVisible()
    await page.screenshot({ path: testInfo.outputPath(`equipment-${width}.png`) })
  }

  await page.route('**/equipment/emf_sensors.svg', (route) => route.abort())
  await page.reload()
  await expect(label).toBeVisible()
  await expect(icon).toHaveCount(0)
})
