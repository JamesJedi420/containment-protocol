import { describe, expect, it } from 'vitest'
import {
  acquireCapabilityFromResearchMilestone,
  type ResearchMilestoneCompletion,
} from '../domain/researchDerivedCapabilityAcquisition'

describe('acquireCapabilityFromResearchMilestone', () => {
  const valid: ResearchMilestoneCompletion = {
    milestoneId: 'ms-1',
    projectId: 'proj-1',
    outputType: 'capability_definition',
    capabilityId: 'cap-filament-analysis',
    completedAtTick: 42,
    sourceProvenance: ['SPE-3343', 'authored-def'],
  }

  it('grants capability exactly once from eligible milestone', () => {
    const result = acquireCapabilityFromResearchMilestone(valid)
    expect(result.ok).toBe(true)
    expect(result.record?.capabilityId).toBe('cap-filament-analysis')
    expect(result.record?.known).toBe(true)
    expect(result.record?.operationallyReady).toBe(false)
    expect(result.record?.acquiredFromMilestoneId).toBe('ms-1')
  })

  it('rejects missing milestone', () => {
    const result = acquireCapabilityFromResearchMilestone(null)
    expect(result.ok).toBe(false)
    expect(result.error).toBe('missing_milestone')
  })

  it('rejects invalid output type', () => {
    const result = acquireCapabilityFromResearchMilestone({
      ...valid,
      outputType: 'other' as any,
    })
    expect(result.ok).toBe(false)
    expect(result.error).toBe('invalid_output_type')
  })

  it('rejects duplicate acquisition', () => {
    const first = acquireCapabilityFromResearchMilestone(valid)
    const second = acquireCapabilityFromResearchMilestone(valid, [first.record!])
    expect(second.ok).toBe(false)
    expect(second.error).toBe('duplicate_acquisition')
  })

  it('preserves provenance', () => {
    const result = acquireCapabilityFromResearchMilestone(valid)
    expect(result.record?.sourceProvenance).toEqual(['SPE-3343', 'authored-def'])
  })
})
