import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export default class GameplayRecordingReporter {
  constructor({ directory, ffmpeg }) {
    this.ffmpeg = ffmpeg
    this.directory = directory
    this.exportFailed = false
    this.sequence = 0
  }

  onTestEnd(test, result) {
    try {
      if (!this.runDir) {
        mkdirSync(this.directory, { recursive: true })
        const timestamp = new Date().toISOString().replaceAll(':', '-')
        this.runDir = mkdtempSync(join(this.directory, timestamp + '-'))
        this.index = join(this.runDir, 'results.md')
      }
      const title = test
        .titlePath()
        .filter(Boolean)
        .join(' › ')
        .replace(/[\r\n]/g, ' ')
      const label = `${result.status} · ${title} · attempt ${result.retry + 1}`
      const clips = result.attachments.filter((a) => a.contentType === 'video/webm' && a.path)
      if (!clips.length) {
        this.report(label, 'No gameplay video was captured.')
        if (result.status !== 'skipped') this.exportFailed = true
        return
      }
      const slug = test.title.replace(/[^\p{L}\p{N}-]+/gu, '-').slice(0, 55)
      for (const clip of clips) {
        const filename = `${++this.sequence}-${slug}-${result.status}.mp4`
        const target = join(this.runDir, filename)
        const partial = target + '.partial.mp4'
        try {
          const converted = spawnSync(
            this.ffmpeg,
            [
              '-nostdin',
              '-hide_banner',
              '-loglevel',
              'error',
              '-n',
              '-i',
              clip.path,
              '-map',
              '0:v:0',
              '-vf',
              'pad=ceil(iw/2)*2:ceil(ih/2)*2',
              '-c:v',
              'libx264',
              '-threads',
              '2',
              '-preset',
              'fast',
              '-crf',
              '18',
              '-pix_fmt',
              'yuv420p',
              '-movflags',
              '+faststart',
              partial,
            ],
            { encoding: 'utf8', windowsHide: true }
          )
          if (converted.error) throw converted.error
          if (converted.status !== 0)
            throw Error(converted.stderr.trim() || 'FFmpeg did not finish')
          renameSync(partial, target)
          this.report(label, `[MP4](<${pathToFileURL(target).href}>)`)
        } catch (error) {
          rmSync(partial, { force: true })
          this.exportFailed = true
          this.report(
            label,
            `MP4 export failed: ${error.message}${existsSync(clip.path) ? ` [Original WebM](<${pathToFileURL(clip.path).href}>)` : ''}`
          )
        }
      }
    } catch (error) {
      this.exportFailed = true
      console.error(`Gameplay recording for ${test.title} (${result.status}): ${error.message}`)
    }
  }

  report(label, evidence) {
    const line = `- ${label} — ${evidence}`
    console.log(line)
    appendFileSync(this.index, line + '\n')
  }

  onEnd(result) {
    if (this.index) console.log(`Gameplay results: ${pathToFileURL(this.index).href}`)
    if (this.exportFailed && result.status === 'passed') return { status: 'failed' }
  }
}
