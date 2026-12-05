import { describe, expect, it } from 'vitest'
import {
  validatePhaseBasedCrisisTiming,
  getPhasesForFamily,
  isMultiPhasePressure,
  type PhaseBasedCrisisTimingRecord,
} from './phaseBasedCrisisTimingRegistry'

describe('phaseBasedCrisisTimingRegistry', () => {
  const validInput = {
    incidentTemplateId: 'incident.outbreak.alpha',
    phases: [
      { phaseId: 'onset', order: 1, label: 'Onset' },
      { phaseId: 'escalation', order: 2, label: 'Escalation' },
      { phaseId: 'peak', order: 3, label: 'Peak pressure' },
    ],
    bindings: [
      { familyId: 'hazard', phaseIds: ['onset', 'peak'], multiPhaseAllowed: true },
      { familyId: 'staff', phaseIds: ['escalation'], multiPhaseAllowed: false },
      { familyId: 'civilian', phaseIds: ['onset'], multiPhaseAllowed: false },
    ],
  }

  it('accepts a valid multi-phase incident template', () => {
    const result = validatePhaseBasedCrisisTiming(validInput)
    expect(result.ok).toBe(true)
    expect(result.record?.phases).toHaveLength(3)
    expect(result.record?.phases[0]?.phaseId).toBe('onset')
    expect(result.record?.phases[2]?.phaseId).toBe('peak')
  })

  it('rejects malformed input', () => {
    expect(validatePhaseBasedCrisisTiming(null).ok).toBe(false)
    expect(validatePhaseBasedCrisisTiming({}).ok).toBe(false)
    expect(validatePhaseBasedCrisisTiming({ incidentTemplateId: '', phases: [], bindings: [] }).ok).toBe(false)
  })

  it('rejects duplicate phases and invalid orders', () => {
    const bad = {
      ...validInput,
      phases: [
        { phaseId: 'onset', order: 1, label: 'A' },
        { phaseId: 'onset', order: 2, label: 'B' },
      ],
    }
    const result = validatePhaseBasedCrisisTiming(bad)
    expect(result.ok).toBe(false)
    expect(result.issues.some((i) => i.code === 'duplicate_phase')).toBe(true)
  })

  it('rejects unknown phase references in bindings', () => {
    const bad = {
      ...validInput,
      bindings: [{ familyId: 'hazard', phaseIds: ['aftermath'], multiPhaseAllowed: false }],
    }
    const result = validatePhaseBasedCrisisTiming(bad)
    expect(result.ok).toBe(false)
    expect(result.issues.some((i) => i.code === 'unknown_phase')).toBe(true)
  })

  it('distinguishes actor families and multi-phase pressure', () => {
    const result = validatePhaseBasedCrisisTiming(validInput)
    expect(result.ok).toBe(true)
    const record = result.record as PhaseBasedCrisisTimingRecord

    expect(getPhasesForFamily(record, 'hazard')).toEqual(['onset', 'peak'])
    expect(getPhasesForFamily(record, 'staff')).toEqual(['escalation'])
    expect(getPhasesForFamily(record, 'system')).toEqual([])

    expect(isMultiPhasePressure(record, 'hazard')).toBe(true)
    expect(isMultiPhasePressure(record, 'staff')).toBe(false)
  })

  it('sorts phases by order for deterministic readout', () => {
    const unsorted = {
      ...validInput,
      phases: [
        { phaseId: 'peak', order: 3, label: 'Peak' },
        { phaseId: 'onset', order: 1, label: 'Onset' },
        { phaseId: 'escalation', order: 2, label: 'Escalation' },
      ],
    }
    const result = validatePhaseBasedCrisisTiming(unsorted)
    expect(result.ok).toBe(true)
    expect(result.record?.phases.map((p) => p.phaseId)).toEqual(['onset', 'escalation', 'peak'])
  })
})
