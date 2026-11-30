import { describe, expect, it } from 'vitest'
import {
  ADMINISTRATIVE_ASSET_SEIZURE_SCHEMA_VERSION,
  applySeizureEvaluation,
  createEmptyAdministrativeAssetSeizureRegistry,
  evaluateMissedObligation,
  lookupObligation,
  parseAdministrativeAssetSeizureRegistry,
  parseAdministrativeObligationRecord,
  type AdministrativeObligationRecord,
} from '../domain/administrativeAssetSeizureRegistry'

describe('administrativeAssetSeizureRegistry SPE-1525', () => {
  const fixture: AdministrativeObligationRecord = {
    id: 'tax-site-alpha',
    assetRef: 'facility:site-alpha',
    obligationKind: 'tax',
    pressureThreshold: 3,
    currentPressure: 0,
    seizureState: 'compliant',
    falloutChannels: ['morale', 'access'],
  }

  it('parses a valid obligation record', () => {
    const parsed = parseAdministrativeObligationRecord(fixture)
    expect(parsed).toEqual(fixture)
  })

  it('rejects malformed records', () => {
    expect(parseAdministrativeObligationRecord({ ...fixture, id: '' })).toBeUndefined()
    expect(parseAdministrativeObligationRecord({ ...fixture, pressureThreshold: 0 })).toBeUndefined()
    expect(parseAdministrativeObligationRecord({ ...fixture, falloutChannels: [] })).toBeUndefined()
    expect(parseAdministrativeObligationRecord({ ...fixture, obligationKind: 'military' })).toBeUndefined()
  })

  it('accumulates pressure toward seizure without instant total loss', () => {
    let record = fixture
    const first = evaluateMissedObligation({ record, pressureDelta: 1 })
    expect(first).toBeDefined()
    expect(first!.previousState).toBe('compliant')
    expect(first!.nextState).toBe('pressured')
    expect(first!.fallout).toEqual([
      { channel: 'morale', severity: 'low' },
      { channel: 'access', severity: 'low' },
    ])
    record = applySeizureEvaluation(record, first!)

    const second = evaluateMissedObligation({ record, pressureDelta: 1 })
    expect(second!.nextState).toBe('pressured')
    record = applySeizureEvaluation(record, second!)

    const third = evaluateMissedObligation({ record, pressureDelta: 1 })
    expect(third!.nextState).toBe('seized')
    expect(third!.fallout[0]!.severity).toBe('high')
    expect(third!.reasonCodes).toContain('seizure:threshold_crossed')
  })

  it('projects downstream fallout on seizure', () => {
    const pressured = { ...fixture, currentPressure: 2, seizureState: 'pressured' as const }
    const evalResult = evaluateMissedObligation({ record: pressured, pressureDelta: 1 })
    expect(evalResult!.nextState).toBe('seized')
    expect(evalResult!.fallout.every((f) => f.severity === 'high')).toBe(true)
  })

  it('is deterministic on repeated evaluation', () => {
    const a = evaluateMissedObligation({ record: fixture, pressureDelta: 2 })
    const b = evaluateMissedObligation({ record: fixture, pressureDelta: 2 })
    expect(a).toEqual(b)
  })

  it('supports registry parse, lookup, and empty creation', () => {
    const empty = createEmptyAdministrativeAssetSeizureRegistry()
    expect(empty.schemaVersion).toBe(ADMINISTRATIVE_ASSET_SEIZURE_SCHEMA_VERSION)
    expect(Object.keys(empty.obligations)).toHaveLength(0)

    const registry = parseAdministrativeAssetSeizureRegistry({
      schemaVersion: ADMINISTRATIVE_ASSET_SEIZURE_SCHEMA_VERSION,
      obligations: { [fixture.id]: fixture },
    })
    expect(registry).not.toBeNull()
    expect(lookupObligation(registry!, fixture.id)).toEqual(fixture)
    expect(lookupObligation(registry!, 'missing')).toBeUndefined()
  })

  it('rejects invalid schema and duplicate-safe parse', () => {
    expect(
      parseAdministrativeAssetSeizureRegistry({
        schemaVersion: 'wrong',
        obligations: {},
      })
    ).toBeNull()
  })
})
