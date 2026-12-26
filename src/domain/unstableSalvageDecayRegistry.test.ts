import { describe, expect, it, beforeEach } from 'vitest'
import {
  validateUnstableSalvage,
  registerUnstableSalvage,
  lookupUnstableSalvage,
  clearUnstableSalvageRegistry,
  listUnstableSalvage,
  DECAY_CLOCK_STATES,
  STABILIZATION_PATHS,
  type UnstableSalvageRecord,
} from './unstableSalvageDecayRegistry'

const validRecord: UnstableSalvageRecord = {
  id: 'salvage-001',
  decayClock: 'ticking',
  ticksRemaining: 42,
  stabilizationPath: 'containment',
  integrityBand: 'degraded',
  integrityUnits: 75,
  valueSeparation: 'partial',
  hazard: 'drift',
  isImprovisedOutput: true,
}

describe('unstableSalvageDecayRegistry', () => {
  beforeEach(() => {
    clearUnstableSalvageRegistry()
  })

  it('validates a well-formed record', () => {
    const result = validateUnstableSalvage(validRecord)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.record.id).toBe('salvage-001')
      expect(result.record.decayClock).toBe('ticking')
    }
  })

  it('rejects malformed input', () => {
    expect(validateUnstableSalvage(null).ok).toBe(false)
    expect(validateUnstableSalvage({}).ok).toBe(false)
    expect(validateUnstableSalvage('string').ok).toBe(false)
  })

  it('rejects unknown enum values', () => {
    const bad = { ...validRecord, decayClock: 'unknown' }
    const result = validateUnstableSalvage(bad)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe('unknown_decay_clock')
  })

  it('rejects invalid numeric bounds', () => {
    const badTicks = { ...validRecord, ticksRemaining: -1 }
    expect(validateUnstableSalvage(badTicks).ok).toBe(false)
    const badIntegrity = { ...validRecord, integrityUnits: 101 }
    expect(validateUnstableSalvage(badIntegrity).ok).toBe(false)
  })

  it('registers and looks up a record', () => {
    const result = registerUnstableSalvage(validRecord)
    expect(result.ok).toBe(true)
    const found = lookupUnstableSalvage('salvage-001')
    expect(found).toBeDefined()
    expect(found?.stabilizationPath).toBe('containment')
  })

  it('rejects duplicate id', () => {
    registerUnstableSalvage(validRecord)
    const dup = registerUnstableSalvage(validRecord)
    expect(dup.ok).toBe(false)
    if (!dup.ok) expect(dup.error).toBe('duplicate_id')
  })

  it('lists registered records', () => {
    registerUnstableSalvage(validRecord)
    const list = listUnstableSalvage()
    expect(list).toHaveLength(1)
    expect(list[0].id).toBe('salvage-001')
  })

  it('exposes canonical enum sets', () => {
    expect(DECAY_CLOCK_STATES).toContain('critical')
    expect(STABILIZATION_PATHS).toContain('neutralization')
  })
})
