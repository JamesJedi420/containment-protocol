import { describe, expect, it } from 'vitest'
import {
  CANONICAL_MISSION_MODES,
  classifyIncidentByMode,
  getCanonicalMissionMode,
  validateMissionModeRecord,
} from '../domain/missionModeTaxonomyRegistry'
import type { MissionModeRecord } from '../domain/missionModeTaxonomyRegistry'

describe('missionModeTaxonomyRegistry (SPE-1307 slice 1)', () => {
  it('validates all five canonical modes', () => {
    for (const mode of CANONICAL_MISSION_MODES) {
      expect(validateMissionModeRecord(mode)).toEqual({ valid: true, issues: [] })
    }
  })

  it('rejects unknown mode id and missing fields', () => {
    expect(validateMissionModeRecord({ id: 'unknown', label: 'x' }).valid).toBe(false)
    expect(validateMissionModeRecord({ id: 'facility_breach_response' }).valid).toBe(false)
    expect(validateMissionModeRecord(null).valid).toBe(false)
  })

  it('rejects procedural mode marked as default', () => {
    const procedural = CANONICAL_MISSION_MODES.find((m) => m.id === 'procedural_flat_tactics')!
    const bad = { ...procedural, isDefault: true }
    const result = validateMissionModeRecord(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'procedural_must_not_be_default')).toBe(true)
  })

  it('rejects self-distinction and unknown distinguishesFrom', () => {
    const mode = CANONICAL_MISSION_MODES[0]!
    expect(validateMissionModeRecord({ ...mode, distinguishesFrom: [mode.id] }).valid).toBe(false)
    expect(validateMissionModeRecord({ ...mode, distinguishesFrom: ['not_a_mode'] }).valid).toBe(false)
  })

  it('looks up canonical modes and classifies the same incident family differently', () => {
    const family = 'site:alpha-breach-family'
    const breach = classifyIncidentByMode(family, 'facility_breach_response')
    const exploration = classifyIncidentByMode(family, 'exploration_knowledge')
    expect(breach).not.toBeNull()
    expect(exploration).not.toBeNull()
    expect(breach!.mode).toBe('facility_breach_response')
    expect(exploration!.mode).toBe('exploration_knowledge')
    expect(breach!.routingHint).not.toBe(exploration!.routingHint)
    expect(classifyIncidentByMode(family, 'unknown')).toBeNull()
    expect(classifyIncidentByMode('', 'facility_breach_response')).toBeNull()
  })

  it('returns undefined for unknown lookup', () => {
    expect(getCanonicalMissionMode('not_a_mode')).toBeUndefined()
    expect(getCanonicalMissionMode(' facility_breach_response ')).toBeDefined()
  })

  it('keeps validation byte-stable', () => {
    const mode = CANONICAL_MISSION_MODES[0]!
    const a = validateMissionModeRecord(mode)
    const b = validateMissionModeRecord(mode)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })
})
