import { describe, expect, it } from 'vitest'
import {
  validateMultiLayerDecisionEvaluationRecord,
  projectMultiLayerDecisionEvaluation,
  type MultiLayerDecisionEvaluationRecord,
} from '../domain/multiLayerDecisionEvaluationRegistry'

describe('multiLayerDecisionEvaluationRegistry', () => {
  const validRecord: MultiLayerDecisionEvaluationRecord = {
    id: 'eval-001',
    label: 'Restrained intervention',
    actionAssessment: { layer: 'action', outcome: 'aligned', confidence: 0.9 },
    intentAssessment: { layer: 'intent', outcome: 'aligned', confidence: 0.85 },
    historyAssessment: { layer: 'history', outcome: 'aligned', confidence: 0.8 },
    overallOutcome: 'aligned',
  }

  it('accepts a valid aligned record', () => {
    const result = validateMultiLayerDecisionEvaluationRecord(validRecord)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects missing id', () => {
    const invalid = { ...validRecord, id: '' }
    const result = validateMultiLayerDecisionEvaluationRecord(invalid)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_id')).toBe(true)
  })

  it('flags layer disagreement as warning when overall not ambiguous', () => {
    const divergent: MultiLayerDecisionEvaluationRecord = {
      ...validRecord,
      intentAssessment: { layer: 'intent', outcome: 'divergent' },
      overallOutcome: 'aligned',
    }
    const result = validateMultiLayerDecisionEvaluationRecord(divergent)
    expect(result.valid).toBe(true) // warning only
    expect(result.issues.some((i) => i.code === 'layer_mismatch')).toBe(true)
  })

  it('projects ambiguity correctly', () => {
    const projection = projectMultiLayerDecisionEvaluation(validRecord)
    expect(projection.hasAmbiguity).toBe(false)
    expect(projection.overallOutcome).toBe('aligned')
  })

  it('detects ambiguity in projection when layers differ', () => {
    const divergent: MultiLayerDecisionEvaluationRecord = {
      ...validRecord,
      historyAssessment: { layer: 'history', outcome: 'blocked' },
      overallOutcome: 'ambiguous',
    }
    const projection = projectMultiLayerDecisionEvaluation(divergent)
    expect(projection.hasAmbiguity).toBe(true)
  })
})
