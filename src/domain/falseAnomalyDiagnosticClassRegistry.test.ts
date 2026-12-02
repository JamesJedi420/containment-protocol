import { describe, expect, it } from 'vitest'
import {
  createFalseAnomalyDiagnosticClassRegistry,
  lookupFalseAnomalyByApparentClass,
  validateFalseAnomalyDiagnosticClass,
  type FalseAnomalyDiagnosticClassEntry,
} from './falseAnomalyDiagnosticClassRegistry'

const validEntry: FalseAnomalyDiagnosticClassEntry = {
  id: 'fa-001',
  label: 'Staged lycanthropy presentation',
  apparentAnomalyClass: 'lycanthropy',
  category: 'staged_deception',
  status: 'suspected_false',
  evidenceNotes: ['Witness reports conflict with medical findings'],
  socialConsequenceCodes: ['panic_exclusion'],
  recategorizationTriggers: ['definitive lab negative'],
}

describe('falseAnomalyDiagnosticClassRegistry', () => {
  it('validates a well-formed entry', () => {
    const result = validateFalseAnomalyDiagnosticClass(validEntry)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects missing id', () => {
    const bad = { ...validEntry, id: '' }
    const result = validateFalseAnomalyDiagnosticClass(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'missing_id')).toBe(true)
  })

  it('creates registry and looks up by apparent class', () => {
    const registry = createFalseAnomalyDiagnosticClassRegistry([validEntry])
    expect(registry.size).toBe(1)
    const matches = lookupFalseAnomalyByApparentClass(registry, 'lycanthropy')
    expect(matches).toHaveLength(1)
    expect(matches[0].id).toBe('fa-001')
  })

  it('throws on duplicate ids', () => {
    expect(() => createFalseAnomalyDiagnosticClassRegistry([validEntry, validEntry])).toThrow(/Duplicate/)
  })

  it('throws on invalid entry', () => {
    const bad = { ...validEntry, category: 'not_a_category' as never }
    expect(() => createFalseAnomalyDiagnosticClassRegistry([bad])).toThrow(/Invalid/)
  })
})
