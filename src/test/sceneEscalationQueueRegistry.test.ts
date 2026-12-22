import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  createSceneEscalationQueueRecord,
  validateSceneEscalationQueueRegistry,
  SCENE_ESCALATION_QUEUE_REGISTRY_OWNER,
  type SceneEscalationQueueRecord,
} from '../domain/sceneEscalationQueueRegistry'

describe('sceneEscalationQueueRegistry (SPE-2164)', () => {
  it('exports owner constant', () => {
    expect(SCENE_ESCALATION_QUEUE_REGISTRY_OWNER).toBe('SPE-2164')
  })

  it('creates a valid record with accumulated unresolved warnings', () => {
    const record = createSceneEscalationQueueRecord({
      recordId: 'esc-1',
      warningCueRefs: ['cue-a', 'cue-b'],
      queuedThreats: ['threat-x'],
      unresolvedWarningCount: 2,
    })
    expect(record.recordId).toBe('esc-1')
    expect(record.unresolvedWarningCount).toBe(2)
    expect(record.warningCueRefs).toEqual(['cue-a', 'cue-b'])
  })

  it('rejects empty recordId', () => {
    expect(() =>
      createSceneEscalationQueueRecord({
        recordId: '  ',
        warningCueRefs: [],
        queuedThreats: [],
        unresolvedWarningCount: 0,
      })
    ).toThrow(/recordId is required/)
  })

  it('rejects negative unresolvedWarningCount', () => {
    expect(() =>
      createSceneEscalationQueueRecord({
        recordId: 'esc-2',
        warningCueRefs: [],
        queuedThreats: [],
        unresolvedWarningCount: -1,
      })
    ).toThrow(/non-negative integer/)
  })

  it('rejects non-array warningCueRefs', () => {
    expect(() =>
      createSceneEscalationQueueRecord({
        recordId: 'esc-3',
        warningCueRefs: 'not-array' as unknown as string[],
        queuedThreats: [],
        unresolvedWarningCount: 0,
      })
    ).toThrow(/warningCueRef is required/)
  })

  it('validates unique recordIds and non-empty refs', () => {
    const a = createSceneEscalationQueueRecord({
      recordId: 'a',
      warningCueRefs: ['c1'],
      queuedThreats: ['t1'],
      unresolvedWarningCount: 1,
    })
    const b = createSceneEscalationQueueRecord({
      recordId: 'b',
      warningCueRefs: [],
      queuedThreats: [],
      unresolvedWarningCount: 0,
    })
    const result = validateSceneEscalationQueueRegistry([a, b])
    expect(result.valid).toBe(true)
    expect(result.issues).toEqual([])
  })

  it('reports duplicate recordId', () => {
    const a = createSceneEscalationQueueRecord({
      recordId: 'dup',
      warningCueRefs: [],
      queuedThreats: [],
      unresolvedWarningCount: 0,
    })
    const result = validateSceneEscalationQueueRegistry([a, a])
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.includes('duplicate recordId'))).toBe(true)
  })

  it('module does not import GameState, React/UI, or live registry modules', () => {
    const source = readFileSync(
      resolve(import.meta.dirname, '../domain/sceneEscalationQueueRegistry.ts'),
      'utf8'
    )
    expect(source).not.toMatch(/^\s*import\b/m)
  })
})
