/**
 * SPE-2161 slice 1: persistent adversary-learning ledger registry.
 *
 * Pure deterministic registry for bounded adversary knowledge retained across incidents
 * and world turns. Does not implement GameState persistence or SPE-1050 scheduling.
 */

export type AdversaryLearningEntryId = string

export type ObservationPath =
  | 'explicit_disclosure'
  | 'reciprocal_inquiry'
  | 'witnessed_behavior'
  | 'exposed_countermeasure'
  | 'incident_outcome'

export const OBSERVATION_PATHS: readonly ObservationPath[] = [
  'explicit_disclosure',
  'reciprocal_inquiry',
  'witnessed_behavior',
  'exposed_countermeasure',
  'incident_outcome',
] as const

export type LearningState = 'active' | 'reinforced' | 'superseded' | 'contradicted'

export const LEARNING_STATES: readonly LearningState[] = [
  'active',
  'reinforced',
  'superseded',
  'contradicted',
] as const

export interface AdversaryLearningEntry {
  readonly id: AdversaryLearningEntryId
  readonly adversaryRef: string
  readonly sourceIncidentRef: string
  readonly observedActionRef: string
  readonly learnedCountermeasureRef?: string
  readonly observationPath: ObservationPath
  readonly confidence: number
  readonly creationTurn: number
  readonly learningState: LearningState
  readonly supersedesId?: AdversaryLearningEntryId
  readonly reinforcementCount?: number
  readonly summary?: string
}

export type AdversaryLearningValidationCode =
  | 'missing_id'
  | 'missing_adversary_ref'
  | 'missing_source_incident_ref'
  | 'missing_observed_action_ref'
  | 'invalid_observation_path'
  | 'invalid_learning_state'
  | 'invalid_confidence'
  | 'invalid_creation_turn'
  | 'invalid_reinforcement_count'
  | 'superseded_without_supersedes_id'
  | 'franchise_token_in_field'
  | 'omniscient_observation_path'

export interface AdversaryLearningValidationIssue {
  readonly code: AdversaryLearningValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
  readonly relatedIds?: readonly string[]
}

export interface AdversaryLearningValidationResult {
  readonly valid: boolean
  readonly issues: readonly AdversaryLearningValidationIssue[]
}

const OBSERVATION_PATH_SET = new Set<string>(OBSERVATION_PATHS)
const LEARNING_STATE_SET = new Set<string>(LEARNING_STATES)

const FRANCHISE_TOKEN_PATTERN =
  /\b(scp|mtf|foundation|goc|chaos insurgency)(?!\w)/i

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isValidUnitScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value === Math.trunc(value)
}

function pushIssue(
  issues: AdversaryLearningValidationIssue[],
  issue: AdversaryLearningValidationIssue
) {
  issues.push(issue)
}

function sortIssues(issues: AdversaryLearningValidationIssue[]) {
  return [...issues].sort((a, b) => a.code.localeCompare(b.code) || a.detail.localeCompare(b.detail))
}

function freezeResult(issues: AdversaryLearningValidationIssue[]): AdversaryLearningValidationResult {
  const sorted = sortIssues(issues)
  const hasError = sorted.some((i) => i.severity === 'error')
  return Object.freeze({
    valid: !hasError,
    issues: Object.freeze(sorted.map((i) => Object.freeze({ ...i }))),
  })
}

export function isObservationPath(value: unknown): value is ObservationPath {
  return typeof value === 'string' && OBSERVATION_PATH_SET.has(value)
}

export function isLearningState(value: unknown): value is LearningState {
  return typeof value === 'string' && LEARNING_STATE_SET.has(value)
}

export function validateAdversaryLearningEntry(
  entry: AdversaryLearningEntry
): AdversaryLearningValidationResult {
  const issues: AdversaryLearningValidationIssue[] = []
  const id = normalizeToken(entry.id)
  const adversaryRef = normalizeToken(entry.adversaryRef)
  const sourceIncidentRef = normalizeToken(entry.sourceIncidentRef)
  const observedActionRef = normalizeToken(entry.observedActionRef)

  if (!id) {
    pushIssue(issues, { code: 'missing_id', severity: 'error', detail: 'Adversary learning entry missing id.' })
  }
  if (!adversaryRef) {
    pushIssue(issues, {
      code: 'missing_adversary_ref',
      severity: 'error',
      detail: 'Adversary learning entry missing adversaryRef.',
      relatedIds: id ? [id] : undefined,
    })
  }
  if (!sourceIncidentRef) {
    pushIssue(issues, {
      code: 'missing_source_incident_ref',
      severity: 'error',
      detail: 'Adversary learning entry missing sourceIncidentRef.',
      relatedIds: id ? [id] : undefined,
    })
  }
  if (!observedActionRef) {
    pushIssue(issues, {
      code: 'missing_observed_action_ref',
      severity: 'error',
      detail: 'Adversary learning entry missing observedActionRef.',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isObservationPath(entry.observationPath)) {
    pushIssue(issues, {
      code: 'invalid_observation_path',
      severity: 'error',
      detail: `Invalid observationPath ${String(entry.observationPath)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isLearningState(entry.learningState)) {
    pushIssue(issues, {
      code: 'invalid_learning_state',
      severity: 'error',
      detail: `Invalid learningState ${String(entry.learningState)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isValidUnitScore(entry.confidence)) {
    pushIssue(issues, {
      code: 'invalid_confidence',
      severity: 'error',
      detail: 'Confidence must be a finite number in [0, 1].',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isNonNegativeInteger(entry.creationTurn)) {
    pushIssue(issues, {
      code: 'invalid_creation_turn',
      severity: 'error',
      detail: 'creationTurn must be a non-negative integer.',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (entry.reinforcementCount !== undefined && !isNonNegativeInteger(entry.reinforcementCount)) {
    pushIssue(issues, {
      code: 'invalid_reinforcement_count',
      severity: 'error',
      detail: 'reinforcementCount must be a non-negative integer if present.',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (entry.learningState === 'superseded' && !normalizeToken(entry.supersedesId)) {
    pushIssue(issues, {
      code: 'superseded_without_supersedes_id',
      severity: 'warning',
      detail: 'superseded state without supersedesId loses trace history.',
      relatedIds: id ? [id] : undefined,
    })
  }

  // Observation-path gating: reject omniscient (no path)
  if (entry.observationPath === undefined || !isObservationPath(entry.observationPath)) {
    pushIssue(issues, {
      code: 'omniscient_observation_path',
      severity: 'error',
      detail: 'Learning requires a valid observation or disclosure path; omniscient access is forbidden.',
      relatedIds: id ? [id] : undefined,
    })
  }

  for (const field of [id, adversaryRef, sourceIncidentRef, observedActionRef, entry.summary || '']) {
    if (FRANCHISE_TOKEN_PATTERN.test(normalizeToken(field))) {
      pushIssue(issues, {
        code: 'franchise_token_in_field',
        severity: 'error',
        detail: 'Franchise or source-literal token detected.',
        relatedIds: id ? [id] : undefined,
      })
      break
    }
  }

  return freezeResult(issues)
}

export function normalizeAdversaryLearningEntry(
  entry: AdversaryLearningEntry
): AdversaryLearningEntry {
  return Object.freeze({
    ...entry,
    id: normalizeToken(entry.id),
    adversaryRef: normalizeToken(entry.adversaryRef),
    sourceIncidentRef: normalizeToken(entry.sourceIncidentRef),
    observedActionRef: normalizeToken(entry.observedActionRef),
    learnedCountermeasureRef: entry.learnedCountermeasureRef
      ? normalizeToken(entry.learnedCountermeasureRef)
      : undefined,
    supersedesId: entry.supersedesId ? normalizeToken(entry.supersedesId) : undefined,
    summary: entry.summary ? normalizeToken(entry.summary) : undefined,
    reinforcementCount: entry.reinforcementCount ?? 0,
  })
}

export function reinforceAdversaryLearningEntry(
  entry: AdversaryLearningEntry,
  additionalConfidence: number = 0.1
): AdversaryLearningEntry {
  const base = normalizeAdversaryLearningEntry(entry)
  const newConfidence = Math.min(1, (base.confidence || 0) + additionalConfidence)
  const count = (base.reinforcementCount || 0) + 1
  return Object.freeze({
    ...base,
    confidence: Math.round(newConfidence * 1000) / 1000,
    reinforcementCount: count,
    learningState: 'reinforced' as const,
  })
}

export function supersedeAdversaryLearningEntry(
  prior: AdversaryLearningEntry,
  successor: AdversaryLearningEntry
): { prior: AdversaryLearningEntry; successor: AdversaryLearningEntry } {
  const priorNorm = normalizeAdversaryLearningEntry(prior)
  const successorNorm = normalizeAdversaryLearningEntry({
    ...successor,
    supersedesId: priorNorm.id,
    learningState: 'superseded',
  })
  const updatedPrior = Object.freeze({
    ...priorNorm,
    learningState: 'superseded' as const,
  })
  return { prior: updatedPrior, successor: successorNorm }
}

export interface Spe1050ConsumptionInput {
  readonly relevantLearningEntries: readonly AdversaryLearningEntry[]
  readonly preferredActionBias?: string
}

export function projectSpe1050ActionBias(
  entries: readonly AdversaryLearningEntry[]
): Spe1050ConsumptionInput {
  const active = entries.filter(
    (e) => e.learningState === 'active' || e.learningState === 'reinforced'
  )
  const bias = active.length > 0 ? 'countermeasure_aware' : 'baseline'
  return Object.freeze({
    relevantLearningEntries: Object.freeze([...active]),
    preferredActionBias: bias,
  })
}
