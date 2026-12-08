/**
 * SPE-852 slice 1 tests: response summary export schema validation.
 */

import { describe, expect, it } from 'vitest'
import {
  isValidResponseSummaryExport,
  validateResponseSummaryExport,
  type ResponseSummaryExport,
} from './responseSummaryExportSchema'

describe('responseSummaryExportSchema', () => {
  const validRecord: ResponseSummaryExport = {
    id: 'rse-001',
    planRef: 'plan-alpha',
    generatedWeek: 12,
    executionPhase: 'in_progress',
    completedActions: [
      { id: 'a1', label: 'Secure perimeter', status: 'completed' },
    ],
    unfinishedActions: [
      { id: 'a2', label: 'Interrogate subject', status: 'unfinished' },
    ],
    keyPartners: [{ partnerId: 'p1', role: 'local liaison' }],
    authoritiesUsed: [{ authorityRef: 'auth-clearance-2', scope: 'site access', exercised: true }],
    majorChallenges: [
      {
        id: 'c1',
        description: 'Delayed supply',
        severity: 'medium',
        status: 'open',
      },
    ],
    operationalDelta: 'Perimeter secured; subject interrogation pending',
  }

  it('accepts a valid in-progress summary with completed and unfinished actions', () => {
    expect(isValidResponseSummaryExport(validRecord)).toBe(true)
    expect(validateResponseSummaryExport(validRecord)).toEqual([])
  })

  it('rejects missing id', () => {
    const invalid = { ...validRecord, id: '' }
    const errors = validateResponseSummaryExport(invalid)
    expect(errors.some((e) => e.code === 'MISSING_ID')).toBe(true)
  })

  it('rejects invalid execution phase', () => {
    const invalid = { ...validRecord, executionPhase: 'unknown' as any }
    const errors = validateResponseSummaryExport(invalid)
    expect(errors.some((e) => e.code === 'INVALID_PHASE')).toBe(true)
  })

  it('rejects negative week', () => {
    const invalid = { ...validRecord, generatedWeek: -1 }
    const errors = validateResponseSummaryExport(invalid)
    expect(errors.some((e) => e.code === 'INVALID_WEEK')).toBe(true)
  })

  it('covers partner, authority, and challenge fields in one record', () => {
    expect(validRecord.keyPartners.length).toBeGreaterThan(0)
    expect(validRecord.authoritiesUsed.length).toBeGreaterThan(0)
    expect(validRecord.majorChallenges.length).toBeGreaterThan(0)
    expect(isValidResponseSummaryExport(validRecord)).toBe(true)
  })
})
