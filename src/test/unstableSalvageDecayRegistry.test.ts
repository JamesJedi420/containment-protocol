import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  createUnstableSalvageDecayRecord,
  validateUnstableSalvageDecayRegistry,
  UNSTABLE_SALVAGE_DECAY_REGISTRY_OWNER,
  type UnstableSalvageDecayRecord,
} from '../domain/unstableSalvageDecayRegistry'

describe('unstableSalvageDecayRegistry', () => {
  it('exports the SPE-299 owner', () => {
    expect(UNSTABLE_SALVAGE_DECAY_REGISTRY_OWNER).toBe('SPE-299')
  })

  it('creates a frozen record with required fields', () => {
    const record = createUnstableSalvageDecayRecord({
      salvageId: 'salvage-001',
      decayMode: 'volatile',
      stabilizationThreshold: 0.75,
      residualRisk: 0.2,
      label: 'Field sample',
    })

    expect(Object.isFrozen(record)).toBe(true)
    expect(record.salvageId).toBe('salvage-001')
    expect(record.decayMode).toBe('volatile')
    expect(record.stabilizationThreshold).toBe(0.75)
    expect(record.residualRisk).toBe(0.2)
    expect(record.label).toBe('Field sample')
  })

  it('rejects empty salvageId', () => {
    expect(() =>
      createUnstableSalvageDecayRecord({
        salvageId: '   ',
        decayMode: 'volatile',
        stabilizationThreshold: 1,
        residualRisk: 0,
      })
    ).toThrow(/salvageId is required/)
  })

  it('rejects invalid decayMode', () => {
    expect(() =>
      createUnstableSalvageDecayRecord({
        salvageId: 'salvage-002',
        decayMode: 'unknown' as UnstableSalvageDecayRecord['decayMode'],
        stabilizationThreshold: 1,
        residualRisk: 0,
      })
    ).toThrow(/decayMode is invalid/)
  })

  it('rejects negative thresholds', () => {
    expect(() =>
      createUnstableSalvageDecayRecord({
        salvageId: 'salvage-003',
        decayMode: 'corrosive',
        stabilizationThreshold: -0.1,
        residualRisk: 0,
      })
    ).toThrow(/stabilizationThreshold must be a non-negative number/)
  })

  it('validates uniqueness and field integrity', () => {
    const valid = validateUnstableSalvageDecayRegistry([
      {
        salvageId: 'a',
        decayMode: 'dormant',
        stabilizationThreshold: 0,
        residualRisk: 0,
      },
      {
        salvageId: 'b',
        decayMode: 'resonant',
        stabilizationThreshold: 0.5,
        residualRisk: 0.1,
      },
    ])
    expect(valid.valid).toBe(true)
    expect(valid.issues).toEqual([])

    const invalid = validateUnstableSalvageDecayRegistry([
      {
        salvageId: 'a',
        decayMode: 'volatile',
        stabilizationThreshold: 1,
        residualRisk: 0,
      },
      {
        salvageId: 'a',
        decayMode: 'volatile',
        stabilizationThreshold: 1,
        residualRisk: 0,
      },
    ])
    expect(invalid.valid).toBe(false)
    expect(invalid.issues).toContain('duplicate salvageId: a')
  })

  it('module does not import GameState, React/UI, or live registry modules', () => {
    const source = readFileSync(
      resolve(import.meta.dirname, '../domain/unstableSalvageDecayRegistry.ts'),
      'utf8'
    )
    expect(source).not.toMatch(/^\s*import\b/m)
  })
})
