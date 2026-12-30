import { expect, test, type Locator, type Page } from '@playwright/test'
import type { RunExportPayload } from '../src/app/store/runTransfer'
import {
  advanceOperationalWeek,
  clearCampaignStorage,
  CP_GAME_STORAGE_KEY,
  openFrontDesk,
  openFutureExpansionNav,
  openPrimaryNav,
} from './support/cpApp'

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

const unassignedCapacity =
  'Capacity counts usable operational-post occupants. Headcount excludes instructors. Operational staff headcount 1 Assigned personnel 0 Effective operational capacity 0'
const assignedCapacity =
  'Capacity counts usable operational-post occupants. Headcount excludes instructors. Operational staff headcount 1 Assigned personnel 1 Effective operational capacity 1'

async function connectStaffingController(page: Page) {
  await page.addInitScript(() => {
    const pad = { pressed: -1 }
    Object.assign(window, { staffingPad: pad })
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [
        {
          index: 0,
          connected: true,
          mapping: 'standard',
          buttons: Array.from({ length: 17 }, (_, i) => ({
            pressed: pad.pressed === i,
            value: Number(pad.pressed === i),
          })),
        },
      ],
    })
  })

  return async (button: number) => {
    await page.evaluate(async (pressed) => {
      const pad = (window as unknown as { staffingPad: { pressed: number } }).staffingPad
      pad.pressed = -1
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
      pad.pressed = pressed
    }, button)
  }
}

async function openStaffingWithNewHire(page: Page) {
  await clearCampaignStorage(page)
  await advanceOperationalWeek(page)
  await openPrimaryNav(page, 'Recruitment')
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('staff')
  await page
    .getByRole('article', { name: 'Candidate board' })
    .getByRole('button', { name: 'Hire', exact: true })
    .and(page.locator(':enabled'))
    .first()
    .tap()
  await openFutureExpansionNav(page, 'Agency')
  return page.getByRole('article', { name: 'Operational staffing' })
}

test('restores staffing shortcut focus after browser Back and Forward', async ({ page }) => {
  const staffing = await openStaffingWithNewHire(page)
  const shortcut = staffing.getByRole('link', { name: 'Manage operational posts' })
  const heading = staffing.getByRole('heading', { name: 'Operational post assignments' })
  const firstPost = staffing.getByRole('button', { name: /^Assign to .* post 1 — / })

  await shortcut.focus()
  await page.keyboard.press('Enter')
  await expect(heading).toBeFocused()
  await expect(heading).toHaveAccessibleDescription(unassignedCapacity)

  await page.keyboard.press('Tab')
  await expect(firstPost).toBeFocused()
  await expect(firstPost).toHaveAccessibleDescription('Current post: Unassigned')
  await page.keyboard.press('Alt+Shift+KeyM')
  await expect(heading).toBeFocused()

  await page.goBack()
  await expect(page).toHaveURL(/\/agency$/)
  await expect(shortcut).toBeFocused()

  await page.goForward()
  await expect(page).toHaveURL(/\/agency#operational-staff-posts$/)
  await expect(heading).toBeFocused()
  await expect(heading).toHaveAccessibleDescription(unassignedCapacity)
  await page.keyboard.press('Tab')
  await expect(firstPost).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  const unassign = staffing.getByRole('button', { name: /^Unassign post — / })
  await expect(unassign).toBeFocused()
  await expect(unassign).toBeDisabled()
  await expect(unassign).toHaveAccessibleDescription('Current post: Unassigned')
})

test('restores staffing focus through controller Back and Forward after reopening', async ({
  page,
}) => {
  const press = await connectStaffingController(page)
  const staffing = await openStaffingWithNewHire(page)
  const shortcut = staffing.getByRole('link', { name: 'Manage operational posts' })
  const heading = staffing.getByRole('heading', { name: 'Operational post assignments' })
  const firstPost = staffing.getByRole('button', { name: /^Assign to .* post 1 — / })
  const back = 4
  const forward = 5
  const managePosts = 7
  const right = 15

  await expect(shortcut).toBeVisible()
  await press(managePosts)
  await expect(page).toHaveURL(/\/agency#operational-staff-posts$/)
  await expect(heading).toBeFocused()
  await press(right)
  await expect(firstPost).toBeFocused()
  await press(managePosts)
  await expect(heading).toBeFocused()

  await press(back)
  await expect(page).toHaveURL(/\/agency$/)
  await expect(shortcut).toBeFocused()

  await press(forward)
  await expect(page).toHaveURL(/\/agency#operational-staff-posts$/)
  await expect(heading).toBeFocused()
  await expect(heading).toHaveAccessibleDescription(unassignedCapacity)
  await press(right)
  await expect(firstPost).toBeFocused()
  await expect(firstPost).toHaveAccessibleDescription('Current post: Unassigned')
})

test('opens staffing with the remapped controller shortcut after reload', async ({ page }) => {
  const press = await connectStaffingController(page)
  const staffing = await openStaffingWithNewHire(page)
  const shortcut = staffing.getByRole('link', { name: 'Manage operational posts' })
  const heading = staffing.getByRole('heading', { name: 'Operational post assignments' })
  const defaultManagePosts = 7
  const remappedManagePosts = 2

  await expect(shortcut).toBeVisible()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true })
  await settings
    .getByRole('button', {
      name: /^Change manage operational posts in Agency Command controller$/i,
    })
    .click()
  await press(remappedManagePosts)
  await expect(settings.getByRole('status')).toHaveText('Controls saved on this device.')
  await settings.getByRole('button', { name: 'Close settings' }).click()
  await expect(settings).toBeHidden()

  await page.reload()
  await expect(shortcut).toBeVisible()
  await press(defaultManagePosts)
  // Give the gamepad poller time to observe the removed binding before testing its replacement.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  )
  await expect(page).toHaveURL(/\/agency$/)
  await expect(heading).not.toBeFocused()

  await press(remappedManagePosts)
  await expect(page).toHaveURL(/\/agency#operational-staff-posts$/)
  await expect(heading).toBeFocused()
  await expect(heading).toHaveAccessibleDescription(unassignedCapacity)
})

test('restores the remapped staffing key and keeps the controller shortcut after reload', async ({
  page,
}) => {
  const press = await connectStaffingController(page)
  const staffing = await openStaffingWithNewHire(page)
  const shortcut = staffing.getByRole('link', { name: 'Manage operational posts' })
  const heading = staffing.getByRole('heading', { name: 'Operational post assignments' })

  await expect(shortcut).toBeVisible()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true })
  await settings
    .getByRole('button', {
      name: /^Change manage operational posts in Agency Command keyboard$/i,
    })
    .press('Enter')
  await page.keyboard.press('Alt+Shift+KeyP')
  await expect(settings.getByRole('status')).toHaveText('Controls saved on this device.')
  await settings.getByRole('button', { name: 'Close settings' }).press('Enter')
  await expect(settings).toBeHidden()

  await page.reload()
  await expect(shortcut).toBeVisible()
  await shortcut.focus()
  await page.keyboard.press('Alt+Shift+KeyM')
  await expect(page).toHaveURL(/\/agency$/)
  await expect(shortcut).toBeFocused()

  await page.keyboard.press('Alt+Shift+KeyP')
  await expect(page).toHaveURL(/\/agency#operational-staff-posts$/)
  await expect(heading).toBeFocused()
  await expect(heading).toHaveAccessibleDescription(unassignedCapacity)

  await press(4)
  await expect(shortcut).toBeFocused()
  await press(7)
  await expect(page).toHaveURL(/\/agency#operational-staff-posts$/)
  await expect(heading).toBeFocused()
  await expect(heading).toHaveAccessibleDescription(unassignedCapacity)
})

test('hires, assigns, moves, reloads, and unassigns staff using touch, controller, and keyboard', async ({
  page,
}) => {
  const press = await connectStaffingController(page)
  const staffing = await openStaffingWithNewHire(page)
  const effective = staffing
    .locator('dt')
    .filter({ hasText: 'Effective operational capacity' })
    .locator('+ dd')
  const destination = staffing.getByRole('heading', { name: 'Operational post assignments' })
  const managePosts = staffing.getByRole('link', { name: 'Manage operational posts' })
  await expect(effective).toHaveText('0')
  await expect(managePosts).toBeVisible()
  await expect(destination).not.toBeFocused()
  await press(7)
  await expect(destination).toBeFocused()
  await expect(page).toHaveURL(/agency#operational-staff-posts$/)
  const person = staffing.getByRole('group')
  const name = (await person.locator('legend').innerText()).trim()
  const postButton = (label: RegExp) => person.getByRole('button').filter({ hasText: label })
  const firstPost = postButton(/^Assign to .* post 1$/)
  await press(15)
  await expect(firstPost).toBeFocused()
  await expect(firstPost).toHaveAccessibleName(`${await firstPost.innerText()} — ${name}`)
  await firstPost.tap()
  await expect(effective).toHaveText('1')
  const firstAssignedPost = postButton(/^Current post: .* post 1$/)
  await expect(firstAssignedPost).toBeFocused()
  await expect(firstAssignedPost).toHaveAccessibleName(
    `${await firstAssignedPost.innerText()} — ${name}`
  )
  await page.keyboard.press('Shift+Tab')
  await expect(managePosts).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(destination).toBeFocused()
  await expect(destination).toHaveAccessibleDescription(assignedCapacity)
  await page.keyboard.press('Tab')
  await expect(firstAssignedPost).toBeFocused()
  await expect(firstAssignedPost).toHaveAccessibleDescription('')

  await press(15)
  const secondPost = postButton(/^Move to .* post 2$/)
  await expect(secondPost).toBeFocused()
  await expect(secondPost).toHaveAccessibleName(`${await secondPost.innerText()} — ${name}`)
  await expect(secondPost).toHaveAccessibleDescription(await firstAssignedPost.innerText())
  await press(0)
  const current = postButton(/^Current post: .* post 2$/)
  await expect(current).toBeVisible()
  await expect(staffing.getByRole('status')).toHaveText(/Post reassigned\./)
  await page.reload()
  await expect(current).toBeVisible()
  await expect(effective).toHaveText('1')
  const unassign = staffing.getByRole('button', { name: `Unassign post — ${name}`, exact: true })
  await managePosts.press('Enter')
  await expect(destination).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(unassign).toBeFocused()
  await expect(unassign).toBeEnabled()
  await expect(unassign).toHaveAccessibleDescription(await current.innerText())
  await page.keyboard.press('Enter')
  await expect(person.getByText('Current post: Unassigned')).toBeVisible()
  await expect(unassign).toBeFocused()
  await expect(unassign).toBeDisabled()
  await expect(unassign).toHaveAccessibleDescription('Current post: Unassigned')
  await expect(effective).toHaveText('0')
  await page.keyboard.press('Alt+Shift+KeyM')
  await expect(destination).toBeFocused()
  await expect(destination).toHaveAccessibleDescription(unassignedCapacity)
  const fits = await staffing.evaluate((panel) => panel.scrollWidth <= panel.clientWidth)
  expect(fits).toBe(true)
})

async function buttonFeedback(control: Locator) {
  return control.evaluate(async (element) => {
    // Sample the settled state, not the first frame of a hover or press transition.
    await Promise.all(element.getAnimations().map((animation) => animation.finished))
    const { backgroundColor, borderTopColor, boxShadow, color, transform } =
      getComputedStyle(element)
    return { backgroundColor, borderTopColor, boxShadow, color, transform }
  })
}

test('keeps unavailable Continue idle and skips it when tabbing to Settings', async ({ page }) => {
  await page.goto('/main-menu')
  const resume = page.getByRole('button', { name: 'Continue', exact: true })
  const settings = page.getByRole('button', { name: 'Settings', exact: true })
  await expect(resume).toHaveJSProperty('disabled', true)
  await expect(resume).toHaveCSS('border-top-style', 'dashed')
  await expect(resume).toHaveAccessibleDescription('No campaign is ready to continue.')
  const saved = () => page.evaluate((key) => localStorage.getItem(key), CP_GAME_STORAGE_KEY)
  const before = await saved()
  const idle = await buttonFeedback(resume)
  await resume.hover()
  expect.soft(await buttonFeedback(resume)).toEqual(idle)
  await page.mouse.down()
  expect.soft(await buttonFeedback(resume)).toEqual(idle)
  await page.mouse.up()
  await expect(page.getByRole('heading', { name: 'Main Menu' })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(settings).toBeFocused()
  await expect(settings).toHaveCSS('outline-style', 'solid')
  // Settings is a shared, non-pilot button and must keep its existing feedback.
  const normal = await buttonFeedback(settings)
  await settings.hover()
  expect((await buttonFeedback(settings)).backgroundColor).not.toBe(normal.backgroundColor)
  await page.mouse.down()
  expect((await buttonFeedback(settings)).transform).not.toBe('none')
  await page.mouse.up()
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
  expect(await saved()).toBe(before)
})

test('keeps enabled post feedback while respecting reduced motion', async ({ page }) => {
  const staffing = await openStaffingWithNewHire(page)
  const first = staffing.getByRole('button', { name: /^Assign to .* post 1 — / })
  const unassign = staffing.getByRole('button', { name: /^Unassign post — / })
  const heading = staffing.getByRole('heading', { name: 'Operational post assignments' })

  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion })
    const control = reducedMotion === 'reduce' ? unassign : first
    await expect(control).toBeEnabled()
    await page.mouse.move(0, 0)
    const idle = await buttonFeedback(control)
    await control.hover()
    expect((await buttonFeedback(control)).backgroundColor).not.toBe(idle.backgroundColor)
    await page.mouse.down()
    expect(await control.evaluate((element) => element.matches(':active'))).toBe(true)
    const pressed = await buttonFeedback(control)
    expect(pressed.boxShadow).not.toBe(idle.boxShadow)
    if (reducedMotion === 'reduce') expect.soft(pressed.transform).toBe('none')
    else expect(pressed.transform).not.toBe('none')
    await page.mouse.up()
    await expect(heading).toHaveAccessibleDescription(
      reducedMotion === 'reduce' ? unassignedCapacity : assignedCapacity
    )
  }
})

test('keeps focus when a controller unassigns an operational post', async ({ page }) => {
  const press = await connectStaffingController(page)
  const staffing = await openStaffingWithNewHire(page)
  const heading = staffing.getByRole('heading', { name: 'Operational post assignments' })
  const person = staffing.getByRole('group')
  const firstPost = person.getByRole('button', { name: /^Assign to .* post 1 — / })
  const current = person.getByRole('button', { name: /^Current post: .* post 1 — / })
  const secondPost = person.getByRole('button', { name: /^Move to .* post 2 — / })
  const unassign = person.getByRole('button', { name: /^Unassign post — / })
  const feedback = staffing.getByRole('status')
  const effectiveCapacity = staffing
    .locator('dt')
    .filter({ hasText: 'Effective operational capacity' })
    .locator('+ dd')

  const assigned = staffing.locator('dt').filter({ hasText: 'Assigned personnel' }).locator('+ dd')
  const assignment = person.locator('p[aria-live="polite"]')

  async function expectUnavailableActionToStayIdle(
    control: Locator,
    expectedAssignment: string,
    count: '0' | '1'
  ) {
    // Any command attempt replaces this keyed feedback span, including on rejection.
    const feedbackMessage = await feedback.locator('span').elementHandle()
    const button = await control.elementHandle()
    const clicks = await button.evaluateHandle((element) => {
      if (!(element instanceof HTMLButtonElement)) throw new Error('Expected a native post button')
      const received: string[] = []
      element.addEventListener(
        'click',
        (event) => {
          if (!event.isTrusted || event.target !== element) received.push('unexpected')
          else received.push(event.pointerType || 'keyboard')
        },
        true
      )
      return received
    })

    async function expectUnchangedStaffing() {
      expect(await feedbackMessage.evaluate((message) => message.isConnected)).toBe(true)
      await expect(control).toBeFocused()
      await expect(assignment).toHaveText(expectedAssignment)
      await expect(assigned).toHaveText(count)
      await expect(effectiveCapacity).toHaveText(count)
    }

    async function pointerTarget() {
      // Coordinate input bypasses ARIA actionability without bypassing the browser's hit target.
      await button.evaluate((element) =>
        element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
      )
      const hit: { point: { x: number; y: number } | false } = { point: false }
      await expect
        .poll(
          async () => {
            hit.point = await button.evaluate(async (element) => {
              const before = element.getBoundingClientRect()
              await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
              const after = element.getBoundingClientRect()
              const x = after.left + after.width / 2
              const y = after.top + after.height / 2
              return (
                before.left === after.left &&
                before.top === after.top &&
                before.width === after.width &&
                before.height === after.height &&
                document.elementFromPoint(x, y) === element && { x, y }
              )
            })
            return hit.point
          },
          { message: 'Unavailable staffing control is the stable pointer target', timeout: 5_000 }
        )
        .not.toBe(false)
      if (!hit.point) throw new Error('Unavailable staffing control was not the pointer target')
      return hit.point
    }

    await press(0)
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
    )
    expect(await clicks.jsonValue()).toEqual([])
    await expectUnchangedStaffing()

    await page.keyboard.press('Enter')
    await expect.poll(() => clicks.jsonValue()).toEqual(['keyboard'])
    await expectUnchangedStaffing()
    await expect(control).toHaveCSS('outline-style', 'solid')
    await expect(control).toHaveJSProperty('disabled', false)
    await expect(control).toHaveAttribute('aria-disabled', 'true')

    await page.mouse.move(0, 0)
    const mouse = await pointerTarget()
    const idle = await buttonFeedback(control)
    await page.mouse.move(mouse.x, mouse.y)
    expect.soft(await buttonFeedback(control)).toEqual(idle)
    await page.mouse.down()
    expect(await control.evaluate((element) => element.matches(':active'))).toBe(true)
    expect.soft(await buttonFeedback(control)).toEqual(idle)
    await page.mouse.up()
    await expect.poll(() => clicks.jsonValue()).toEqual(['keyboard', 'mouse'])
    await expectUnchangedStaffing()

    const touch = await pointerTarget()
    await page.touchscreen.tap(touch.x, touch.y)
    await expect.poll(() => clicks.jsonValue()).toEqual(['keyboard', 'mouse', 'touch'])
    await expectUnchangedStaffing()
    await clicks.dispose()
    await button.dispose()
    await feedbackMessage.dispose()
  }

  await expect(effectiveCapacity).toHaveText('0')
  await press(7)
  await expect(heading).toBeFocused()
  await press(15)
  await expect(firstPost).toBeFocused()
  await press(0)
  await expect(current).toBeFocused()
  await expect(current).toBeDisabled()
  await expect(current).toHaveCSS('border-top-style', 'dashed')
  const currentPost = await current.innerText()
  await expectUnavailableActionToStayIdle(current, currentPost, '1')

  await press(15)
  await expect(secondPost).toBeFocused()
  await press(15)
  await expect(unassign).toBeFocused()
  await expect(unassign).toBeEnabled()
  await expect(unassign).toHaveCSS('border-top-style', 'solid')
  await expect(unassign).toHaveAccessibleDescription(currentPost)
  await press(0)
  await expect(feedback).toHaveText(/Post unassigned\./)
  await expect(unassign).toBeFocused()
  await expect(unassign).toBeDisabled()
  await expect(unassign).toHaveCSS('border-top-style', 'dashed')
  await expect(unassign).toHaveAccessibleDescription('Current post: Unassigned')
  await expect(effectiveCapacity).toHaveText('0')

  await expectUnavailableActionToStayIdle(unassign, 'Current post: Unassigned', '0')

  await page.reload()
  await expect(person.getByText('Current post: Unassigned')).toBeVisible()
  await expect(unassign).toBeDisabled()
  await expect(effectiveCapacity).toHaveText('0')
})

test('keeps keyboard focus on the new staffing post after a direct reassignment', async ({
  page,
}) => {
  const staffing = await openStaffingWithNewHire(page)
  const heading = staffing.getByRole('heading', { name: 'Operational post assignments' })
  const managePosts = staffing.getByRole('link', { name: 'Manage operational posts' })
  const person = staffing.getByRole('group')
  const firstPost = person.getByRole('button', { name: /^Assign to .* post 1 — / })
  const firstCurrent = person.getByRole('button', { name: /^Current post: .* post 1 — / })
  const moveToSecond = person.getByRole('button', { name: /^Move to .* post 2 — / })
  const secondCurrent = person.getByRole('button', { name: /^Current post: .* post 2 — / })
  const moveBack = person.getByRole('button', { name: /^Move to .* post 1 — / })

  await managePosts.press('Enter')
  await expect(heading).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(firstPost).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(firstCurrent).toBeFocused()
  await expect(heading).toHaveAccessibleDescription(assignedCapacity)

  await page.keyboard.press('Tab')
  await expect(moveToSecond).toBeFocused()
  await expect(moveToSecond).toHaveAccessibleDescription(await firstCurrent.innerText())
  await page.keyboard.press('Enter')
  await expect(staffing.getByRole('status')).toHaveText(/Post reassigned\./)
  await expect(secondCurrent).toBeFocused()
  await expect(firstCurrent).toHaveCount(0)
  await expect(moveBack).toBeEnabled()
  await expect(moveBack).toHaveAccessibleDescription(await secondCurrent.innerText())
  await expect(heading).toHaveAccessibleDescription(assignedCapacity)

  await page.reload()
  await expect(secondCurrent).toBeVisible()
  await expect(firstCurrent).toHaveCount(0)
  await managePosts.press('Enter')
  await expect(heading).toBeFocused()
  await expect(heading).toHaveAccessibleDescription(assignedCapacity)
  await page.keyboard.press('Tab')
  await expect(moveBack).toBeFocused()
  await expect(moveBack).toHaveAccessibleDescription(await secondCurrent.innerText())
})

test('unassigns and assigns a different staffing post by keyboard across reload', async ({
  page,
}) => {
  const staffing = await openStaffingWithNewHire(page)
  const heading = staffing.getByRole('heading', { name: 'Operational post assignments' })
  const managePosts = staffing.getByRole('link', { name: 'Manage operational posts' })
  const person = staffing.getByRole('group')
  const firstPost = person.getByRole('button', { name: /^Assign to .* post 1 — / })
  const firstCurrent = person.getByRole('button', { name: /^Current post: .* post 1 — / })
  const secondPost = person.getByRole('button', { name: /^Assign to .* post 2 — / })
  const unassign = person.getByRole('button', { name: /^Unassign post — / })
  const feedback = staffing.getByRole('status')
  const effectiveCapacity = staffing
    .locator('dt')
    .filter({ hasText: 'Effective operational capacity' })
    .locator('+ dd')

  await managePosts.press('Enter')
  await expect(heading).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(firstPost).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(firstCurrent).toBeFocused()
  await expect(effectiveCapacity).toHaveText('1')

  await page.keyboard.press('Tab')
  await expect(person.getByRole('button', { name: /^Move to .* post 2 — / })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(unassign).toBeFocused()
  await expect(unassign).toHaveAccessibleDescription(await firstCurrent.innerText())
  await page.keyboard.press('Enter')
  await expect(feedback).toHaveText(/Post unassigned\./)
  await expect(unassign).toBeFocused()
  await expect(unassign).toBeDisabled()
  await expect(unassign).toHaveAccessibleDescription('Current post: Unassigned')
  await expect(effectiveCapacity).toHaveText('0')

  await page.reload()
  await expect(person.getByText('Current post: Unassigned', { exact: true })).toBeVisible()
  await expect(effectiveCapacity).toHaveText('0')
  await managePosts.press('Enter')
  await expect(heading).toBeFocused()
  await expect(heading).toHaveAccessibleDescription(unassignedCapacity)
  await page.keyboard.press('Tab')
  await expect(firstPost).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(secondPost).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(feedback).toHaveText(/Post assigned\./)
  await expect(person.getByRole('button', { name: /^Current post: .* post 2 — / })).toBeFocused()
  await expect(effectiveCapacity).toHaveText('1')
})

test('unassigns and assigns a staffing post by touch across reload', async ({ page }) => {
  const staffing = await openStaffingWithNewHire(page)
  const person = staffing.getByRole('group')
  const firstPost = person.getByRole('button', { name: /^Assign to .* post 1 — / })
  const secondPost = person.getByRole('button', { name: /^Assign to .* post 2 — / })
  const unassign = person.getByRole('button', { name: /^Unassign post — / })
  const effectiveCapacity = staffing
    .locator('dt')
    .filter({ hasText: 'Effective operational capacity' })
    .locator('+ dd')

  await staffing.getByRole('link', { name: 'Manage operational posts' }).tap()
  await expect(page).toHaveURL(/agency#operational-staff-posts$/)
  await firstPost.tap()
  await expect(effectiveCapacity).toHaveText('1')
  await expect(unassign).toHaveAccessibleDescription(/^Current post: .* post 1$/)

  await unassign.tap()
  await expect(staffing.getByRole('status')).toHaveText(/Post unassigned\./)
  await expect(unassign).toBeDisabled()
  await expect(unassign).toHaveAccessibleDescription('Current post: Unassigned')
  await expect(effectiveCapacity).toHaveText('0')

  await page.reload()
  await expect(person.getByText('Current post: Unassigned', { exact: true })).toBeVisible()
  await expect(unassign).toBeDisabled()
  await expect(effectiveCapacity).toHaveText('0')

  await secondPost.tap()
  await expect(person.getByRole('button', { name: /^Current post: .* post 2 — / })).toBeVisible()
  await expect(unassign).toBeEnabled()
  await expect(effectiveCapacity).toHaveText('1')
})

async function verifyOccupiedPostRejection(page: Page, input: 'keyboard' | 'controller' | 'touch') {
  const pressController = input === 'controller' ? await connectStaffingController(page) : undefined

  // Import two eligible staff records. All assignments use the live staffing controls.
  await clearCampaignStorage(page)
  await openFrontDesk(page)
  const transfer = page.getByText('Campaign import and export', { exact: true })
  const payload = page.getByRole('textbox', { name: 'Run payload' })
  const exportRun = page.getByRole('button', { name: 'Export Run', exact: true })
  await transfer.click()
  await exportRun.click()
  const exported: RunExportPayload = JSON.parse(await payload.inputValue())
  exported.game.staff['occupancy-a'] = { specialty: 'analysis' }
  exported.game.staff['occupancy-b'] = { specialty: 'analysis' }
  await payload.fill(JSON.stringify(exported))
  await page.getByRole('button', { name: 'Import Run', exact: true }).click()
  await expect(page.getByText('Run imported.', { exact: true })).toBeVisible()

  await openFutureExpansionNav(page, 'Agency')
  const staffing = page.getByRole('article', { name: 'Operational staffing' })
  const managePosts = staffing.getByRole('link', { name: 'Manage operational posts' })
  const first = staffing.getByRole('group', { name: 'Staff record occupancy-a', exact: true })
  const second = staffing.getByRole('group', { name: 'Staff record occupancy-b', exact: true })
  const firstPost = first.getByRole('button', { name: /^Assign to Analysis post 1 — / })
  const secondPost = second.getByRole('button', { name: /^Assign to Analysis post 2 — / })
  if (input === 'touch') {
    await managePosts.tap()
    await expect(page).toHaveURL(/agency#operational-staff-posts$/)
    await firstPost.tap()
    await secondPost.tap()
  } else {
    await managePosts.press('Enter')
    await expect(
      staffing.getByRole('heading', { name: 'Operational post assignments' })
    ).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(firstPost).toBeFocused()
    await page.keyboard.press('Enter')
    await secondPost.press('Enter')
  }

  const firstAssignment = first.getByRole('button', {
    name: 'Current post: Analysis post 1 — Staff record occupancy-a',
    exact: true,
  })
  const secondAssignment = second.getByRole('button', {
    name: 'Current post: Analysis post 2 — Staff record occupancy-b',
    exact: true,
  })
  const effective = staffing
    .locator('dt')
    .filter({ hasText: 'Effective operational capacity' })
    .locator('+ dd')
  await expect(firstAssignment).toBeVisible()
  await expect(secondAssignment).toBeVisible()
  await expect(effective).toHaveText('2')

  const occupied = second.getByRole('button', {
    name: 'Move to Analysis post 1 (occupied) — Staff record occupancy-b',
    exact: true,
  })
  await expect(occupied).toBeEnabled()
  await expect(occupied).toHaveAccessibleDescription('Current post: Analysis post 2')
  if (input === 'touch') {
    await occupied.tap()
    expect(await staffing.evaluate((panel) => panel.scrollWidth <= panel.clientWidth)).toBe(true)
  } else {
    await expect(secondAssignment).toBeFocused()
    if (pressController) await pressController(14)
    else await page.keyboard.press('Shift+Tab')
    await expect(occupied).toBeFocused()
    if (pressController) await pressController(0)
    else await page.keyboard.press('Enter')
  }
  const feedback = staffing.getByRole('status')
  await expect(feedback).toBeVisible()
  await expect(feedback).toHaveText(
    'Staff record occupancy-b · Analysis post 1: Another staff member already holds this post.'
  )
  if (input !== 'touch') await expect(occupied).toBeFocused()
  await expect(firstAssignment).toBeVisible()
  await expect(secondAssignment).toBeVisible()
  await expect(effective).toHaveText('2')

  await openPrimaryNav(page, 'Operations Desk')
  await transfer.click()
  await exportRun.click()
  const after: RunExportPayload = JSON.parse(await payload.inputValue())
  expect(after.game.staff['occupancy-a']).toMatchObject({
    operationalPostId: 'staff-post:analysis:1',
  })
  expect(after.game.staff['occupancy-b']).toMatchObject({
    operationalPostId: 'staff-post:analysis:2',
  })
}

test('rejects keyboard activation of an occupied operational post without moving either staff member', async ({
  page,
}) => {
  await verifyOccupiedPostRejection(page, 'keyboard')
})

test('rejects controller activation of an occupied operational post without moving either staff member', async ({
  page,
}) => {
  await verifyOccupiedPostRejection(page, 'controller')
})

test('explains an occupied staffing post after a tap on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await verifyOccupiedPostRejection(page, 'touch')
})
