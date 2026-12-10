import { describe, expect, it } from 'vitest'
import {
  CONTRACT_DOSSIER_FIXTURE_DOSSIERS,
  lookupContractDossier,
  normalizeContractDossiers,
  validateContractDossiers,
} from '../domain/contractDossier'

describe('contractDossier', () => {
  it('validates fixture dossiers', () => {
    const result = validateContractDossiers(CONTRACT_DOSSIER_FIXTURE_DOSSIERS)
    expect(result.valid).toBe(true)
    expect(result.issues).toEqual([])
  })

  it('normalizes and sorts by id', () => {
    const normalized = normalizeContractDossiers(CONTRACT_DOSSIER_FIXTURE_DOSSIERS)
    expect(normalized).not.toBeNull()
    expect(normalized![0].id).toBe('dossier:site-survey-alpha')
    expect(normalized![1].id).toBe('dossier:witness-followup')
  })

  it('looks up by id', () => {
    const found = lookupContractDossier(CONTRACT_DOSSIER_FIXTURE_DOSSIERS, 'dossier:site-survey-alpha')
    expect(found.status).toBe('found')
    if (found.status === 'found') {
      expect(found.dossier.objective).toContain('Survey')
      expect(found.dossier.rewardKind).toBe('facility_access')
      expect(found.dossier.hiddenContextFlags).toContain('possible_residual_hazard')
    }
  })

  it('rejects unknown and invalid ids', () => {
    expect(lookupContractDossier(CONTRACT_DOSSIER_FIXTURE_DOSSIERS, 'dossier:missing').status).toBe(
      'unknown_dossier_id'
    )
    expect(lookupContractDossier(CONTRACT_DOSSIER_FIXTURE_DOSSIERS, 'bad id').status).toBe(
      'invalid_dossier_id'
    )
  })

  it('rejects duplicates and missing required fields', () => {
    const bad = [
      ...CONTRACT_DOSSIER_FIXTURE_DOSSIERS,
      { ...CONTRACT_DOSSIER_FIXTURE_DOSSIERS[0], id: 'dossier:site-survey-alpha' },
      { id: 'dossier:incomplete' },
    ]
    const result = validateContractDossiers(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'duplicate_dossier_id')).toBe(true)
    expect(result.issues.some((i) => i.code === 'missing_objective')).toBe(true)
  })
})
