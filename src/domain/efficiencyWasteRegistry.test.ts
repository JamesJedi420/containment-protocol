import { describe, expect, it } from 'vitest'
import {
  createEmptyEfficiencyWasteRegistry,
  upsertEfficiencyProfile,
  upsertEfficiencyReport,
  validateEfficiencyWasteRegistry,
  getWasteByCategory,
  isMultiCategoryReport,
  type EfficiencyMetricProfile,
  type EfficiencyReport,
} from './efficiencyWasteRegistry'

describe('efficiencyWasteRegistry (SPE-1247 slice 1)', () => {
  it('creates empty registry', () => {
    const registry = createEmptyEfficiencyWasteRegistry()
    expect(registry.schemaVersion).toBe('spe-1247.v1')
    expect(Object.keys(registry.profiles)).toHaveLength(0)
    expect(Object.keys(registry.reports)).toHaveLength(0)
    expect(validateEfficiencyWasteRegistry(registry)).toBeNull()
  })

  it('upserts multi-category profile and report distinguishing effectiveness vs efficiency', () => {
    let registry = createEmptyEfficiencyWasteRegistry()
    const profile: EfficiencyMetricProfile = {
      profileId: 'op-efficiency-v1',
      label: 'Operation efficiency',
      outputType: 'containment_stability',
      inputTypes: ['staff_hours', 'material', 'energy'],
      measurementWindow: 'incident',
      scope: 'local',
      confidence: 0.85,
    }
    registry = upsertEfficiencyProfile(registry, profile)

    const report: EfficiencyReport = {
      reportId: 'report-001',
      operationId: 'op-42',
      profileId: 'op-efficiency-v1',
      inputs: { staff_hours: 12, material: 5, energy: 8 },
      outputs: { containment_stability: 0.9 },
      waste: [
        { category: 'time', amount: 3, unit: 'hours', note: 'waiting' },
        { category: 'material', amount: 1, unit: 'units' },
        { category: 'attention', amount: 2, unit: 'focus' },
      ],
      effective: true,
      efficient: false,
    }
    registry = upsertEfficiencyReport(registry, report)

    expect(validateEfficiencyWasteRegistry(registry)).toBeNull()
    expect(isMultiCategoryReport(report)).toBe(true)
    expect(getWasteByCategory(report, 'time')).toBe(3)
    expect(getWasteByCategory(report, 'money')).toBe(0)
    expect(report.effective).toBe(true)
    expect(report.efficient).toBe(false)
  })

  it('rejects unknown waste category and missing profile', () => {
    let registry = createEmptyEfficiencyWasteRegistry()
    const badReport: EfficiencyReport = {
      reportId: 'bad',
      operationId: 'op',
      profileId: 'missing',
      inputs: {},
      outputs: {},
      waste: [{ category: 'unknown' as any, amount: 1, unit: 'x' }],
      effective: false,
      efficient: false,
    }
    registry = upsertEfficiencyReport(registry, badReport)
    const error = validateEfficiencyWasteRegistry(registry)
    expect(error).not.toBeNull()
    expect(error?.code).toBe('missing_profile')
  })

  it('rejects negative waste', () => {
    let registry = createEmptyEfficiencyWasteRegistry()
    const profile: EfficiencyMetricProfile = {
      profileId: 'p1',
      label: 'P',
      outputType: 'out',
      inputTypes: ['in'],
      measurementWindow: 'w',
      scope: 'local',
    }
    registry = upsertEfficiencyProfile(registry, profile)
    const report: EfficiencyReport = {
      reportId: 'r1',
      operationId: 'o',
      profileId: 'p1',
      inputs: { in: 1 },
      outputs: { out: 1 },
      waste: [{ category: 'time', amount: -1, unit: 'h' }],
      effective: true,
      efficient: true,
    }
    registry = upsertEfficiencyReport(registry, report)
    expect(validateEfficiencyWasteRegistry(registry)?.code).toBe('malformed')
  })
})
