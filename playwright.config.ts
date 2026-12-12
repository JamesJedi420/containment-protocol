import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from '@playwright/test'

import base from './e2e/support/basePlaywrightConfig'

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

export default recording
  ? defineConfig(base, {
      reporter: [
        ['list'],
        [
          fileURLToPath(
            new URL('./scripts/validation/gameplay-recording-reporter.mjs', import.meta.url)
          ),
          recording,
        ],
      ],
      use: { video: { mode: 'on', size: { width: 1280, height: 720 } } },
    })
  : base
