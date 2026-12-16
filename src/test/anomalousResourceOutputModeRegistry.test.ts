import { describe, expect, it } from 'vitest'
import {
  normalizeAnomalousResourceOutputMode,
  validateAnomalousResourceOutputMode,
} from '../domain/anomalousResourceOutputModeRegistry'

describe('anomalousResourceOutputModeRegistry', () => {
  const valid = {
    id: 'output-mode:generator-alpha',
    outputMode: 'continuous',
    flowRate: 1.5,
    commandInterface: 'manual',
    hazardBand: 'low',
    canonicalOutputResourceRef: 'resource:fuel-cell',
    occurrenceIdentity: 'occurrence:gen-alpha-001',
  }

  it('accepts a well-formed mapped declaration', () => {
    const result = validateAnomalousResourceOutputMode(valid)
    expect(result.valid).toBe(true)
    expect(result.issues).toEqual([])
    const normalized = normalizeAnomalousResourceOutputMode(valid)
    expect(normalized).toEqual(valid)
    expect(Object.isFrozen(normalized)).toBe(true)
  })

  it('rejects malformed flow rate', () => {
    const result = validateAnomalousResourceOutputMode({ ...valid, flowRate: -1 })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'invalid_flow_rate')).toBe(true)
  })

  it('rejects unknown output mode', () => {
    const result = validateAnomalousResourceOutputMode({ ...valid, outputMode: 'magic' })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'unknown_output_mode')).toBe(true)
  })

  it('rejects unmapped resource reference', () => {
    const result = validateAnomalousResourceOutputMode({
      ...valid,
      canonicalOutputResourceRef: 'not-a-resource',
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'invalid_resource_ref')).toBe(true)
  })

  it('rejects invalid occurrence identity', () => {
    const result = validateAnomalousResourceOutputMode({
      ...valid,
      occurrenceIdentity: 'bad',
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'invalid_occurrence_identity')).toBe(true)
  })

  it('produces byte-stable deterministic normalization', () => {
    const a = normalizeAnomalousResourceOutputMode(valid)
    const b = normalizeAnomalousResourceOutputMode(valid)
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
  })

  it('returns null on invalid input', () => {
    expect(normalizeAnomalousResourceOutputMode({ ...valid, id: '' })).toBeNull()
  })
})
