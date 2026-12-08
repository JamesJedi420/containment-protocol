import { describe, expect, it } from 'vitest'
import {
  DEFAULT_REUSABLE_BEHAVIOR_ENTRY_REGISTRY,
  getBehaviorEntryById,
  validateBehaviorEntryComposition,
  validateBehaviorEntryDefinition,
  validateReusableBehaviorEntryRegistry,
} from './reusableBehaviorEntryRegistry'

describe('reusableBehaviorEntryRegistry', () => {
  it('validates a well-formed entry', () => {
    const result = validateBehaviorEntryDefinition({
      id: 'behavior:test',
      kind: 'trigger',
      label: 'Test trigger',
      compatibilityTags: ['contact'],
    })
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects missing id and invalid kind', () => {
    const result = validateBehaviorEntryDefinition({
      id: '  ',
      kind: 'unknown' as never,
      label: 'Bad',
      compatibilityTags: [],
    })
    expect(result.valid).toBe(false)
    expect(result.issues.map((i) => i.code)).toContain('missing_id')
    expect(result.issues.map((i) => i.code)).toContain('invalid_kind')
  })

  it('validates the default registry', () => {
    const result = validateReusableBehaviorEntryRegistry(DEFAULT_REUSABLE_BEHAVIOR_ENTRY_REGISTRY)
    expect(result.valid).toBe(true)
  })

  it('detects accidental duplicate contribution', () => {
    const registry = {
      entries: [
        {
          id: 'a',
          kind: 'trigger' as const,
          label: 'A',
          contributionId: 'shared',
          compatibilityTags: ['x'],
        },
        {
          id: 'b',
          kind: 'passive' as const,
          label: 'B',
          contributionId: 'shared',
          compatibilityTags: ['x'],
        },
      ],
    }
    const result = validateReusableBehaviorEntryRegistry(registry)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'accidental_duplicate_contribution')).toBe(true)
  })

  it('accepts a compatible composition', () => {
    const result = validateBehaviorEntryComposition(
      DEFAULT_REUSABLE_BEHAVIOR_ENTRY_REGISTRY,
      ['behavior:trigger-on-contact', 'behavior:passive-aura'],
      ['contact', 'aura']
    )
    expect(result.valid).toBe(true)
  })

  it('rejects an incompatible combination', () => {
    const result = validateBehaviorEntryComposition(
      DEFAULT_REUSABLE_BEHAVIOR_ENTRY_REGISTRY,
      ['behavior:trigger-on-contact'],
      ['missing-tag']
    )
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'incompatible_combination')).toBe(true)
  })

  it('rejects ambiguous order', () => {
    const registry = {
      entries: [
        {
          id: 'a',
          kind: 'trigger' as const,
          label: 'A',
          orderKey: 1,
          compatibilityTags: ['x'],
        },
        {
          id: 'b',
          kind: 'passive' as const,
          label: 'B',
          orderKey: 1,
          compatibilityTags: ['x'],
        },
      ],
    }
    const result = validateBehaviorEntryComposition(registry, ['a', 'b'], ['x'])
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'ambiguous_order')).toBe(true)
  })

  it('looks up entries by id', () => {
    const entry = getBehaviorEntryById(DEFAULT_REUSABLE_BEHAVIOR_ENTRY_REGISTRY, 'behavior:backlash-injury')
    expect(entry?.kind).toBe('backlash')
    expect(getBehaviorEntryById(DEFAULT_REUSABLE_BEHAVIOR_ENTRY_REGISTRY, 'missing')).toBeUndefined()
  })
})
