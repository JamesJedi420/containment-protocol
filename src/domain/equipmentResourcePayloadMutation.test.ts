import { describe, expect, it } from 'vitest'
import type { EquipmentInstance } from './equipmentInstance'
import { spendResourcePayload, rechargeResourcePayload } from './equipmentResourcePayloadMutation'

const baseInstance = (): EquipmentInstance => ({
  instanceId: 'eq-1',
  definitionId: 'flashlight',
  location: { state: 'stored' },
  condition: 'operational',
  payload: { resourceId: 'battery', capacity: 100, remaining: 50 },
})

describe('equipmentResourcePayloadMutation', () => {
  it('spends exact amount and preserves identity', () => {
    const inst = baseInstance()
    const result = spendResourcePayload(inst, 10)
    expect(result.ok).toBe(true)
    if (result.ok && 'remaining' in result) {
      expect(result.remaining).toBe(40)
      expect(result.instance.instanceId).toBe(inst.instanceId)
      expect(result.depleted).toBe(false)
    }
  })

  it('depletes to zero', () => {
    const inst = baseInstance()
    const result = spendResourcePayload(inst, 50)
    expect(result.ok).toBe(true)
    if (result.ok && 'depleted' in result) {
      expect(result.depleted).toBe(true)
      expect(result.remaining).toBe(0)
    }
  })

  it('rejects overspend', () => {
    const inst = baseInstance()
    const result = spendResourcePayload(inst, 60)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('insufficient_remaining')
  })

  it('recharges within capacity when compatible', () => {
    const inst = baseInstance()
    const result = rechargeResourcePayload(inst, 20, true, 100)
    expect(result.ok).toBe(true)
    if (result.ok && 'remaining' in result) {
      expect(result.remaining).toBe(70)
    }
  })

  it('rejects incompatible provider', () => {
    const inst = baseInstance()
    const result = rechargeResourcePayload(inst, 10, false, 100)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('incompatible_provider')
  })

  it('rejects insufficient supply', () => {
    const inst = baseInstance()
    const result = rechargeResourcePayload(inst, 10, true, 5)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('insufficient_supply')
  })

  it('rejects over-capacity', () => {
    const inst = baseInstance()
    const result = rechargeResourcePayload(inst, 60, true, 100)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('over_capacity')
  })
})
