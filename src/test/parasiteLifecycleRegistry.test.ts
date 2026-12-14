import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PARASITE_LIFECYCLE_REGISTRY,
  evaluateHostCompatibility,
  validateParasiteLifecycleRegistry,
  validateParasiteProfile,
  type ParasiteProfile,
} from '../domain/parasiteLifecycleRegistry'

describe('SPE-1206 parasite lifecycle registry', () => {
  it('validates the default registry', () => {
    const result = validateParasiteLifecycleRegistry(DEFAULT_PARASITE_LIFECYCLE_REGISTRY)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('supports a parasite with more than one host role', () => {
    const profile = DEFAULT_PARASITE_LIFECYCLE_REGISTRY.entries[0]
    expect(profile.hostRoles.length).toBeGreaterThan(1)
    expect(profile.hostRoles).toContain('definitive')
    expect(profile.hostRoles).toContain('carrier')
  })

  it('distinguishes direct and indirect lifecycle behavior under containment', () => {
    const direct = DEFAULT_PARASITE_LIFECYCLE_REGISTRY.entries.find((e) => e.lifecycleType === 'direct')!
    const indirect = DEFAULT_PARASITE_LIFECYCLE_REGISTRY.entries.find((e) => e.lifecycleType === 'indirect')!
    expect(direct.vectorRequirement).toBe(false)
    expect(indirect.vectorRequirement).toBe(true)
    expect(direct.transmissionRoutes).not.toContain('vector_borne')
    expect(indirect.transmissionRoutes).toContain('vector_borne')
  })

  it('host compatibility mismatch changes severity or blocks maturation', () => {
    const indirect = DEFAULT_PARASITE_LIFECYCLE_REGISTRY.entries[1]
    const deadEnd = evaluateHostCompatibility(indirect, 'dead_end')
    expect(deadEnd.compatible).toBe(false)
    expect(deadEnd.severity).toBe('blocked')
    expect(deadEnd.matures).toBe(false)

    const definitive = evaluateHostCompatibility(indirect, 'definitive')
    expect(definitive.compatible).toBe(true)
    expect(definitive.severity).toBe('elevated')
    expect(definitive.matures).toBe(true)
  })

  it('rejects indirect without vector and direct with vector', () => {
    const badIndirect: ParasiteProfile = {
      ...DEFAULT_PARASITE_LIFECYCLE_REGISTRY.entries[1],
      vectorRequirement: false,
    }
    const result = validateParasiteProfile(badIndirect)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'indirect_requires_vector')).toBe(true)

    const badDirect: ParasiteProfile = {
      ...DEFAULT_PARASITE_LIFECYCLE_REGISTRY.entries[0],
      vectorRequirement: true,
    }
    const result2 = validateParasiteProfile(badDirect)
    expect(result2.valid).toBe(false)
    expect(result2.issues.some((i) => i.code === 'direct_forbids_vector')).toBe(true)
  })

  it('is pure and does not import runtime modules', () => {
    const source = require('fs').readFileSync(
      require('path').resolve('src/domain/parasiteLifecycleRegistry.ts'),
      'utf8'
    )
    expect(source).not.toMatch(/from ['"]react/)
    expect(source).not.toMatch(/GameState/)
  })
})
