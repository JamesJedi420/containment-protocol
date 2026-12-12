import type { RunExportPayload } from '../../src/app/store/runTransfer'
import { expect, type Page } from './gameplayTest'

export function runTransferControls(page: Page) {
  const payload = page.getByRole('textbox', { name: 'Run payload' })
  async function exportRun(): Promise<RunExportPayload> {
    await page.goto('/')
    await page.getByText('Campaign import and export', { exact: true }).click()
    await page.getByRole('button', { name: 'Export Run', exact: true }).click()
    return JSON.parse(await payload.inputValue())
  }
  async function importRun(save: RunExportPayload) {
    await payload.fill(JSON.stringify(save))
    await page.getByRole('button', { name: 'Import Run', exact: true }).click()
    await expect(page.getByText('Run imported.', { exact: true })).toBeVisible()
  }
  return { exportRun, importRun }
}
