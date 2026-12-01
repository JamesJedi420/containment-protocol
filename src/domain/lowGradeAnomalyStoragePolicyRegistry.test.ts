import { describe, expect, it } from 'vitest'
import {
  validateLowGradeAnomalyStoragePolicyRecord,
  projectLowGradeAnomalyStoragePolicy,
  type LowGradeAnomalyStoragePolicyRecord,
} from './lowGradeAnomalyStoragePolicyRegistry'

const validRecord: LowGradeAnomalyStoragePolicyRecord = {
  id: 'lgasp-001',
  label: 'Mundane-looking trinket with low effect',
  itemRef: 'item-opaque-42',
  severityBand: 'low',
  relevanceBand: 'low',
  mundaneAppearance: true,
  requiresRegistryEntry: true,
  requiresAccessControl: true,
  baseStorageTier: 'controlled_locker',
  escalationTrigger: 'none',
}

describe('lowGradeAnomalyStoragePolicyRegistry', () => {
  it('accepts a valid low-grade record with mundane appearance', () => {
    const result = validateLowGradeAnomalyStoragePolicyRecord(validRecord)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects mundane appearance that bypasses access control', () => {
    const bad = { ...validRecord, requiresAccessControl: false }
    const result = validateLowGradeAnomalyStoragePolicyRecord(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'mundane_bypasses_control')).toBe(true)
  })

  it('rejects low severity without registry entry', () => {
    const bad = { ...validRecord, requiresRegistryEntry: false }
    const result = validateLowGradeAnomalyStoragePolicyRecord(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'low_severity_missing_registry')).toBe(true)
  })

  it('requires escalated tier when trigger is present', () => {
    const bad = { ...validRecord, escalationTrigger: 'misuse' as const }
    const result = validateLowGradeAnomalyStoragePolicyRecord(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'escalation_without_tier')).toBe(true)
  })

  it('projects effective tier with escalation', () => {
    const withEsc = {
      ...validRecord,
      escalationTrigger: 'hidden_lethality' as const,
      escalatedStorageTier: 'escalated_containment' as const,
    }
    const proj = projectLowGradeAnomalyStoragePolicy(withEsc)
    expect(proj.escalationApplied).toBe(true)
    expect(proj.effectiveStorageTier).toBe('escalated_containment')
  })

  it('rejects franchise tokens', () => {
    const bad = { ...validRecord, id: 'scp-999' }
    const result = validateLowGradeAnomalyStoragePolicyRecord(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'franchise_token_in_id')).toBe(true)
  })
})
