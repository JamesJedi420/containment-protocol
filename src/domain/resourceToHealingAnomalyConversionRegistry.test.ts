import { describe, expect, it } from 'vitest'
import {
  EXAMPLE_GEM_HEALING_RULE,
  computeConversion,
  validateResourceToHealingConversionRule,
  type ResourceToHealingConversionRule,
} from './resourceToHealingAnomalyConversionRegistry'

describe('resourceToHealingAnomalyConversionRegistry', () => {
  it('validates a well-formed gem healing rule', () => {
    const result = validateResourceToHealingConversionRule(EXAMPLE_GEM_HEALING_RULE)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects missing id', () => {
    const rule: ResourceToHealingConversionRule = {
      ...EXAMPLE_GEM_HEALING_RULE,
      id: ' ',
    }
    const result = validateResourceToHealingConversionRule(rule)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_id')).toBe(true)
  })

  it('computes deterministic fixed healing and residue for gem above threshold', () => {
    const conversion = computeConversion(EXAMPLE_GEM_HEALING_RULE, 50)
    expect(conversion.valid).toBe(true)
    expect(conversion.healing).toBe(25)
    expect(conversion.residueValue).toBe(5) // 50 * 0.1
  })

  it('rejects conversion below threshold', () => {
    const conversion = computeConversion(EXAMPLE_GEM_HEALING_RULE, 5)
    expect(conversion.valid).toBe(false)
    expect(conversion.healing).toBe(0)
    expect(conversion.residueValue).toBe(5)
  })

  it('rejects invalid residue retention', () => {
    const rule: ResourceToHealingConversionRule = {
      ...EXAMPLE_GEM_HEALING_RULE,
      residueValueRetention: 1.5,
    }
    const result = validateResourceToHealingConversionRule(rule)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'invalid_retention')).toBe(true)
  })
})
