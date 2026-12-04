/**
 * SPE-1121 slice 1 anchor: actor autonomy packet registry.
 *
 * Pure deterministic schema + projection for shared autonomy/choice-capacity records.
 * No decision engine, GameState persistence, or parallel autonomy model here.
 */

export type ActorAutonomyPacketId = string

export type ChoiceCapacity = 'full' | 'limited' | 'impaired' | 'none'
export type CoercionState = 'none' | 'pressure' | 'compulsion' | 'external'
export type ConfidenceBand = 'high' | 'medium' | 'low' | 'contested'
export type PlanningCapability = 'intact' | 'reduced' | 'impaired' | 'absent'

export const CHOICE_CAPACITIES: readonly ChoiceCapacity[] = ['full', 'limited', 'impaired', 'none'] as const
export const COERCION_STATES: readonly CoercionState[] = ['none', 'pressure', 'compulsion', 'external'] as const
export const CONFIDENCE_BANDS: readonly ConfidenceBand[] = ['high', 'medium', 'low', 'contested'] as const
export const PLANNING_CAPABILITIES: readonly PlanningCapability[] = ['intact', 'reduced', 'impaired', 'absent'] as const

export interface ActorAutonomyPacketRecord {
  readonly id: ActorAutonomyPacketId
  readonly actorRef: string
  readonly label: string
  readonly choiceCapacity: ChoiceCapacity
  readonly perceivedOptions: readonly string[]
  readonly blockedOptions: readonly string[]
  readonly coercionState: CoercionState
  readonly reasonResponsiveness: boolean
  readonly actionOriginConfidence: ConfidenceBand
  readonly planningCapability: PlanningCapability
  readonly controlCondition: 'present' | 'absent' | 'contested'
  readonly epistemicCondition: 'present' | 'absent' | 'contested'
  readonly responsibilityAttribution: 'individual' | 'collective' | 'none' | 'contested'
  readonly summary?: string
}

export type ActorAutonomyPacketValidationCode =
  | 'missing_id'
  | 'missing_actor_ref'
  | 'missing_label'
  | 'invalid_choice_capacity'
  | 'invalid_coercion_state'
  | 'invalid_confidence'
  | 'invalid_planning'
  | 'invalid_control'
  | 'invalid_epistemic'
  | 'invalid_responsibility'

export interface ActorAutonomyPacketValidationIssue {
  readonly code: ActorAutonomyPacketValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
  readonly relatedIds?: readonly string[]
}

export interface ActorAutonomyPacketValidationResult {
  readonly valid: boolean
  readonly issues: readonly ActorAutonomyPacketValidationIssue[]
}

export interface ActorAutonomyPacketProjection {
  readonly recordId: ActorAutonomyPacketId
  readonly actorRef: string
  readonly label: string
  readonly choiceCapacity: ChoiceCapacity
  readonly coercionState: CoercionState
  readonly actionOriginConfidence: ConfidenceBand
  readonly planningCapability: PlanningCapability
  readonly distinguishesAvailableFromVoluntary: boolean
  readonly hasBoundedConfidence: boolean
  readonly controlVsEpistemicDivergence: boolean
}

const CHOICE_CAPACITY_SET = new Set<string>(CHOICE_CAPACITIES)
const COERCION_STATE_SET = new Set<string>(COERCION_STATES)
const CONFIDENCE_BAND_SET = new Set<string>(CONFIDENCE_BANDS)
const PLANNING_CAPABILITY_SET = new Set<string>(PLANNING_CAPABILITIES)

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function freezeValidationResult(
  issues: ActorAutonomyPacketValidationIssue[]
): ActorAutonomyPacketValidationResult {
  const sortedIssues = [...issues].sort((left, right) => left.code.localeCompare(right.code))
  const hasError = sortedIssues.some((issue) => issue.severity === 'error')
  return Object.freeze({ valid: !hasError, issues: Object.freeze(sortedIssues) })
}

export function validateActorAutonomyPacketRecord(
  record: ActorAutonomyPacketRecord
): ActorAutonomyPacketValidationResult {
  const issues: ActorAutonomyPacketValidationIssue[] = []
  const id = normalizeToken(record.id)
  const actorRef = normalizeToken(record.actorRef)
  const label = normalizeToken(record.label)

  if (!id) issues.push({ code: 'missing_id', severity: 'error', detail: 'Missing id.' })
  if (!actorRef) issues.push({ code: 'missing_actor_ref', severity: 'error', detail: 'Missing actorRef.', relatedIds: id ? [id] : undefined })
  if (!label) issues.push({ code: 'missing_label', severity: 'error', detail: 'Missing label.', relatedIds: id ? [id] : undefined })
  if (!CHOICE_CAPACITY_SET.has(record.choiceCapacity)) issues.push({ code: 'invalid_choice_capacity', severity: 'error', detail: 'Invalid choiceCapacity.', relatedIds: id ? [id] : undefined })
  if (!COERCION_STATE_SET.has(record.coercionState)) issues.push({ code: 'invalid_coercion_state', severity: 'error', detail: 'Invalid coercionState.', relatedIds: id ? [id] : undefined })
  if (!CONFIDENCE_BAND_SET.has(record.actionOriginConfidence)) issues.push({ code: 'invalid_confidence', severity: 'error', detail: 'Invalid actionOriginConfidence.', relatedIds: id ? [id] : undefined })
  if (!PLANNING_CAPABILITY_SET.has(record.planningCapability)) issues.push({ code: 'invalid_planning', severity: 'error', detail: 'Invalid planningCapability.', relatedIds: id ? [id] : undefined })
  if (!['present', 'absent', 'contested'].includes(record.controlCondition)) issues.push({ code: 'invalid_control', severity: 'error', detail: 'Invalid controlCondition.', relatedIds: id ? [id] : undefined })
  if (!['present', 'absent', 'contested'].includes(record.epistemicCondition)) issues.push({ code: 'invalid_epistemic', severity: 'error', detail: 'Invalid epistemicCondition.', relatedIds: id ? [id] : undefined })
  if (!['individual', 'collective', 'none', 'contested'].includes(record.responsibilityAttribution)) issues.push({ code: 'invalid_responsibility', severity: 'error', detail: 'Invalid responsibilityAttribution.', relatedIds: id ? [id] : undefined })

  return freezeValidationResult(issues)
}

export function projectActorAutonomyPacketReview(
  record: ActorAutonomyPacketRecord
): ActorAutonomyPacketProjection {
  const distinguishesAvailableFromVoluntary = record.perceivedOptions.length > 0 && record.blockedOptions.length > 0
  const hasBoundedConfidence = record.actionOriginConfidence === 'low' || record.actionOriginConfidence === 'contested'
  const controlVsEpistemicDivergence = record.controlCondition !== record.epistemicCondition

  return Object.freeze({
    recordId: record.id,
    actorRef: record.actorRef,
    label: record.label,
    choiceCapacity: record.choiceCapacity,
    coercionState: record.coercionState,
    actionOriginConfidence: record.actionOriginConfidence,
    planningCapability: record.planningCapability,
    distinguishesAvailableFromVoluntary,
    hasBoundedConfidence,
    controlVsEpistemicDivergence,
  })
}

/** Fixture: full capacity with contested confidence and control/epistemic divergence. */
export const FULL_CAPACITY_CONTESTED_FIXTURE: ActorAutonomyPacketRecord = Object.freeze({
  id: 'autonomy:operator-alpha',
  actorRef: 'actor:operator-alpha',
  label: 'Operator Alpha autonomy packet',
  choiceCapacity: 'full',
  perceivedOptions: ['proceed', 'abort'],
  blockedOptions: ['escalate'],
  coercionState: 'none',
  reasonResponsiveness: true,
  actionOriginConfidence: 'contested',
  planningCapability: 'intact',
  controlCondition: 'present',
  epistemicCondition: 'absent',
  responsibilityAttribution: 'individual',
  summary: 'Physically free but epistemically constrained; confidence contested.',
})

/** Fixture: impaired planning under pressure without total loss of agency. */
export const IMPAIRED_PLANNING_FIXTURE: ActorAutonomyPacketRecord = Object.freeze({
  id: 'autonomy:operator-beta',
  actorRef: 'actor:operator-beta',
  label: 'Operator Beta under fatigue',
  choiceCapacity: 'limited',
  perceivedOptions: ['hold'],
  blockedOptions: ['advance'],
  coercionState: 'pressure',
  reasonResponsiveness: true,
  actionOriginConfidence: 'medium',
  planningCapability: 'reduced',
  controlCondition: 'present',
  epistemicCondition: 'present',
  responsibilityAttribution: 'individual',
  summary: 'Sequencing impaired by fatigue but agency retained.',
})
