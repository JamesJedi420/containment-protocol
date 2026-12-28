import { describe, expect, it } from 'vitest'
import {
  validateFortificationEntry,
  normalizeFortificationLabel,
  lookupFortificationState,
  type DeployableFortificationEntry,
} from '../domain/deployableFortificationRegistry'

const validEntry: DeployableFortificationEntry = {
  id: 'chokepoint_barricade_1',
  label: 'Portable Chokepoint Barricade',
  portableItemId: 'item_barricade_compact',
  deployedNodeId: 'node_barricade_deployed',
  deployTriggers: ['command_phrase', 'keyed_activation'],
  restoreSupported: true,
  chokepointValue: 3,
  notes: ['Provides anti-assault channel when deployed.'],
}

describe('deployableFortificationRegistry', () => {
  it('accepts a valid portable/deployed fortification entry', () => {
    const result = validateFortificationEntry(validEntry)
    expect(result.valid).toBe(true)
    expect(result.issues).toEqual([])
  })

  it('rejects missing id and portable equals deployed', () => {
    const result = validateFortificationEntry({
      ...validEntry,
      id: '',
      portableItemId: 'same',
      deployedNodeId: 'same',
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_id')).toBe(true)
    expect(result.issues.some((i) => i.code === 'portable_equals_deployed')).toBe(true)
  })

  it('rejects empty deploy triggers and invalid chokepoint value', () => {
    const result = validateFortificationEntry({
      ...validEntry,
      deployTriggers: [],
      chokepointValue: -1,
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'empty_deploy_triggers')).toBe(true)
    expect(result.issues.some((i) => i.code === 'invalid_chokepoint_value')).toBe(true)
  })

  it('normalizes unique label to id and rejects ambiguous', () => {
    const entries = [validEntry, { ...validEntry, id: 'other', label: 'Other' }]
    expect(normalizeFortificationLabel('Portable Chokepoint Barricade', entries)).toBe(
      'chokepoint_barricade_1'
    )
    expect(normalizeFortificationLabel('missing', entries)).toBeNull()
  })

  it('looks up valid states and rejects unknown', () => {
    expect(lookupFortificationState(validEntry, 'portable')).toBe('portable')
    expect(lookupFortificationState(validEntry, 'deployed')).toBe('deployed')
    expect(lookupFortificationState(validEntry, 'unknown')).toBeNull()
  })
})
