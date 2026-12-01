import { expect, test, type Page } from '@playwright/test'
import {
  advanceOperationalWeek,
  clearCampaignStorage,
  openFutureExpansionNav,
  openPrimaryNav,
} from './support/cpApp'

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

const unassignedCapacity =
  'Capacity counts usable operational-post occupants. Headcount excludes instructors. Operational staff headcount 1 Assigned personnel 0 Effective operational capacity 0'
const assignedCapacity =
  'Capacity counts usable operational-post occupants. Headcount excludes instructors. Operational staff headcount 1 Assigned personnel 1 Effective operational capacity 1'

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

test('hires, assigns, moves, reloads, and unassigns staff using touch, controller, and keyboard', async ({
  page,
}) => {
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
  const staffing = await openStaffingWithNewHire(page)
  const effective = staffing
    .locator('dt')
    .filter({ hasText: 'Effective operational capacity' })
    .locator('+ dd')
  const destination = staffing.getByRole('heading', { name: 'Operational post assignments' })
  const managePosts = staffing.getByRole('link', { name: 'Manage operational posts' })
  const press = async (button: number) => {
    await page.evaluate(async (pressed) => {
      const pad = (window as unknown as { staffingPad: { pressed: number } }).staffingPad
      pad.pressed = -1
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
      pad.pressed = pressed
    }, button)
  }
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
