/**
 * SPE-3030: pure incident causal dependency and partial-order registry (slice 1).
 *
 * Bounded event-to-event relationship states distinguishing temporal ordering
 * from causal claims. Pure, deterministic, no GameState, UI, or persistence.
 *
 * Non-goals: generic causal engine, chronology owner, policy inference,
 * clue convergence, communication/route simulation, or hidden truth exposure.
 */

export type IncidentEventId = string
export type IncidentId = string

export type TemporalRelation =
  | 'before'
  | 'after'
  | 'overlaps'
  | 'order_unresolved'

export type CausalRelation =
  | 'causes'
  | 'enables'
  | 'blocks'
  | 'independent'
  | 'none'

export type RelationConfidence =
  | 'rumor'
  | 'low'
  | 'medium'
  | 'high'
  | 'verified'

export interface IncidentEventRelation {
  id: string
  incidentId: IncidentId
  sourceEventId: IncidentEventId
  targetEventId: IncidentEventId
  temporal: TemporalRelation
  causal: CausalRelation
  confidence?: RelationConfidence
  provenanceRef?: string
  evidenceBasis?: string
  provisional?: boolean
  conflictingWith?: readonly string[]
}

export type RelationValidationIssueCode =
  | 'missing_id'
  | 'missing_incident'
  | 'missing_events'
  | 'self_relation'
  | 'impossible_causal_from_temporal'
  | 'overlap_implies_no_causation'
  | 'unresolved_order_with_strong_causal'
  | 'missing_confidence_on_provisional'

export interface RelationValidationIssue {
  code: RelationValidationIssueCode
  detail: string
  severity: 'error' | 'warning'
  relatedIds?: readonly string[]
}

export interface RelationValidationResult {
  valid: boolean
  issues: readonly RelationValidationIssue[]
}

const CAUSAL_THAT_REQUIRE_ORDER: ReadonlySet<CausalRelation> = new Set(['causes', 'enables', 'blocks'])

function pushIssue(issues: RelationValidationIssue[], issue: RelationValidationIssue) {
  issues.push(issue)
}

function sortIssues(issues: RelationValidationIssue[]) {
  return [...issues].sort((a, b) => a.code.localeCompare(b.code) || a.detail.localeCompare(b.detail))
}

export function validateIncidentEventRelation(
  relation: IncidentEventRelation
): RelationValidationResult {
  const issues: RelationValidationIssue[] = []
  const id = relation.id?.trim() ?? ''
  const incidentId = relation.incidentId?.trim() ?? ''
  const source = relation.sourceEventId?.trim() ?? ''
  const target = relation.targetEventId?.trim() ?? ''

  if (!id) {
    pushIssue(issues, { code: 'missing_id', severity: 'error', detail: 'Relation missing id.' })
  }
  if (!incidentId) {
    pushIssue(issues, { code: 'missing_incident', severity: 'error', detail: 'Relation missing incidentId.', relatedIds: id ? [id] : undefined })
  }
  if (!source || !target) {
    pushIssue(issues, { code: 'missing_events', severity: 'error', detail: 'Relation missing source or target event.', relatedIds: id ? [id] : undefined })
  }
  if (source && target && source === target) {
    pushIssue(issues, { code: 'self_relation', severity: 'error', detail: 'Self-relation not allowed.', relatedIds: [id, source] })
  }

  if (relation.temporal === 'order_unresolved' && CAUSAL_THAT_REQUIRE_ORDER.has(relation.causal) && relation.confidence === 'verified') {
    pushIssue(issues, {
      code: 'unresolved_order_with_strong_causal',
      severity: 'error',
      detail: 'Verified causal claim requires resolved order.',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (relation.temporal === 'overlaps' && CAUSAL_THAT_REQUIRE_ORDER.has(relation.causal)) {
    pushIssue(issues, {
      code: 'overlap_implies_no_causation',
      severity: 'warning',
      detail: 'Overlap alone does not imply causation; causal claim flagged.',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (relation.provisional && !relation.confidence) {
    pushIssue(issues, {
      code: 'missing_confidence_on_provisional',
      severity: 'warning',
      detail: 'Provisional causal claim lacks confidence.',
      relatedIds: id ? [id] : undefined,
    })
  }

  // Impossible: after cannot cause before in simple temporal sense without other evidence
  if (relation.temporal === 'after' && relation.causal === 'causes' && relation.confidence === 'verified') {
    pushIssue(issues, {
      code: 'impossible_causal_from_temporal',
      severity: 'error',
      detail: 'Verified causes claim incompatible with source after target.',
      relatedIds: id ? [id] : undefined,
    })
  }

  return { valid: issues.every((i) => i.severity !== 'error'), issues: sortIssues(issues) }
}

export function validateIncidentEventRelations(
  relations: readonly IncidentEventRelation[]
): RelationValidationResult {
  const allIssues: RelationValidationIssue[] = []
  for (const rel of relations) {
    const result = validateIncidentEventRelation(rel)
    allIssues.push(...result.issues)
  }
  return { valid: allIssues.every((i) => i.severity !== 'error'), issues: sortIssues(allIssues) }
}

export function projectRelationDebug(relation: IncidentEventRelation) {
  return {
    id: relation.id,
    temporal: relation.temporal,
    causal: relation.causal,
    confidence: relation.confidence ?? 'none',
    provisional: relation.provisional ?? false,
    evidence: relation.evidenceBasis ?? 'unspecified',
  }
}
