import { describe, expect, it } from 'vitest'
import {
  createScenarioEventFamily,
  createScenarioEventStartCondition,
  validateScenarioEventStartConditionsRegistry,
  type ScenarioEventStartConditionsRegistry,
} from '../domain/scenarioEventStartConditionsRegistry'

describe('SPE-1605 scenario event start conditions registry', () => {
  it('creates a time-based start condition', () => {
    const c = createScenarioEventStartCondition({
      conditionId: 'timer-1',
      kind: 'elapsed_time',
    })
    expect(c.kind).toBe('elapsed_time')
    expect(c.conditionId).toBe('timer-1')
  })

  it('creates an interaction start condition', () => {
    const c = createScenarioEventStartCondition({
      conditionId: 'enter-1',
      kind: 'enter_zone',
      requiredEntityId: 'zone-alpha',
    })
    expect(c.kind).toBe('enter_zone')
    expect(c.requiredEntityId).toBe('zone-alpha')
  })

  it('rejects unknown kind', () => {
    expect(() =>
      createScenarioEventStartCondition({
        conditionId: 'bad',
        kind: 'mystery' as never,
      })
    ).toThrow(/unknown start condition kind/)
  })

  it('builds a reusable family with multiple conditions and validates registry', () => {
    const family = createScenarioEventFamily({
      familyId: 'breach-alert',
      label: 'Breach alert',
      initialState: 'dormant',
      startConditions: [
        { conditionId: 'time', kind: 'elapsed_time' },
        { conditionId: 'enter', kind: 'enter_zone', requiredEntityId: 'gate' },
      ],
    })
    expect(family.startConditions).toHaveLength(2)

    const registry: ScenarioEventStartConditionsRegistry = {
      schemaVersion: 'spe-1605.v1',
      families: { [family.familyId]: family },
    }
    const result = validateScenarioEventStartConditionsRegistry(registry)
    expect(result.ok).toBe(true)
    expect(result.errors).toEqual([])
  })

  it('allows introducesEntity without pre-existing membership', () => {
    const c = createScenarioEventStartCondition({
      conditionId: 'intro',
      kind: 'search',
      introducesEntity: true,
    })
    expect(c.introducesEntity).toBe(true)
  })

  it('fails closed on empty family or duplicate condition ids', () => {
    expect(() =>
      createScenarioEventFamily({
        familyId: 'empty',
        label: 'Empty',
        initialState: 'dormant',
        startConditions: [],
      })
    ).toThrow(/at least one start condition/)

    expect(() =>
      createScenarioEventFamily({
        familyId: 'dup',
        label: 'Dup',
        initialState: 'armed',
        startConditions: [
          { conditionId: 'same', kind: 'make_noise' },
          { conditionId: 'same', kind: 'search' },
        ],
      })
    ).toThrow(/duplicate start condition id/)
  })
})
