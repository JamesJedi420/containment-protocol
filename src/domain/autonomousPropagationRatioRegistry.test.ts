import { describe, expect, it } from 'vitest'
import {
  computePropagationRatio,
  projectPropagation,
  validatePropagationRecord,
  type AutonomousPropagationRecord,
} from './autonomousPropagationRatioRegistry'

describe('autonomousPropagationRatioRegistry', () => {
  const base: AutonomousPropagationRecord = {
    id: 'cult-cells',
    familyLabel: 'Cult cell pool',
    windowSize: 3,
    externallySustainedThreshold: 0.7,
    selfSustainingThreshold: 0.6,
    additions: [
      { tick: 1, externallySeeded: 10, internallyGenerated: 1 },
      { tick: 2, externallySeeded: 8, internallyGenerated: 2 },
      { tick: 3, externallySeeded: 2, internallyGenerated: 12 },
    ],
  }

  it('validates a well-formed record', () => {
    const result = validatePropagationRecord(base)
    expect(result.valid).toBe(true)
    expect(result.issues.filter((i) => i.severity === 'error')).toHaveLength(0)
  })

  it('computes externally sustained band', () => {
    const early = { ...base, additions: base.additions.slice(0, 2) }
    const ratio = computePropagationRatio(early)
    expect(ratio.band).toBe('externally_sustained')
    expect(ratio.seededShare).toBeGreaterThan(0.7)
  })

  it('computes self-sustaining band after shift', () => {
    const ratio = computePropagationRatio(base)
    expect(ratio.band).toBe('self_sustaining')
    expect(ratio.selfProducedShare).toBeGreaterThan(0.6)
  })

  it('projects current band and shares', () => {
    const projection = projectPropagation(base)
    expect(projection.familyId).toBe('cult-cells')
    expect(projection.band).toBe('self_sustaining')
    expect(projection.historyLength).toBe(3)
  })

  it('rejects invalid thresholds', () => {
    const invalid = { ...base, externallySustainedThreshold: 0.8, selfSustainingThreshold: 0.5 }
    const result = validatePropagationRecord(invalid)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'invalid_thresholds')).toBe(true)
  })
})
