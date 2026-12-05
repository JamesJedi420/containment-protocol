import { describe, expect, it } from 'vitest'
import {
  evaluateDrift,
  validateMonitoringBaselineRecord,
  projectBaselineDrift,
  type MonitoringBaselineRecord,
  type ObservationReading,
} from './monitoringBaselineDriftRegistry'

describe('monitoringBaselineDriftRegistry', () => {
  const stableBaseline: MonitoringBaselineRecord = {
    id: 'baseline-temp-sensor-01',
    label: 'Primary containment temperature',
    targetRef: 'facility:containment-a',
    channelRef: 'sensor:temp-01',
    baselineValue: 22.5,
    unit: 'C',
    establishedAtWindow: 100,
    freshness: 'current',
    calibrationTrust: 'trusted',
    history: [],
  }

  it('validates a well-formed baseline as valid', () => {
    const result = validateMonitoringBaselineRecord(stableBaseline)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects a baseline with missing id', () => {
    const bad = { ...stableBaseline, id: '   ' }
    const result = validateMonitoringBaselineRecord(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_id')).toBe(true)
  })

  it('keeps a reading within baseline when deviation is small', () => {
    const reading: ObservationReading = {
      targetRef: 'facility:containment-a',
      channelRef: 'sensor:temp-01',
      value: 22.7,
      observationWindow: 101,
    }
    const evalResult = evaluateDrift(stableBaseline, reading)
    expect(evalResult.band).toBe('within_baseline')
    expect(evalResult.requiresRecalibration).toBe(false)
  })

  it('escalates to material drift on repeated deviations', () => {
    const reading: ObservationReading = {
      targetRef: 'facility:containment-a',
      channelRef: 'sensor:temp-01',
      value: 23.0,
      observationWindow: 102,
    }
    const evalResult = evaluateDrift(stableBaseline, reading, 3)
    expect(evalResult.band).toBe('material_drift')
    expect(evalResult.reasonCode).toBe('repeated_deviation')
  })

  it('attributes a large deviation to a known confounder without changing band', () => {
    const reading: ObservationReading = {
      targetRef: 'facility:containment-a',
      channelRef: 'sensor:temp-01',
      value: 30.0,
      observationWindow: 103,
      confounderAttribution: 'environmental',
    }
    const evalResult = evaluateDrift(stableBaseline, reading)
    expect(evalResult.band).toBe('within_baseline')
    expect(evalResult.reasonCode).toBe('confounder_environmental')
    expect(evalResult.confounderAttribution).toBe('environmental')
  })

  it('marks a stale baseline distinctly even when the reading is close', () => {
    const stale: MonitoringBaselineRecord = {
      ...stableBaseline,
      freshness: 'stale',
    }
    const reading: ObservationReading = {
      targetRef: 'facility:containment-a',
      channelRef: 'sensor:temp-01',
      value: 22.5,
      observationWindow: 120,
    }
    const evalResult = evaluateDrift(stale, reading)
    expect(evalResult.band).toBe('baseline_stale')
    expect(evalResult.isStale).toBe(true)
    expect(evalResult.requiresRecalibration).toBe(true)
  })

  it('invalidates the baseline when calibration is untrusted', () => {
    const untrusted: MonitoringBaselineRecord = {
      ...stableBaseline,
      calibrationTrust: 'untrusted',
    }
    const reading: ObservationReading = {
      targetRef: 'facility:containment-a',
      channelRef: 'sensor:temp-01',
      value: 22.5,
      observationWindow: 101,
    }
    const evalResult = evaluateDrift(untrusted, reading)
    expect(evalResult.band).toBe('baseline_invalid')
    expect(evalResult.reasonCode).toBe('calibration_untrusted')
    expect(evalResult.isInvalid).toBe(true)
  })

  it('projects a stable summary for downstream consumers', () => {
    const reading: ObservationReading = {
      targetRef: 'facility:containment-a',
      channelRef: 'sensor:temp-01',
      value: 40.0,
      observationWindow: 101,
    }
    const evalResult = evaluateDrift(stableBaseline, reading)
    const projection = projectBaselineDrift(stableBaseline, evalResult)
    expect(projection.band).toBe('critical_departure')
    expect(projection.reasonCode).toBe('critical_departure')
    expect(projection.requiresRecalibration).toBe(true)
    expect(projection.historyCount).toBe(0)
  })
})
