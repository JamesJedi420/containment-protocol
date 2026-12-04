import { describe, expect, it } from 'vitest'
import {
  FULL_CAPACITY_CONTESTED_FIXTURE,
  IMPAIRED_PLANNING_FIXTURE,
  projectActorAutonomyPacketReview,
  validateActorAutonomyPacketRecord,
} from './actorAutonomyPacketRegistry'

describe('actorAutonomyPacketRegistry', () => {
  it('validates a complete full-capacity packet', () => {
    const result = validateActorAutonomyPacketRecord(FULL_CAPACITY_CONTESTED_FIXTURE)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects missing id', () => {
    const invalid = { ...FULL_CAPACITY_CONTESTED_FIXTURE, id: '' }
    const result = validateActorAutonomyPacketRecord(invalid)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_id')).toBe(true)
  })

  it('projects distinction between available and voluntary action', () => {
    const projection = projectActorAutonomyPacketReview(FULL_CAPACITY_CONTESTED_FIXTURE)
    expect(projection.distinguishesAvailableFromVoluntary).toBe(true)
    expect(projection.hasBoundedConfidence).toBe(true)
    expect(projection.controlVsEpistemicDivergence).toBe(true)
  })

  it('projects impaired planning without total agency loss', () => {
    const projection = projectActorAutonomyPacketReview(IMPAIRED_PLANNING_FIXTURE)
    expect(projection.planningCapability).toBe('reduced')
    expect(projection.choiceCapacity).toBe('limited')
    expect(projection.distinguishesAvailableFromVoluntary).toBe(true)
  })

  it('is deterministic on repeated projection', () => {
    const a = projectActorAutonomyPacketReview(FULL_CAPACITY_CONTESTED_FIXTURE)
    const b = projectActorAutonomyPacketReview(FULL_CAPACITY_CONTESTED_FIXTURE)
    expect(a).toEqual(b)
  })
})
