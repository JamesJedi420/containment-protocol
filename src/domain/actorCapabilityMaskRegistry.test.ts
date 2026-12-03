import { describe, expect, it } from 'vitest'
import {
  getCapabilityMask,
  getExceptionsForMask,
  isCapabilityAllowed,
  listCapabilityMasks,
} from './actorCapabilityMaskRegistry'

describe('actorCapabilityMaskRegistry (SPE-783 slice 1)', () => {
  it('lists the seeded masks', () => {
    const masks = listCapabilityMasks()
    expect(masks.length).toBeGreaterThanOrEqual(5)
    expect(masks.map((m) => m.id)).toContain('mask-movement-frozen')
  })

  it('returns a known mask', () => {
    const mask = getCapabilityMask('mask-casting-summoned')
    expect(mask?.capability).toBe('casting')
    expect(mask?.hardGate).toBe(true)
  })

  it('returns undefined for unknown mask', () => {
    expect(getCapabilityMask('missing')).toBeUndefined()
  })

  it('exposes exceptions for a mask', () => {
    const exceptions = getExceptionsForMask('mask-movement-frozen')
    expect(exceptions).toHaveLength(1)
    expect(exceptions[0]?.condition).toBe('frozen-but-aware')
  })

  it('blocks by default and allows explicit exception', () => {
    expect(isCapabilityAllowed('mask-movement-frozen', false)).toBe(false)
    expect(isCapabilityAllowed('mask-perception-concealed', true)).toBe(true)
  })

  it('hard-gates even with exception attempt', () => {
    expect(isCapabilityAllowed('mask-casting-summoned', true)).toBe(false)
  })
})
