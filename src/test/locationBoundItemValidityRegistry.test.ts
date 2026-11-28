import { describe, expect, it } from 'vitest'
import {
  DecayMode,
  DECAY_MODES,
  lookupLocationBoundItem,
  normalizeLocationBoundItemEntry,
  validateLocationBoundItemEntry,
  ValidityContextType,
  VALIDITY_CONTEXT_TYPES,
  ValidityState,
  VALIDITY_STATES,
} from '../domain/locationBoundItemValidityRegistry'

describe('locationBoundItemValidityRegistry', () => {
  const validRaw = {
    id: 'item-alpha',
    label: 'Site-bound scanner',
    contextType: 'site' as ValidityContextType,
    contextId: 'site-42',
    validityState: 'valid' as ValidityState,
    decayModeOnExit: 'deactivate' as DecayMode,
    contextTags: ['powered-room', 'clean-zone'],
    visibleCue: 'Active only inside the containment perimeter.',
  }

  it('validates a well-formed entry', () => {
    const result = validateLocationBoundItemEntry(validRaw)
    expect(result.valid).toBe(true)
    expect(result.issues).toEqual([])
  })

  it('rejects missing id', () => {
    const result = validateLocationBoundItemEntry({ ...validRaw, id: '' })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_id')).toBe(true)
  })

  it('rejects unknown context type', () => {
    const result = validateLocationBoundItemEntry({ ...validRaw, contextType: 'unknown' })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'invalid_context_type')).toBe(true)
  })

  it('normalizes and freezes a valid entry', () => {
    const normalized = normalizeLocationBoundItemEntry(validRaw)
    expect(normalized).not.toBeNull()
    expect(normalized?.id).toBe('item-alpha')
    expect(normalized?.contextTags).toEqual(['clean-zone', 'powered-room'])
    expect(Object.isFrozen(normalized)).toBe(true)
  })

  it('returns null on invalid normalization', () => {
    expect(normalizeLocationBoundItemEntry({ id: '' })).toBeNull()
  })

  it('looks up by id from catalog', () => {
    const entry = normalizeLocationBoundItemEntry(validRaw)!
    const found = lookupLocationBoundItem([entry], 'item-alpha')
    expect(found?.label).toBe('Site-bound scanner')
    expect(lookupLocationBoundItem([entry], 'missing')).toBeNull()
  })

  it('covers context-gated use distinction', () => {
    const inside = { ...validRaw, validityState: 'valid' as ValidityState }
    const outside = { ...validRaw, id: 'item-beta', validityState: 'inert' as ValidityState, decayModeOnExit: 'convert_research' as DecayMode }
    expect(validateLocationBoundItemEntry(inside).valid).toBe(true)
    expect(validateLocationBoundItemEntry(outside).valid).toBe(true)
    expect(VALIDITY_STATES).toContain('valid')
    expect(VALIDITY_STATES).toContain('inert')
    expect(DECAY_MODES).toContain('deactivate')
    expect(VALIDITY_CONTEXT_TYPES).toContain('containment_zone')
  })
})
