import { describe, expect, it } from 'vitest'
import {
  combineSeeds,
  type CombinationRule,
  type SeedElement,
} from './multiSeedCombinationValidator'

describe('multiSeedCombinationValidator', () => {
  const sponsorA: SeedElement = {
    id: 'sponsor-a',
    label: 'Civic Authority',
    field: 'sponsor',
    tags: ['civic', 'official'],
  }
  const sponsorB: SeedElement = {
    id: 'sponsor-b',
    label: 'Corporate Backer',
    field: 'sponsor',
    tags: ['corporate', 'funding'],
  }
  const conflicting: SeedElement = {
    id: 'sponsor-c',
    label: 'Hostile Faction',
    field: 'sponsor',
    tags: ['hostile', 'faction'],
  }

  const acceptRule: CombinationRule = {
    id: 'rule-accept-civic-corp',
    field: 'sponsor',
    leftTags: ['civic'],
    rightTags: ['corporate'],
    outcome: 'accepted',
    reason: 'Civic-corporate partnership is coherent.',
  }

  const rejectRule: CombinationRule = {
    id: 'rule-reject-hostile',
    field: 'sponsor',
    leftTags: ['civic'],
    rightTags: ['hostile'],
    outcome: 'rejected',
    reason: 'Civic authority cannot sponsor with hostile faction.',
  }

  const normalizeRule: CombinationRule = {
    id: 'rule-normalize',
    field: 'sponsor',
    leftTags: ['corporate'],
    rightTags: ['funding'],
    outcome: 'normalized',
    reason: 'Normalized to joint funding label.',
    normalizedLabel: 'Joint Civic-Corporate Funding',
  }

  it('accepts a coherent pairing via explicit rule', () => {
    const result = combineSeeds(sponsorA, sponsorB, [acceptRule])
    expect(result.valid).toBe(true)
    expect(result.outcome).toBe('accepted')
    expect(result.appliedRuleId).toBe('rule-accept-civic-corp')
    expect(result.combinedLabel).toContain('Civic Authority')
  })

  it('rejects an invalid pairing', () => {
    const result = combineSeeds(sponsorA, conflicting, [rejectRule])
    expect(result.valid).toBe(false)
    expect(result.outcome).toBe('rejected')
    expect(result.reason).toContain('hostile')
  })

  it('normalizes a combination and records the reason', () => {
    const result = combineSeeds(sponsorB, sponsorB, [normalizeRule])
    expect(result.valid).toBe(true)
    expect(result.outcome).toBe('normalized')
    expect(result.combinedLabel).toBe('Joint Civic-Corporate Funding')
    expect(result.appliedRuleId).toBe('rule-normalize')
  })

  it('rejects mismatched fields', () => {
    const other: SeedElement = { ...sponsorA, field: 'objective' }
    const result = combineSeeds(sponsorA, other, [])
    expect(result.valid).toBe(false)
    expect(result.outcome).toBe('rejected')
  })

  it('accepts by default when no rule matches', () => {
    const result = combineSeeds(sponsorA, sponsorB, [])
    expect(result.valid).toBe(true)
    expect(result.outcome).toBe('accepted')
    expect(result.appliedRuleId).toBeNull()
  })
})
