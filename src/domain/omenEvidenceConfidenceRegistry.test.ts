import { describe, expect, it } from 'vitest'
import {
  createOmenEvidenceRegistry,
  listOmenEvidenceByCategory,
  lookupOmenEvidence,
  validateOmenEvidenceRecord,
  type OmenEvidenceRecord,
} from './omenEvidenceConfidenceRegistry'

describe('omenEvidenceConfidenceRegistry (SPE-1333 slice 1)', () => {
  const valid: OmenEvidenceRecord = {
    id: 'omen-001',
    category: 'weather_sign',
    description: 'Storm birds circle the facility three times at dusk.',
    confidence: 'medium',
    sourceTradition: 'local weather lore',
    mundaneExplanation: 'seasonal migration',
    recommendedFollowUp: 'cross-check with meteorological forecast',
    accuracy: 'ambiguous',
    recordedAtWeek: 12,
  }

  it('validates a complete record', () => {
    const result = validateOmenEvidenceRecord(valid)
    expect(result.id).toBe('omen-001')
    expect(result.accuracy).toBe('ambiguous')
    expect(result.mundaneExplanation).toBe('seasonal migration')
  })

  it('rejects missing required fields', () => {
    expect(() => validateOmenEvidenceRecord({ ...valid, id: '' })).toThrow(/id is required/)
    expect(() => validateOmenEvidenceRecord({ ...valid, category: 'invalid' as any })).toThrow(
      /category is required/
    )
    expect(() => validateOmenEvidenceRecord({ ...valid, confidence: 'extreme' as any })).toThrow(
      /confidence is required/
    )
  })

  it('rejects duplicate ids in registry', () => {
    expect(() => createOmenEvidenceRegistry([valid, { ...valid }])).toThrow(/duplicate omen evidence id/)
  })

  it('looks up and filters by category', () => {
    const registry = createOmenEvidenceRegistry([
      valid,
      {
        ...valid,
        id: 'omen-002',
        category: 'rare_animal',
        description: 'White deer at the perimeter',
        accuracy: 'false_positive',
      },
    ])
    expect(lookupOmenEvidence(registry, 'omen-001')?.category).toBe('weather_sign')
    expect(lookupOmenEvidence(registry, 'missing')).toBeUndefined()
    expect(listOmenEvidenceByCategory(registry, 'rare_animal')).toHaveLength(1)
  })

  it('supports competing mundane explanation without forcing certainty', () => {
    const rec = validateOmenEvidenceRecord({
      id: 'omen-003',
      category: 'celestial_sign',
      description: 'Comet sighted',
      confidence: 'low',
      sourceTradition: 'celestial omen tradition',
      mundaneExplanation: 'known periodic comet',
      recommendedFollowUp: 'record as observation; do not escalate',
      accuracy: 'false_positive',
    })
    expect(rec.accuracy).toBe('false_positive')
    expect(rec.mundaneExplanation).toBe('known periodic comet')
    expect(rec.recommendedFollowUp).toContain('do not escalate')
  })

  it('allows accurate, ambiguous, self-fulfilling, and false-positive outcomes', () => {
    const outcomes = ['accurate', 'ambiguous', 'self_fulfilling', 'false_positive'] as const
    for (const accuracy of outcomes) {
      const rec = validateOmenEvidenceRecord({ ...valid, id: `omen-${accuracy}`, accuracy })
      expect(rec.accuracy).toBe(accuracy)
    }
  })
})
