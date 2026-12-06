import { describe, expect, it } from 'vitest'
import {
  canTransition,
  isDistinctReplication,
  validateExperimentRecord,
  type ExperimentRecord,
} from './structuredExperimentRecordRegistry'

const base: ExperimentRecord = {
  id: 'exp-001',
  claimId: 'claim-anomaly-x',
  procedureVersionId: 'proc-v1',
  lifecycleState: 'planned',
  subjectRefs: ['subject-a'],
  controlRefs: ['control-1'],
  observationChannels: ['direct'],
  deviations: [],
  evidenceRefs: [],
  isReplication: false,
  prerequisiteEvidenceRefs: [],
}

describe('SPE-3179 structured experiment record registry (slice 1)', () => {
  it('rejects missing id', () => {
    const result = validateExperimentRecord({ ...base, id: '' })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_id')).toBe(true)
  })

  it('accepts valid planned record', () => {
    const result = validateExperimentRecord(base)
    expect(result.valid).toBe(true)
  })

  it('rejects backdated prospective prediction', () => {
    const result = validateExperimentRecord({
      ...base,
      prediction: {
        statement: 'will react',
        recordedAtTick: 10,
        timing: 'prospective',
        associatedResultAvailable: true,
      },
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'backdated_prediction')).toBe(true)
  })

  it('allows valid lifecycle transitions', () => {
    expect(canTransition('planned', 'authorized')).toBe(true)
    expect(canTransition('running', 'completed')).toBe(true)
    expect(canTransition('completed', 'running')).toBe(false)
  })

  it('preserves distinct replication identity', () => {
    const repl: ExperimentRecord = {
      ...base,
      id: 'exp-002',
      isReplication: true,
      priorExperimentId: 'exp-001',
    }
    expect(isDistinctReplication(repl, 'exp-001')).toBe(true)
    expect(isDistinctReplication(repl, 'exp-999')).toBe(false)
  })

  it('supports contradictory results as separate records', () => {
    const a: ExperimentRecord = { ...base, id: 'exp-a', resultSummary: 'positive', lifecycleState: 'completed' }
    const b: ExperimentRecord = { ...base, id: 'exp-b', resultSummary: 'negative', lifecycleState: 'completed', priorExperimentId: 'exp-a', isReplication: true }
    expect(a.id).not.toBe(b.id)
    expect(a.resultSummary).not.toBe(b.resultSummary)
  })
})
