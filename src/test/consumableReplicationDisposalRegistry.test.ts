import { describe, expect, it } from 'vitest'
import {
  DISPOSAL_POLICIES,
  PUBLIC_DISTRIBUTION_RISKS,
  REPLICATION_CADENCES,
  STOCKPILE_PRESSURES,
  validateConsumableReplicationDisposalRecord,
  type ConsumableReplicationDisposalRecord,
} from '../domain/consumableReplicationDisposalRegistry'

function baseRecord(
  overrides: Partial<ConsumableReplicationDisposalRecord> = {}
): ConsumableReplicationDisposalRecord {
  return {
    id: 'crd:test-base',
    label: 'Test consumable',
    replicationCadence: 'on_use',
    disposalPolicy: 'scheduled_destruction',
    stockpilePressure: 'low',
    publicDistributionRisk: 'contained',
    ...overrides,
  }
}

describe('consumableReplicationDisposalRegistry (SPE-2126 slice 1)', () => {
  it('represents all four documented fields as distinct properties', () => {
    const record = baseRecord()
    const result = validateConsumableReplicationDisposalRecord(record)

    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
    expect(record.replicationCadence).toBe('on_use')
    expect(record.disposalPolicy).toBe('scheduled_destruction')
    expect(record.stockpilePressure).toBe('low')
    expect(record.publicDistributionRisk).toBe('contained')
  })

  it('accepts every documented union value', () => {
    for (const cadence of REPLICATION_CADENCES) {
      for (const policy of DISPOSAL_POLICIES) {
        for (const pressure of STOCKPILE_PRESSURES) {
          for (const risk of PUBLIC_DISTRIBUTION_RISKS) {
            const result = validateConsumableReplicationDisposalRecord(
              baseRecord({
                replicationCadence: cadence,
                disposalPolicy: policy,
                stockpilePressure: pressure,
                publicDistributionRisk: risk,
              })
            )
            expect(result.valid).toBe(true)
          }
        }
      }
    }
  })

  it('errors on invalid replicationCadence', () => {
    const result = validateConsumableReplicationDisposalRecord(
      baseRecord({ replicationCadence: 'invalid' as never })
    )

    expect(result.valid).toBe(false)
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: 'invalid_replication_cadence',
        severity: 'error',
      }),
    ])
  })

  it('errors on missing id and label', () => {
    const result = validateConsumableReplicationDisposalRecord({
      id: '  ',
      label: '',
      replicationCadence: 'on_use',
      disposalPolicy: 'none',
      stockpilePressure: 'none',
      publicDistributionRisk: 'none',
    })

    expect(result.valid).toBe(false)
    expect(result.issues.map((i) => i.code).sort()).toEqual(['missing_id', 'missing_label'])
  })

  it('errors on confidence outside 0..1', () => {
    const result = validateConsumableReplicationDisposalRecord(
      baseRecord({ confidence: 1.5 })
    )

    expect(result.valid).toBe(false)
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: 'invalid_confidence',
        severity: 'error',
      }),
    ])
  })

  it('produces byte-stable validation on repeated runs', () => {
    const record = baseRecord({ confidence: 0.75 })
    const first = JSON.stringify(validateConsumableReplicationDisposalRecord(record))
    const second = JSON.stringify(validateConsumableReplicationDisposalRecord(record))
    expect(first).toBe(second)
  })

  it('does not throw on untrusted payloads with missing fields', () => {
    const result = validateConsumableReplicationDisposalRecord(
      {} as ConsumableReplicationDisposalRecord
    )

    expect(result.valid).toBe(false)
    expect(result.issues.length).toBeGreaterThan(0)
  })
})
