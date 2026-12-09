import { describe, expect, it } from 'vitest'
import { projectExtraction } from './protectiveConditionConstrainedExtraction'

describe('SPE-3424 protective-condition-constrained extraction', () => {
  it('request alone is not rescue', () => {
    const result = projectExtraction({
      incidentId: 'inc-1',
      civilianId: 'civ-1',
      currentMilestone: 'assistance_requested',
      protectiveState: 'active',
      priorExtracted: false,
      claimOnly: false,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues.some((i) => i.code === 'request_alone_is_not_rescue')).toBe(true)
    }
  })

  it('active protection enables movement', () => {
    const result = projectExtraction({
      incidentId: 'inc-1',
      civilianId: 'civ-1',
      currentMilestone: 'movement_feasible',
      protectiveState: 'active',
      priorExtracted: false,
      claimOnly: false,
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.projection.outcome).toBe('enabled')
      expect(result.projection.settledIncident).toBe(false)
      expect(result.projection.settledThreat).toBe(false)
    }
  })

  it('lost protection interrupts extraction', () => {
    const result = projectExtraction({
      incidentId: 'inc-1',
      civilianId: 'civ-1',
      currentMilestone: 'civilian_extracted',
      protectiveState: 'lost',
      priorExtracted: false,
      claimOnly: false,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues.some((i) => i.code === 'lost_protection_blocks_extraction')).toBe(true)
    }
  })

  it('cannot extract the same civilian twice', () => {
    const result = projectExtraction({
      incidentId: 'inc-1',
      civilianId: 'civ-1',
      currentMilestone: 'civilian_extracted',
      protectiveState: 'active',
      priorExtracted: true,
      claimOnly: false,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues.some((i) => i.code === 'already_extracted')).toBe(true)
    }
  })

  it('successful extraction does not settle incident or threat', () => {
    const result = projectExtraction({
      incidentId: 'inc-1',
      civilianId: 'civ-1',
      currentMilestone: 'civilian_extracted',
      protectiveState: 'active',
      priorExtracted: false,
      claimOnly: false,
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.projection.outcome).toBe('extracted')
      expect(result.projection.settledIncident).toBe(false)
      expect(result.projection.settledThreat).toBe(false)
    }
  })

  it('claim without proven condition is rejected', () => {
    const result = projectExtraction({
      incidentId: 'inc-1',
      civilianId: 'civ-1',
      currentMilestone: 'movement_feasible',
      protectiveState: 'absent',
      priorExtracted: false,
      claimOnly: true,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.issues.some((i) => i.code === 'claim_without_proven_condition')).toBe(true)
    }
  })
})
