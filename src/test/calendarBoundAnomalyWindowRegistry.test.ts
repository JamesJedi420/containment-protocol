import { describe, expect, it } from 'vitest'
import {
  CALENDAR_BOUND_ANOMALY_WINDOW_FIXTURES,
  lookupCalendarBoundAnomalyWindow,
  normalizeCalendarBoundAnomalyWindows,
  validateCalendarBoundAnomalyWindows,
  type CalendarBoundAnomalyWindow,
} from '../domain/calendarBoundAnomalyWindowRegistry'

describe('calendar-bound anomaly window registry (SPE-646 slice 1)', () => {
  it('accepts fixture windows and freezes them', () => {
    const result = validateCalendarBoundAnomalyWindows(CALENDAR_BOUND_ANOMALY_WINDOW_FIXTURES)
    expect(result.valid).toBe(true)
    expect(result.issues).toEqual([])

    const normalized = normalizeCalendarBoundAnomalyWindows(CALENDAR_BOUND_ANOMALY_WINDOW_FIXTURES)
    expect(normalized).not.toBeNull()
    expect(normalized![0].id).toBe('window:harvest-protection')
    expect(Object.isFrozen(normalized)).toBe(true)
    expect(Object.isFrozen(normalized![0])).toBe(true)
  })

  it('looks up a named activity-spike window deterministically', () => {
    const lookup = lookupCalendarBoundAnomalyWindow(
      CALENDAR_BOUND_ANOMALY_WINDOW_FIXTURES,
      'window:shadowless-eve'
    )
    expect(lookup.status).toBe('found')
    if (lookup.status === 'found') {
      expect(lookup.window.name).toBe('Shadowless Eve')
      expect(lookup.window.windowKind).toBe('activity_spike')
      expect(lookup.window.effectBundleIds).toContain('anomaly_activity_increase')
      expect(lookup.window.settlementPolicyShift).toContain('Restrict outer routes')
    }
  })

  it('fails closed on missing effect bundles', () => {
    const invalid: unknown[] = [
      {
        id: 'window:incomplete',
        name: 'Incomplete',
        windowKind: 'activity_spike',
        effectBundleIds: [],
        dateTokens: ['date:test'],
      },
    ]
    const result = validateCalendarBoundAnomalyWindows(invalid)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_effect_bundles')).toBe(true)
  })

  it('fails closed on unknown window kind and invalid date token', () => {
    const invalid: unknown[] = [
      {
        id: 'window:bad',
        name: 'Bad',
        windowKind: 'not-a-kind',
        effectBundleIds: ['anomaly_activity_increase'],
        dateTokens: ['invalid-date'],
      },
    ]
    const result = validateCalendarBoundAnomalyWindows(invalid)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'unknown_window_kind')).toBe(true)
    expect(result.issues.some((i) => i.code === 'invalid_date_token')).toBe(true)
  })

  it('detects duplicate window ids', () => {
    const dupes: CalendarBoundAnomalyWindow[] = [
      CALENDAR_BOUND_ANOMALY_WINDOW_FIXTURES[0],
      { ...CALENDAR_BOUND_ANOMALY_WINDOW_FIXTURES[0] },
    ]
    const result = validateCalendarBoundAnomalyWindows(dupes)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'duplicate_window_id')).toBe(true)
  })

  it('returns unknown and invalid statuses on lookup', () => {
    expect(lookupCalendarBoundAnomalyWindow([], 'window:missing').status).toBe('unknown_window_id')
    expect(lookupCalendarBoundAnomalyWindow([], 'bad-id').status).toBe('invalid_window_id')
  })
})
