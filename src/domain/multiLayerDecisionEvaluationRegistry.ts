/**
 * SPE-1338 slice 1: multi-layer decision evaluation registry.
 *
 * Pure deterministic schema + validator for evaluating choices across immediate action,
 * intent/motive, and historical pattern layers. Supports ambiguity when layers disagree.
 * No full evaluation engine, GameState persistence, or downstream wiring here.
 */

export type DecisionLayer = 'action' | 'intent' | 'history'

export const DECISION_LAYERS: readonly DecisionLayer[] = ['action', 'intent', 'history'] as const

export type EvaluationOutcome =
  | 'aligned'
  | 'divergent'
  | 'ambiguous'
  | 'blocked'

export const EVALUATION_OUTCOMES: readonly EvaluationOutcome[] = [
  'aligned',
  'divergent',
  'ambiguous',
  'blocked',
] as const

export interface DecisionLayerAssessment {
  readonly layer: DecisionLayer
  readonly outcome: EvaluationOutcome
  readonly confidence?: number
  readonly notes?: string
}

export interface MultiLayerDecisionEvaluationRecord {
  readonly id: string
  readonly label: string
  readonly summary?: string
  readonly actionAssessment: DecisionLayerAssessment
  readonly intentAssessment: DecisionLayerAssessment
  readonly historyAssessment: DecisionLayerAssessment
  readonly overallOutcome: EvaluationOutcome
  readonly ambiguityReason?: string
}

export type MultiLayerDecisionEvaluationValidationCode =
  | 'missing_id'
  | 'missing_label'
  | 'invalid_action_layer'
  | 'invalid_intent_layer'
  | 'invalid_history_layer'
  | 'invalid_overall_outcome'
  | 'layer_mismatch'
  | 'invalid_confidence'

export interface MultiLayerDecisionEvaluationValidationIssue {
  readonly code: MultiLayerDecisionEvaluationValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
  readonly relatedIds?: readonly string[]
}

export interface MultiLayerDecisionEvaluationValidationResult {
  readonly valid: boolean
  readonly issues: readonly MultiLayerDecisionEvaluationValidationIssue[]
}

const EVALUATION_OUTCOME_SET = new Set<string>(EVALUATION_OUTCOMES)
const DECISION_LAYER_SET = new Set<string>(DECISION_LAYERS)

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isValidUnitScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
}

function freezeValidationResult(
  issues: MultiLayerDecisionEvaluationValidationIssue[]
): MultiLayerDecisionEvaluationValidationResult {
  const sortedIssues = [...issues].sort((left, right) => left.code.localeCompare(right.code))
  const hasError = sortedIssues.some((issue) => issue.severity === 'error')

  return Object.freeze({
    valid: !hasError,
    issues: Object.freeze(sortedIssues),
  })
}

function validateLayerAssessment(
  assessment: DecisionLayerAssessment,
  expectedLayer: DecisionLayer,
  codePrefix: string
): MultiLayerDecisionEvaluationValidationIssue | null {
  if (assessment.layer !== expectedLayer || !DECISION_LAYER_SET.has(assessment.layer)) {
    return {
      code: `${codePrefix}_layer` as MultiLayerDecisionEvaluationValidationCode,
      severity: 'error',
      detail: `Assessment layer must be ${expectedLayer}.`,
    }
  }

  if (!EVALUATION_OUTCOME_SET.has(assessment.outcome)) {
    return {
      code: `${codePrefix}_outcome` as MultiLayerDecisionEvaluationValidationCode,
      severity: 'error',
      detail: `Invalid outcome for ${expectedLayer} layer.`,
    }
  }

  if (assessment.confidence !== undefined && !isValidUnitScore(assessment.confidence)) {
    return {
      code: 'invalid_confidence',
      severity: 'error',
      detail: `Invalid confidence for ${expectedLayer} layer.`,
    }
  }

  return null
}

export function validateMultiLayerDecisionEvaluationRecord(
  record: MultiLayerDecisionEvaluationRecord
): MultiLayerDecisionEvaluationValidationResult {
  const issues: MultiLayerDecisionEvaluationValidationIssue[] = []
  const id = normalizeToken(record.id)
  const label = normalizeToken(record.label)

  if (!id) {
    issues.push({
      code: 'missing_id',
      severity: 'error',
      detail: 'Decision evaluation record is missing id.',
    })
  }

  if (!label) {
    issues.push({
      code: 'missing_label',
      severity: 'error',
      detail: `Decision evaluation record ${id || '(unknown)'} is missing label.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  const actionIssue = validateLayerAssessment(record.actionAssessment, 'action', 'invalid_action')
  if (actionIssue) issues.push(actionIssue)

  const intentIssue = validateLayerAssessment(record.intentAssessment, 'intent', 'invalid_intent')
  if (intentIssue) issues.push(intentIssue)

  const historyIssue = validateLayerAssessment(record.historyAssessment, 'history', 'invalid_history')
  if (historyIssue) issues.push(historyIssue)

  if (!EVALUATION_OUTCOME_SET.has(record.overallOutcome)) {
    issues.push({
      code: 'invalid_overall_outcome',
      severity: 'error',
      detail: `Decision evaluation record ${id || '(unknown)'} has invalid overallOutcome.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  // Ambiguity check: if layers disagree and overall is not ambiguous, flag
  const outcomes = [
    record.actionAssessment.outcome,
    record.intentAssessment.outcome,
    record.historyAssessment.outcome,
  ]
  const uniqueOutcomes = new Set(outcomes)
  if (uniqueOutcomes.size > 1 && record.overallOutcome !== 'ambiguous') {
    issues.push({
      code: 'layer_mismatch',
      severity: 'warning',
      detail: `Layer outcomes disagree but overallOutcome is not ambiguous for ${id || '(unknown)'}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  return freezeValidationResult(issues)
}

export function projectMultiLayerDecisionEvaluation(
  record: MultiLayerDecisionEvaluationRecord
): Readonly<{
  recordId: string
  label: string
  overallOutcome: EvaluationOutcome
  layerOutcomes: Record<DecisionLayer, EvaluationOutcome>
  hasAmbiguity: boolean
}> {
  const layerOutcomes: Record<DecisionLayer, EvaluationOutcome> = {
    action: record.actionAssessment.outcome,
    intent: record.intentAssessment.outcome,
    history: record.historyAssessment.outcome,
  }

  const unique = new Set(Object.values(layerOutcomes))
  const hasAmbiguity = unique.size > 1 || record.overallOutcome === 'ambiguous'

  return Object.freeze({
    recordId: record.id,
    label: record.label,
    overallOutcome: record.overallOutcome,
    layerOutcomes,
    hasAmbiguity,
  })
}
