import { createHash } from 'node:crypto'
import { expect, test } from './support/gameplayTest'
import { runTransferControls } from './support/runTransferControls'

test('Tactical Radio uses the approved plate on demand and preserves the text fallback', async ({
  page,
  request,
}, testInfo) => {
  test.setTimeout(120_000)
  const { exportRun, importRun } = runTransferControls(page)
  const campaign = await exportRun()
  const tracked = page.getByRole('article', { name: 'Tracked equipment copies' })
  const plate = tracked.locator('img[src$="equipment/tactical_radio.png"]')
  const play = tracked.getByRole('button', { name: 'Play demonstration' })
  const stop = tracked.getByRole('button', { name: 'Stop demonstration' })
  const name = tracked.getByText('Tactical Radio', { exact: true })
  campaign.game.inventory.tactical_radio = 0
  await importRun(campaign)
  await page.goto('/equipment')
  await expect(tracked).toBeVisible()
  await expect(plate).toHaveCount(0)
  const stocked = await exportRun()
  stocked.game.inventory.tactical_radio = 1
  await importRun(stocked)
  await page.goto('/equipment')
  await expect(play).toBeEnabled()
  const src = await plate.getAttribute('src')
  const response = await request.get(src!)
  expect(
    createHash('sha256')
      .update(await response.body())
      .digest('hex')
  ).toBe('b9973e77d73a85dce7ae1f174f906a6c53ca3796c0c3265b4e15ba3e0b8157b5')
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await name.scrollIntoViewIfNeeded()
    await expect(name).toBeVisible()
    await expect(plate).toHaveAttribute('data-playing', 'false')
    const figure = tracked.locator('figure').filter({ hasText: 'Field operator using a radio' })
    const bounds = await figure.boundingBox()
    expect(bounds!.x).toBeGreaterThanOrEqual(0)
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width)
    await play.click()
    await expect(stop).toBeVisible()
    const cell = await plate.locator('..').boundingBox()
    expect(cell).toBeTruthy()
    const frames = await plate.evaluate((image) => {
      const motion = image.getAnimations()[0]
      if (!motion?.effect) return []
      motion.pause()
      const duration = Number(motion.effect.getComputedTiming().duration)
      return Array.from({ length: 12 }, (_, index) => {
        motion.currentTime = (duration * (index + 0.5)) / 12
        const matrix = new DOMMatrixReadOnly(getComputedStyle(image).transform)
        return [Math.round(0 - matrix.e), Math.round(0 - matrix.f)]
      })
    })
    await testInfo.attach(`frames-${width}.json`, {
      body: JSON.stringify(frames),
      contentType: 'application/json',
    })
    expect(frames).toEqual(
      Array.from({ length: 12 }, (_, index) => [
        Math.round((index % 4) * cell!.width),
        Math.round(Math.floor(index / 4) * cell!.height),
      ])
    )
    await page.screenshot({ path: testInfo.outputPath(`equipment-radio-${width}.png`) })
    await stop.click()
    await expect(play).toBeEnabled()
    // Exercise a full uninterrupted cycle separately from the deterministic cell checks.
    await play.click()
    await expect(stop).toBeVisible()
    await expect(play).toBeEnabled()
  }
  await page.reload()
  await expect(play).toBeEnabled()
  await expect(plate).toHaveAttribute('src', src!)
  await play.click()
  await expect(stop).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(plate).toHaveAttribute('data-playing', 'false')
  await expect(play).toBeHidden()
  await expect(plate).toBeVisible()
  await expect(plate).toHaveCSS('animation-name', 'none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(play).toBeEnabled()
  await expect(plate).toHaveCSS('animation-name', 'none')
  await page.route('**/equipment/tactical_radio.png', (r) => r.abort())
  await page.reload()
  await expect(name).toBeVisible()
  await expect(plate).toHaveCount(0)
  await expect(play).toHaveCount(0)
  await expect(
    tracked.getByRole('button', { name: /track one catalog tactical radio copy/i })
  ).toBeEnabled()
})
