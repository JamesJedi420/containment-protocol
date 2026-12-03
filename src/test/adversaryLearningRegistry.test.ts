import { describe, expect, it } from 'vitest'
import {
  validateAdversaryLearningEntry,
  normalizeAdversaryLearningEntry,
  reinforceAdversaryLearningEntry,
  supersedeAdversaryLearningEntry,
  projectSpe1050ActionBias,
  type AdversaryLearningEntry,
} from '../domain/adversaryLearningRegistry'

describe('adversaryLearningRegistry', () => {
  const baseEntry: AdversaryLearningEntry = {
    id: 'learn-001',
    adversaryRef: 'faction-alpha',
    sourceIncidentRef: 'incident-42',
    observedActionRef: 'agency-countermeasure-deploy',
    observationPath: 'witnessed_behavior',
    confidence: 0.75,
    creationTurn: 5,
    learningState: 'active',
  }

  it('validates a qualifying observed entry', () => {
    const result = validateAdversaryLearningEntry(baseEntry)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects omniscient / missing observation path', () => {
    const bad = { ...baseEntry, observationPath: 'omniscient' as any }
    const result = validateAdversaryLearningEntry(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'invalid_observation_path' || i.code === 'omniscient_observation_path')).toBe(true)
  })

  it('normalizes and reinforces deterministically', () => {
    const normalized = normalizeAdversaryLearningEntry(baseEntry)
    const reinforced = reinforceAdversaryLearningEntry(normalized, 0.1)
    expect(reinforced.learningState).toBe('reinforced')
    expect(reinforced.reinforcementCount).toBe(1)
    expect(reinforced.confidence).toBe(0.85)
    // repeated call same result
    const again = reinforceAdversaryLearningEntry(normalized, 0.1)
    expect(again).toEqual(reinforced)
  })

  it('supports supersession preserving prior identity', () => {
    const successor: AdversaryLearningEntry = {
      ...baseEntry,
      id: 'learn-002',
      confidence: 0.9,
      observedActionRef: 'agency-updated-tactic',
    }
    const { prior, successor: sup } = supersedeAdversaryLearningEntry(baseEntry, successor)
    expect(prior.learningState).toBe('superseded')
    expect(sup.supersedesId).toBe(baseEntry.id)
    expect(sup.id).toBe('learn-002')
  })

  it('projects different SPE-1050 bias with vs without active entries', () => {
    const withLearning = projectSpe1050ActionBias([baseEntry])
    const without = projectSpe1050ActionBias([])
    expect(withLearning.preferredActionBias).toBe('countermeasure_aware')
    expect(without.preferredActionBias).toBe('baseline')
    expect(withLearning.relevantLearningEntries).toHaveLength(1)
  })

  it('rejects franchise tokens', () => {
    const bad = { ...baseEntry, summary: 'scp containment breach observed' }
    const result = validateAdversaryLearningEntry(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'franchise_token_in_field')).toBe(true)
  })
})
