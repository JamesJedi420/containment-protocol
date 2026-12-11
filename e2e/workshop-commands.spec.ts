import { expect, test } from '@playwright/test'
import { attachPageErrorProbe, clearCampaignStorage, expectNoPageErrors } from './support/cpApp'

test('commission workshops, submit and prioritize case research by keyboard, and reload the queue', async ({
  page,
}) => {
  const probe = attachPageErrorProbe(page)
  try {
    await clearCampaignStorage(page)
    const departments = await page.evaluate(async () => {
      const storePath = '/src/app/store/gameStore.ts'
      const workPath = '/src/domain/departmentWorkshopCaseWork.ts'
      const routePath = '/src/domain/departmentCapabilities.ts'
      const { useGameStore }: typeof import('../src/app/store/gameStore') = await import(storePath)
      const {
        lookupDepartmentWorkshopCaseWork,
      }: typeof import('../src/domain/departmentWorkshopCaseWork') = await import(workPath)
      const {
        resolveDepartments,
        DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY,
      }: typeof import('../src/domain/departmentCapabilities') = await import(routePath)
      const store = useGameStore.getState()
      store.advanceWeek()
      store.assign('case-001', 't_greentape')
      store.advanceWeek()
      store.unassign('case-001', 't_greentape')
      const work = lookupDepartmentWorkshopCaseWork(useGameStore.getState().game, 'case-001')!
      const route = resolveDepartments(work.casePacket, DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY)
      return [route.primaryDepartment!, ...route.supportingDepartments].map((d) => d.departmentId)
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.getByRole('link', { name: /Open department workshops/ }).click()
    const panel = page.getByRole('region', { name: 'Case research order' })
    await expect(panel.getByRole('button', { name: 'Submit research order' })).toBeDisabled()
    await page.getByRole('link', { name: 'Activate workshop' }).click()
    for (const department of departments) {
      await page.getByLabel('Department', { exact: true }).selectOption(department)
      await page.getByLabel('Construction case / structural route').selectOption({ index: 1 })
      await page.getByRole('button', { name: 'Activate workshop' }).press('Enter')
      await expect(page.getByText('Workshop activated.', { exact: true })).toBeVisible()
    }
    await page.getByRole('link', { name: 'Back to workshop mirror' }).click()
    // Import a campaign with one pre-existing queue item to exercise meaningful priority movement.
    const deniedSave = await page.evaluate(async () => {
      const storePath = '/src/app/store/gameStore.ts'
      const queuePath = '/src/domain/departmentWorkshopQueue.ts'
      const savePath = '/src/app/store/runTransfer.ts'
      const { useGameStore }: typeof import('../src/app/store/gameStore') = await import(storePath)
      const {
        enqueueDepartmentWorkshopWorkOrder,
      }: typeof import('../src/domain/departmentWorkshopQueue') = await import(queuePath)
      const { serializeRunExport }: typeof import('../src/app/store/runTransfer') = await import(
        savePath
      )
      const store = useGameStore.getState()
      const existing = enqueueDepartmentWorkshopWorkOrder(store.game, {
        id: 'work:prior-research',
        caseId: 'case-003',
        departmentId: 'department:records-analysis',
        taskType: 'research_case',
        requiredWork: 2,
      })
      if (existing.state !== 'enqueued') throw Error('Could not prepare competing queued work')
      const game = {
        ...store.game,
        departmentWorkshopWorkOrders: existing.workshopState.workOrders,
        departmentWorkshopSnapshots: existing.workshopState.snapshots,
      }
      store.importRun(serializeRunExport(game))
      const grant = game.caseWorkshopCommand!
      return serializeRunExport({
        ...game,
        caseWorkshopCommand: { ...grant, mandate: { ...grant.mandate, status: 'revoked' } },
      })
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('cell', { name: 'work:prior-research', exact: true })).toBeVisible()
    const submit = panel.getByRole('button', { name: 'Submit research order' })
    await submit.focus()
    await page.keyboard.press('Enter')
    await expect(panel.getByRole('status')).toHaveText('Research order queued.')
    await expect(panel.getByText('Queue position 2')).toBeVisible()
    const priority = panel.getByRole('button', { name: 'Move research order to front' })
    await expect(priority).toBeFocused()
    await page.keyboard.press('Space')
    await expect(panel.getByRole('status')).toHaveText('Research order moved to the front.')
    await expect(priority).toBeFocused()
    await expect(priority).toBeDisabled()
    await page.reload()
    await expect(panel.getByText('Queue position 1')).toBeVisible()
    await expect(priority).toBeDisabled()
    await page.evaluate(async (raw) => {
      const path = '/src/app/store/gameStore.ts'
      const { useGameStore }: typeof import('../src/app/store/gameStore') = await import(path)
      useGameStore.getState().importRun(raw)
    }, deniedSave)
    await page.reload({ waitUntil: 'domcontentloaded' })
    const beforeDenial = await page.evaluate(() =>
      localStorage.getItem('containment-protocol-game-state')
    )
    expect(beforeDenial).toBeTruthy()
    await expect(submit).toBeDisabled()
    await expect(
      panel.getByText('An effective Records and Analysis mandate is required.')
    ).toBeVisible()
    await submit.focus()
    await page.keyboard.press('Enter')
    expect(await page.evaluate(() => localStorage.getItem('containment-protocol-game-state'))).toBe(
      beforeDenial
    )
    expectNoPageErrors(probe)
  } finally {
    probe.dispose()
  }
})
