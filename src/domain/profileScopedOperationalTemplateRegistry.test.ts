import { describe, expect, it } from 'vitest'
import {
  createEmptyProfileTemplateRegistry,
  deleteProfileTemplate,
  listProfileTemplates,
  lookupProfileTemplate,
  resetProfileTemplateRegistry,
  upsertProfileTemplate,
} from './profileScopedOperationalTemplateRegistry'

describe('SPE-3092 profile-scoped operational template registry', () => {
  it('creates empty registry and upserts deterministic records for two families', () => {
    let registry = createEmptyProfileTemplateRegistry()
    registry = upsertProfileTemplate(registry, {
      templateId: 'tpl:equip-preset-a',
      familyId: 'family:equipment-preset',
      schemaVersion: 'equip.v1',
      label: 'Scout kit',
      sourceProvenance: 'SPE-3078 adapter',
      payload: { items: ['binoculars'] },
    })
    registry = upsertProfileTemplate(registry, {
      templateId: 'tpl:op-plan-b',
      familyId: 'family:operation-plan',
      schemaVersion: 'plan.v1',
      label: 'Containment sweep',
      sourceProvenance: 'SPE-48 authoring',
      payload: { steps: 3 },
    })

    const listed = listProfileTemplates(registry)
    expect(listed).toHaveLength(2)
    expect(listed[0]?.templateId).toBe('tpl:equip-preset-a')
    expect(listed[1]?.templateId).toBe('tpl:op-plan-b')

    const equip = lookupProfileTemplate(registry, 'tpl:equip-preset-a', 'family:equipment-preset')
    expect(equip.kind).toBe('found')
    expect(equip.record?.label).toBe('Scout kit')

    const plan = lookupProfileTemplate(registry, 'tpl:op-plan-b')
    expect(plan.kind).toBe('found')
  })

  it('lookup is deterministic and rejects unknown / mismatched family / schema', () => {
    let registry = createEmptyProfileTemplateRegistry()
    registry = upsertProfileTemplate(registry, {
      templateId: 'tpl:known',
      familyId: 'family:test',
      schemaVersion: 'v1',
      label: 'Known',
      sourceProvenance: 'test',
      payload: {},
    })

    expect(lookupProfileTemplate(registry, 'tpl:known').kind).toBe('found')
    expect(lookupProfileTemplate(registry, 'tpl:missing').kind).toBe('unknown_template')
    expect(
      lookupProfileTemplate(registry, 'tpl:known', 'family:other').kind,
    ).toBe('unknown_family')
    expect(
      lookupProfileTemplate(registry, 'tpl:known', undefined, 'v2').kind,
    ).toBe('schema_mismatch')
  })

  it('delete and reset are deterministic and preserve identity', () => {
    let registry = createEmptyProfileTemplateRegistry()
    registry = upsertProfileTemplate(registry, {
      templateId: 'tpl:keep',
      familyId: 'family:test',
      schemaVersion: 'v1',
      label: 'Keep',
      sourceProvenance: 'test',
      payload: { value: 1 },
    })
    registry = upsertProfileTemplate(registry, {
      templateId: 'tpl:drop',
      familyId: 'family:test',
      schemaVersion: 'v1',
      label: 'Drop',
      sourceProvenance: 'test',
      payload: {},
    })

    registry = deleteProfileTemplate(registry, 'tpl:drop')
    expect(listProfileTemplates(registry)).toHaveLength(1)
    expect(lookupProfileTemplate(registry, 'tpl:keep').kind).toBe('found')
    expect(lookupProfileTemplate(registry, 'tpl:drop').kind).toBe('unknown_template')

    const reset = resetProfileTemplateRegistry()
    expect(listProfileTemplates(reset)).toHaveLength(0)
  })

  it('upsert preserves stable identity and rejects empty id', () => {
    let registry = createEmptyProfileTemplateRegistry()
    registry = upsertProfileTemplate(registry, {
      templateId: '  tpl:stable  ',
      familyId: 'family:test',
      schemaVersion: 'v1',
      label: 'Stable',
      sourceProvenance: 'test',
      payload: { a: 1 },
    })
    const first = lookupProfileTemplate(registry, 'tpl:stable')
    expect(first.kind).toBe('found')
    expect(first.record?.templateId).toBe('tpl:stable')

    registry = upsertProfileTemplate(registry, {
      templateId: 'tpl:stable',
      familyId: 'family:test',
      schemaVersion: 'v1',
      label: 'Updated',
      sourceProvenance: 'test',
      payload: { a: 2 },
    })
    const second = lookupProfileTemplate(registry, 'tpl:stable')
    expect(second.record?.label).toBe('Updated')
    expect(second.record?.payload).toEqual({ a: 2 })

    expect(() =>
      upsertProfileTemplate(registry, {
        templateId: '   ',
        familyId: 'family:test',
        schemaVersion: 'v1',
        label: 'Bad',
        sourceProvenance: 'test',
        payload: {},
      }),
    ).toThrow(/templateId must be non-empty/)
  })
})
