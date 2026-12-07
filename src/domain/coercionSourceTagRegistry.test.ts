import { describe, expect, it } from 'vitest'
import {
  COERCION_SOURCE_TAG_KINDS,
  COERCION_SOURCE_TAG_REGISTRY_OWNER,
  COERCION_SOURCE_TAG_REGISTRY_SCHEMA_VERSION,
  actionHasExplicitCoercionTags,
  projectConsentConfidenceWithCoercion,
  validateCoercionSourceTag,
  validateTagSet,
  type CoercionSourceTagRecord,
} from './coercionSourceTagRegistry'

const PHYSICAL: CoercionSourceTagRecord = {
  id: 'tag:physical-1',
  kind: 'physical_restraint',
  label: 'mechanical restraints applied',
  intensity: 7,
}

const SOCIAL: CoercionSourceTagRecord = {
  id: 'tag:social-1',
  kind: 'social_threat',
  label: 'threat against family',
  intensity: 6,
}

describe('SPE-1122 coercion source tagging grammar', () => {
  it('exports contract metadata and known kinds', () => {
    expect(COERCION_SOURCE_TAG_REGISTRY_OWNER).toBe('SPE-1122')
    expect(COERCION_SOURCE_TAG_REGISTRY_SCHEMA_VERSION).toBe('spe-1122.v1')
    expect(COERCION_SOURCE_TAG_KINDS).toContain('physical_restraint')
    expect(COERCION_SOURCE_TAG_KINDS).toContain('sedation')
    expect(COERCION_SOURCE_TAG_KINDS.length).toBeGreaterThan(5)
  })

  it('validates a well-formed tag and rejects missing fields', () => {
    expect(validateCoercionSourceTag(PHYSICAL).valid).toBe(true)
    expect(validateCoercionSourceTag({ kind: 'panic', label: 'panic' }).valid).toBe(false)
    expect(validateCoercionSourceTag({ id: 'x', kind: 'not_a_kind' as never, label: 'x' }).valid).toBe(
      false
    )
    expect(
      validateCoercionSourceTag({ id: 'x', kind: 'panic', label: 'x', intensity: 15 }).valid
    ).toBe(false)
  })

  it('allows multiple simultaneous tags on one actor and detects duplicates', () => {
    const multi = validateTagSet([PHYSICAL, SOCIAL])
    expect(multi.valid).toBe(true)
    const dup = validateTagSet([PHYSICAL, { ...PHYSICAL, label: 'another' }])
    expect(dup.valid).toBe(false)
    expect(dup.issues.some((i) => i.code === 'duplicate_tag_id')).toBe(true)
  })

  it('projects lower consent confidence when coercion tags are present', () => {
    const clean = projectConsentConfidenceWithCoercion(0.9, [])
    expect(clean.projected).toBe(0.9)
    expect(clean.reason).toBe('no_coercion_tags')

    const coerced = projectConsentConfidenceWithCoercion(0.9, [PHYSICAL])
    expect(coerced.projected).toBeLessThan(0.9)
    expect(coerced.reason).toContain('physical_restraint')

    const multi = projectConsentConfidenceWithCoercion(0.9, [PHYSICAL, SOCIAL])
    expect(multi.projected).toBeLessThan(coerced.projected)
  })

  it('treats an action as carrying explicit coercion tags when any are attached', () => {
    expect(actionHasExplicitCoercionTags(undefined)).toBe(false)
    expect(actionHasExplicitCoercionTags({ actionId: 'act:1', tags: [] })).toBe(false)
    expect(
      actionHasExplicitCoercionTags({ actionId: 'act:1', tags: [PHYSICAL] })
    ).toBe(true)
  })
})
