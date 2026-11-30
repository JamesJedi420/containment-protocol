/**
 * SPE-3519 — objective eligibility, concealment, invalidation, and replacement lifecycle (slice 1).
 *
 * Pure registry for lifecycle state attached to canonical objective identities
 * owned by SPE-1491. Does not create a second objective ledger, does not own
 * success/failure signals, and does not implement terminal settlement.
 * Eligibility, concealment/reveal, invalidation, supersession, and precedence
 * are caller-owned facts resolved deterministically.
 */

export const OBJECTIVE_ELIGIBILITY_LIFECYCLE_OWNER = 'SPE-3519' as const

export type EligibilityState = 'eligible' | 'ineligible'
export type VisibilityState = 'concealed' | 'revealed'
export type LifecycleDisposition = 'active' | 'invalidated' | 'superseded'

export interface ObjectiveLifecycleRecord {
  readonly objectiveId: string
  readonly eligibility: EligibilityState
  readonly visibility: VisibilityState
  readonly disposition: LifecycleDisposition
  /** Stable reason code for eligibility or disposition transitions. */
  readonly reasonCode?: string
  /** Id of the objective that supersedes this one, if any. */
  readonly supersededBy?: string
  /** Declared terminal precedence rank (lower number wins). */
  readonly terminalPrecedence?: number
}

export interface ObjectiveLifecycleTransitionInput {
  readonly record: ObjectiveLifecycleRecord
  readonly nextEligibility?: EligibilityState
  readonly nextVisibility?: VisibilityState
  readonly nextDisposition?: LifecycleDisposition
  readonly reasonCode?: string
  readonly supersededBy?: string
  readonly terminalPrecedence?: number
}

const ELIGIBILITY_STATES: readonly EligibilityState[] = ['eligible', 'ineligible']
const VISIBILITY_STATES: readonly VisibilityState[] = ['concealed', 'revealed']
const DISPOSITIONS: readonly LifecycleDisposition[] = ['active', 'invalidated', 'superseded']

function isEligibility(value: unknown): value is EligibilityState {
  return typeof value === 'string' && (ELIGIBILITY_STATES as readonly string[]).includes(value)
}

function isVisibility(value: unknown): value is VisibilityState {
  return typeof value === 'string' && (VISIBILITY_STATES as readonly string[]).includes(value)
}

function isDisposition(value: unknown): value is LifecycleDisposition {
  return typeof value === 'string' && (DISPOSITIONS as readonly string[]).includes(value)
}

function requireNonEmpty(value: string, label: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new Error(`objective lifecycle ${label} is required`)
  return trimmed
}

/**
 * Fail-closed create for one objective lifecycle record.
 */
export function createObjectiveLifecycleRecord(
  input: ObjectiveLifecycleRecord,
): ObjectiveLifecycleRecord {
  const objectiveId = requireNonEmpty(input.objectiveId, 'objectiveId')
  if (!isEligibility(input.eligibility)) {
    throw new Error('objective lifecycle eligibility is invalid')
  }
  if (!isVisibility(input.visibility)) {
    throw new Error('objective lifecycle visibility is invalid')
  }
  if (!isDisposition(input.disposition)) {
    throw new Error('objective lifecycle disposition is invalid')
  }
  if (input.disposition === 'superseded' && !input.supersededBy) {
    throw new Error('superseded disposition requires supersededBy')
  }
  if (input.terminalPrecedence !== undefined && !Number.isFinite(input.terminalPrecedence)) {
    throw new Error('terminalPrecedence must be a finite number')
  }

  return Object.freeze({
    objectiveId,
    eligibility: input.eligibility,
    visibility: input.visibility,
    disposition: input.disposition,
    ...(input.reasonCode ? { reasonCode: input.reasonCode.trim() } : {}),
    ...(input.supersededBy ? { supersededBy: requireNonEmpty(input.supersededBy, 'supersededBy') } : {}),
    ...(input.terminalPrecedence !== undefined ? { terminalPrecedence: input.terminalPrecedence } : {}),
  })
}

/**
 * Validate uniqueness and integrity across a lifecycle set.
 */
export function validateObjectiveLifecycleRegistry(
  records: readonly ObjectiveLifecycleRecord[],
): string[] {
  const errors: string[] = []
  const seen = new Set<string>()
  for (const record of records) {
    if (seen.has(record.objectiveId)) {
      errors.push(`duplicate objectiveId: ${record.objectiveId}`)
    }
    seen.add(record.objectiveId)
    if (!record.objectiveId.trim()) errors.push('missing objectiveId')
    if (!isEligibility(record.eligibility)) errors.push(`${record.objectiveId}: invalid eligibility`)
    if (!isVisibility(record.visibility)) errors.push(`${record.objectiveId}: invalid visibility`)
    if (!isDisposition(record.disposition)) errors.push(`${record.objectiveId}: invalid disposition`)
    if (record.disposition === 'superseded' && !record.supersededBy) {
      errors.push(`${record.objectiveId}: superseded requires supersededBy`)
    }
  }
  return errors
}

/**
 * Apply a deterministic transition. Idempotent for identical next state.
 * Does not mutate the prior record; returns a new frozen record.
 */
export function transitionObjectiveLifecycle(
  input: ObjectiveLifecycleTransitionInput,
): ObjectiveLifecycleRecord {
  const next = createObjectiveLifecycleRecord({
    ...input.record,
    eligibility: input.nextEligibility ?? input.record.eligibility,
    visibility: input.nextVisibility ?? input.record.visibility,
    disposition: input.nextDisposition ?? input.record.disposition,
    reasonCode: input.reasonCode ?? input.record.reasonCode,
    supersededBy: input.supersededBy ?? input.record.supersededBy,
    terminalPrecedence: input.terminalPrecedence ?? input.record.terminalPrecedence,
  })
  return next
}

/**
 * Resolve terminal winner among candidates by declared precedence.
 * Lower precedence number wins. Ties fail closed.
 */
export function resolveTerminalPrecedence(
  candidates: readonly ObjectiveLifecycleRecord[],
): ObjectiveLifecycleRecord | null {
  const eligible = candidates.filter(
    (c) => c.disposition === 'active' && c.eligibility === 'eligible' && c.terminalPrecedence !== undefined,
  )
  if (eligible.length === 0) return null
  const sorted = [...eligible].sort((a, b) => (a.terminalPrecedence ?? 0) - (b.terminalPrecedence ?? 0))
  if (sorted.length > 1 && sorted[0]!.terminalPrecedence === sorted[1]!.terminalPrecedence) {
    throw new Error('terminal precedence tie fails closed')
  }
  return sorted[0]!
}
