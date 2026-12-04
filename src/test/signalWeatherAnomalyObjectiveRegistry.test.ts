import { describe, expect, it } from 'vitest'
import {
  generateObjective,
  selectObjectivePack,
  validateSignalWeatherObjectivePack,
  type SignalWeatherObjectivePackRecord,
} from '../domain/signalWeatherAnomalyObjectiveRegistry'

const signalPack: SignalWeatherObjectivePackRecord = {
  id: 'sw-signal-broadcast-001',
  label: 'Repeating impossible broadcast',
  anomalyClass: 'signal',
  objectiveFamily: 'source_tracing',
  summary: 'A repeating transmission with no conventional source.',
  downstreamEffects: [
    { kind: 'route', summary: 'Forces alternate communication routes.' },
    { kind: 'equipment', summary: 'Interferes with standard radio gear.' },
  ],
  confidence: 0.75,
}

const weatherPack: SignalWeatherObjectivePackRecord = {
  id: 'sw-weather-storm-002',
  label: 'Localized stationary storm',
  anomalyClass: 'weather',
  objectiveFamily: 'stabilization',
  summary: 'A storm that remains fixed over a single district.',
  downstreamEffects: [
    { kind: 'route', summary: 'Blocks ground routes through the affected zone.' },
    { kind: 'witness', summary: 'Reduces witness reliability under extreme conditions.' },
    { kind: 'timing', summary: 'Extends expected response windows.' },
  ],
  confidence: 0.8,
}

describe('SPE-1582 signal and weather anomaly objective registry', () => {
  it('validates a well-formed signal pack', () => {
    const result = validateSignalWeatherObjectivePack(signalPack)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('validates a well-formed weather pack', () => {
    const result = validateSignalWeatherObjectivePack(weatherPack)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects missing id', () => {
    const result = validateSignalWeatherObjectivePack({ ...signalPack, id: '' })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_id')).toBe(true)
  })

  it('rejects invalid anomaly class', () => {
    const result = validateSignalWeatherObjectivePack({
      ...signalPack,
      anomalyClass: 'entity' as any,
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'invalid_anomaly_class')).toBe(true)
  })

  it('rejects packs without downstream effects', () => {
    const result = validateSignalWeatherObjectivePack({
      ...signalPack,
      downstreamEffects: [],
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_downstream_effects')).toBe(true)
  })

  it('selects a signal pack without requiring an entity antagonist', () => {
    const selected = selectObjectivePack([signalPack, weatherPack], {
      anomalyClass: 'signal',
    })
    expect(selected).not.toBeNull()
    expect(selected?.anomalyClass).toBe('signal')
    expect(selected?.objectiveFamily).toBe('source_tracing')
  })

  it('selects a weather pack that differs from actor-centered investigation', () => {
    const selected = selectObjectivePack([signalPack, weatherPack], {
      anomalyClass: 'weather',
    })
    expect(selected).not.toBeNull()
    expect(selected?.anomalyClass).toBe('weather')
    expect(selected?.objectiveFamily).toBe('stabilization')
  })

  it('generates different objective titles for signal vs weather', () => {
    const signalObj = generateObjective(signalPack)
    const weatherObj = generateObjective(weatherPack)

    expect(signalObj.differsFromActorCentered).toBe(true)
    expect(weatherObj.differsFromActorCentered).toBe(true)
    expect(signalObj.title).toContain('Trace the source')
    expect(weatherObj.title).toContain('Stabilize the localized')
    expect(signalObj.title).not.toEqual(weatherObj.title)
  })

  it('exposes downstream effects for route, equipment, and witness', () => {
    expect(signalPack.downstreamEffects.some((e) => e.kind === 'route')).toBe(true)
    expect(signalPack.downstreamEffects.some((e) => e.kind === 'equipment')).toBe(true)
    expect(weatherPack.downstreamEffects.some((e) => e.kind === 'witness')).toBe(true)
  })
})
