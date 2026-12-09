import { describe, expect, it } from 'vitest'
import {
  attemptPermanentTransfer,
  rejectDuplicateAcquisition,
  validateSingularOwnership,
  type SingularCapabilityOwnershipRecord,
} from './singularCapabilityOwnershipRegistry'

describe('singularCapabilityOwnershipRegistry', () => {
  const baseOwned: SingularCapabilityOwnershipRecord = {
    capabilityId: 'cap-unique-1',
    label: 'Singular Exception',
    bearerRef: 'actor-a',
    state: 'owned',
    isSingular: true,
    allowsTemporaryGrant: false,
    extinct: false,
  }

  it('validates a well-formed owned singular record', () => {
    const result = validateSingularOwnership(baseOwned)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects owned record without bearer', () => {
    const result = validateSingularOwnership({
      ...baseOwned,
      bearerRef: null,
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'owned_without_bearer')).toBe(true)
  })

  it('performs atomic permanent transfer', () => {
    const result = attemptPermanentTransfer(baseOwned, 'actor-a', 'actor-b')
    expect(result.success).toBe(true)
    expect(result.newRecord?.bearerRef).toBe('actor-b')
    expect(result.reason).toBe('transferred')
  })

  it('rejects transfer from non-bearer', () => {
    const result = attemptPermanentTransfer(baseOwned, 'actor-other', 'actor-b')
    expect(result.success).toBe(false)
    expect(result.reason).toBe('not_current_bearer')
  })

  it('rejects duplicate acquisition when already owned by another', () => {
    expect(rejectDuplicateAcquisition(baseOwned, 'actor-c')).toBe(true)
  })

  it('allows acquisition by current bearer', () => {
    expect(rejectDuplicateAcquisition(baseOwned, 'actor-a')).toBe(false)
  })

  it('rejects acquisition after extinction', () => {
    const extinct: SingularCapabilityOwnershipRecord = {
      ...baseOwned,
      state: 'extinct',
      bearerRef: null,
      extinct: true,
    }
    expect(rejectDuplicateAcquisition(extinct, 'actor-d')).toBe(true)
  })
})
