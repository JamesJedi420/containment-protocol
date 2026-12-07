import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  createEmptyObjectActorHybridRegistry,
  upsertObjectActorHybrid,
  lookupObjectActorHybrid,
  listObjectActorHybridsByKind,
  type ObjectActorHybridRecord,
} from './objectActorHybridRegistry.js'

const sample: ObjectActorHybridRecord = {
  hybridId: 'oa-1',
  label: 'Self-routing cart',
  kind: 'self_routing_furniture',
  artifactRef: 'art-cart-1',
  actorRef: 'actor-cart-1',
  custodyState: 'held',
  activationState: 'active',
  behaviors: ['move', 'return_to_custody'],
  routineRefs: [{ routineId: 'r-1', scheduleToken: 'hourly' }],
  returnBehaviorToken: 'dock-when-idle',
  interactionRuleToken: 'yield-to-personnel',
}

describe('objectActorHybridRegistry (SPE-1328)', () => {
  it('creates empty registry', () => {
    const reg = createEmptyObjectActorHybridRegistry()
    assert.equal(reg.schemaVersion, 'spe-1328.v1')
    assert.equal(Object.keys(reg.records).length, 0)
  })

  it('upserts and looks up a hybrid record', () => {
    let reg = createEmptyObjectActorHybridRegistry()
    reg = upsertObjectActorHybrid(reg, sample)
    const result = lookupObjectActorHybrid({ registry: reg, hybridId: 'oa-1' })
    assert.equal(result.kind, 'found')
    assert.equal(result.record?.label, 'Self-routing cart')
    assert.deepEqual(result.record?.behaviors, ['move', 'return_to_custody'])
  })

  it('rejects empty hybridId', () => {
    const reg = createEmptyObjectActorHybridRegistry()
    assert.throws(() =>
      upsertObjectActorHybrid(reg, { ...sample, hybridId: '  ' }),
    )
  })

  it('blocks on custody when required', () => {
    let reg = createEmptyObjectActorHybridRegistry()
    reg = upsertObjectActorHybrid(reg, { ...sample, custodyState: 'released' })
    const result = lookupObjectActorHybrid({
      registry: reg,
      hybridId: 'oa-1',
      requireHeld: true,
    })
    assert.equal(result.kind, 'custody_blocked')
  })

  it('blocks on activation when required', () => {
    let reg = createEmptyObjectActorHybridRegistry()
    reg = upsertObjectActorHybrid(reg, { ...sample, activationState: 'inactive' })
    const result = lookupObjectActorHybrid({
      registry: reg,
      hybridId: 'oa-1',
      requireActive: true,
    })
    assert.equal(result.kind, 'activation_blocked')
  })

  it('returns unknown for missing id', () => {
    const reg = createEmptyObjectActorHybridRegistry()
    const result = lookupObjectActorHybrid({ registry: reg, hybridId: 'missing' })
    assert.equal(result.kind, 'unknown_id')
    assert.equal(result.record, null)
  })

  it('lists by kind deterministically', () => {
    let reg = createEmptyObjectActorHybridRegistry()
    reg = upsertObjectActorHybrid(reg, sample)
    reg = upsertObjectActorHybrid(reg, {
      ...sample,
      hybridId: 'oa-2',
      kind: 'service_automaton',
      label: 'Service bot',
    })
    const listed = listObjectActorHybridsByKind(reg, 'self_routing_furniture')
    assert.equal(listed.length, 1)
    assert.equal(listed[0].hybridId, 'oa-1')
  })

  it('is deterministic on repeated upsert', () => {
    let reg = createEmptyObjectActorHybridRegistry()
    reg = upsertObjectActorHybrid(reg, sample)
    const first = lookupObjectActorHybrid({ registry: reg, hybridId: 'oa-1' })
    reg = upsertObjectActorHybrid(reg, sample)
    const second = lookupObjectActorHybrid({ registry: reg, hybridId: 'oa-1' })
    assert.deepEqual(first, second)
  })
})
