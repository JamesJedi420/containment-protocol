import { mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test as base } from '@playwright/test'

export { expect, type Browser, type Page } from '@playwright/test'

// Built-in page fixtures attach their own videos. Explicit browser.newContext/newPage
// calls inherit contextOptions, so give their recordings a directory per test attempt.
export const test = base.extend({
  contextOptions: async ({ browser, contextOptions, video }, provideOptions, testInfo) => {
    const mode = typeof video === 'string' ? video : video.mode
    if (mode !== 'on') {
      await provideOptions(contextOptions)
      return
    }
    const dir = testInfo.outputPath('explicit-context-videos')
    mkdirSync(dir, { recursive: true })
    const existing = new Set(browser.contexts())
    try {
      await provideOptions({
        ...contextOptions,
        recordVideo: { dir, size: typeof video === 'object' ? video.size : undefined },
      })
    } finally {
      for (const context of browser.contexts()) {
        if (!existing.has(context)) await context.close()
      }
      for (const file of readdirSync(dir).sort()) {
        if (file.endsWith('.webm'))
          testInfo.attachments.push({
            name: 'video',
            path: join(dir, file),
            contentType: 'video/webm',
          })
      }
    }
  },
})
