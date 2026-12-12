import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'

function localRecordingSettings(): { directory: string; ffmpeg: string } | undefined {
  const setting = join(homedir(), '.config', 'containment-protocol', 'gameplay-recordings.json')
  if (process.env.CI || !existsSync(setting)) return undefined
  const config = JSON.parse(readFileSync(setting, 'utf8').replace(/^\uFEFF/, ''))
  if (
    typeof config?.directory !== 'string' ||
    !isAbsolute(config.directory) ||
    typeof config.ffmpeg !== 'string' ||
    !isAbsolute(config.ffmpeg)
  ) {
    throw new Error(`Expected absolute directory and ffmpeg paths in ${setting}`)
  }
  return { directory: config.directory, ffmpeg: config.ffmpeg }
}
const recording = localRecordingSettings()

/**
 * SPE-3458 — shared Chromium E2E harness (CP + future Academy consumers).
 * Advisory CI only; does not replace Vitest or required-validator policy (SPE-3348).
 */
export default defineConfig({
  testDir: './e2e',
  testIgnore: ['**/pages-smoke.spec.ts', '**/error-tracking.spec.ts'],
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]]
    : recording
      ? [
          ['list'],
          [
            fileURLToPath(
              new URL('./scripts/validation/gameplay-recording-reporter.mjs', import.meta.url)
            ),
            recording,
          ],
        ]
      : [['list']],
  outputDir: 'test-results/playwright',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: recording ? { mode: 'on', size: { width: 1280, height: 720 } } : 'off',
    locale: 'en-US',
    timezoneId: 'UTC',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: undefined,
      },
    },
  ],
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5173',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
