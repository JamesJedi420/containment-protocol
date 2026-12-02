import { describe, expect, it } from 'vitest'
import {
  validateEfficiencyMetricRecord,
  validateWasteLedgerRecord,
  projectEfficiencyMetric,
  type EfficiencyMetricRecord,
  type WasteLedgerRecord,
} from '../domain/efficiencyMetricsWasteLedgerRegistry'

describe('efficiencyMetricsWasteLedgerRegistry', () => {
  const validMetric: EfficiencyMetricRecord = {
    id: 'em-001',
    label: 'Incident containment efficiency',
    outputType: 'containment_stability',
    inputTypes: ['staff_hours', 'material'],
    measurementWindow: 'week',
    scope: 'local',
    confidence: 75,
    effectiveness: 'full',
  }

  it('validates a multi-input efficiency metric', () => {
    const result = validateEfficiencyMetricRecord(validMetric)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects empty input types', () => {
    const bad = { ...validMetric, inputTypes: [] }
    const result = validateEfficiencyMetricRecord(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'empty_input_types')).toBe(true)
  })

  it('validates waste ledger with category', () => {
    const waste: WasteLedgerRecord = {
      id: 'wl-001',
      metricRef: 'em-001',
      category: 'labor',
      quantity: 12,
      unit: 'hours',
      hiddenSocialCost: true,
    }
    const result = validateWasteLedgerRecord(waste)
    expect(result.valid).toBe(true)
  })

  it('projects multi-input flag', () => {
    const proj = projectEfficiencyMetric(validMetric)
    expect(proj.hasMultipleInputs).toBe(true)
    expect(proj.effectiveness).toBe('full')
  })

  it('rejects franchise tokens', () => {
    const bad = { ...validMetric, id: 'scp-em-001' }
    const result = validateEfficiencyMetricRecord(bad)
    expect(result.valid).toBe(false)
  })
})
