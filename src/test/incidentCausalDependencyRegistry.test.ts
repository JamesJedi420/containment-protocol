import { describe, expect, it } from 'vitest'
import {
  validateIncidentEventRelation,
  validateIncidentEventRelations,
  projectRelationDebug,
  type IncidentEventRelation,
} from '../domain/incidentCausalDependencyRegistry'

describe('incidentCausalDependencyRegistry (SPE-3030 slice 1)', () => {
  const base: IncidentEventRelation = {
    id: 'rel-1',
    incidentId: 'inc-1',
    sourceEventId: 'evt-a',
    targetEventId: 'evt-b',
    temporal: 'before',
    causal: 'none',
  }

  it('accepts chronological order without causal claim', () => {
    const result = validateIncidentEventRelation(base)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('accepts explicit causal distinct from order', () => {
    const rel: IncidentEventRelation = { ...base, id: 'rel-2', causal: 'enables', confidence: 'medium' }
    const result = validateIncidentEventRelation(rel)
    expect(result.valid).toBe(true)
  })

  it('preserves order_unresolved', () => {
    const rel: IncidentEventRelation = { ...base, id: 'rel-3', temporal: 'order_unresolved', causal: 'none' }
    const result = validateIncidentEventRelation(rel)
    expect(result.valid).toBe(true)
  })

  it('flags overlap with causal claim', () => {
    const rel: IncidentEventRelation = { ...base, id: 'rel-4', temporal: 'overlaps', causal: 'causes' }
    const result = validateIncidentEventRelation(rel)
    expect(result.issues.some((i) => i.code === 'overlap_implies_no_causation')).toBe(true)
  })

  it('rejects verified causes when source is after target', () => {
    const rel: IncidentEventRelation = {
      ...base,
      id: 'rel-5',
      temporal: 'after',
      causal: 'causes',
      confidence: 'verified',
    }
    const result = validateIncidentEventRelation(rel)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'impossible_causal_from_temporal')).toBe(true)
  })

  it('rejects verified causal on unresolved order', () => {
    const rel: IncidentEventRelation = {
      ...base,
      id: 'rel-6',
      temporal: 'order_unresolved',
      causal: 'causes',
      confidence: 'verified',
    }
    const result = validateIncidentEventRelation(rel)
    expect(result.valid).toBe(false)
  })

  it('warns on provisional without confidence', () => {
    const rel: IncidentEventRelation = { ...base, id: 'rel-7', causal: 'enables', provisional: true }
    const result = validateIncidentEventRelation(rel)
    expect(result.issues.some((i) => i.code === 'missing_confidence_on_provisional')).toBe(true)
  })

  it('rejects self-relation and missing fields', () => {
    const bad: IncidentEventRelation = { ...base, id: '', sourceEventId: 'evt-a', targetEventId: 'evt-a' }
    const result = validateIncidentEventRelation(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.length).toBeGreaterThan(0)
  })

  it('batch validation is deterministic', () => {
    const rels = [base, { ...base, id: 'rel-x', temporal: 'overlaps' as const, causal: 'causes' as const }]
    const a = validateIncidentEventRelations(rels)
    const b = validateIncidentEventRelations(rels)
    expect(a).toEqual(b)
  })

  it('projects debug without leaking hidden truth', () => {
    const proj = projectRelationDebug({ ...base, evidenceBasis: 'timestamp only' })
    expect(proj.causal).toBe('none')
    expect(proj.evidence).toBe('timestamp only')
  })
})
