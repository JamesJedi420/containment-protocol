/**
 * SPE-1629 slice 1: deterministic location-bound item validity registry.
 *
 * Pure schema, validation, and lookup. Does not mutate inventory, equipment,
 * or campaign state. Context tags are evidence of authored validity bounds.
 */

export type LocationBoundItemId = string

export const VALIDITY_CONTEXT_TYPES = [
  'site',
  'perimeter',
  'network',
  'jurisdiction',
  'anomaly_field',
  'containment_zone',
] as const
export type ValidityContextType = (typeof VALIDITY_CONTEXT_TYPES)[number]

export const VALIDITY_STATES = [
  'valid',
  'degrading',
  'deactivated',
  'research_only',
  'inert',
] as const
export type ValidityState = (typeof VALIDITY_STATES)[number]

export const DECAY_MODES = [
  'none',
  'degrade',
  'deactivate',
  'convert_research',
] as const
export type DecayMode = (typeof DECAY_MODES)[number]

export interface LocationBoundItemEntry {
  readonly id: LocationBoundItemId
  readonly label: string
  readonly contextType: ValidityContextType
  readonly contextId: string
  readonly validityState: ValidityState
  readonly decayModeOnExit: DecayMode
  readonly contextTags: readonly string[]
  readonly visibleCue?: string
}

export type ValidityValidationSeverity = 'error' | 'warning'

export interface ValidityValidationIssue {
  readonly code: string
  readonly severity: ValidityValidationSeverity
  readonly field: string
}

export interface ValidityValidationResult {
  readonly valid: boolean
  readonly issues: readonly ValidityValidationIssue[]
}

const CONTEXT_SET: ReadonlySet<string> = new Set(VALIDITY_CONTEXT_TYPES)
const STATE_SET: ReadonlySet<string> = new Set(VALIDITY_STATES)
const DECAY_SET: ReadonlySet<string> = new Set(DECAY_MODES)

function token(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function compareStrings(a: string, b: string): number {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

function issuesResult(issues: ValidityValidationIssue[]): ValidityValidationResult {
  const ordered = issues
    .slice()
    .sort((a, b) => compareStrings(a.code, b.code) || compareStrings(a.field, b.field))
  return Object.freeze({
    valid: !ordered.some((issue) => issue.severity === 'error'),
    issues: Object.freeze(ordered.map((issue) => Object.freeze(issue))),
  })
}

/**
 * Validate one location-bound item entry. Fails closed on malformed input.
 * Does not imply runtime eligibility or inventory mutation.
 */
export function validateLocationBoundItemEntry(input: unknown): ValidityValidationResult {
  if (!isPlainRecord(input)) {
    return issuesResult([{ code: 'invalid_entry', severity: 'error', field: 'entry' }])
  }

  const issues: ValidityValidationIssue[] = []

  if (!token(input.id)) {
    issues.push({ code: 'missing_id', severity: 'error', field: 'id' })
  }
  if (!token(input.label)) {
    issues.push({ code: 'missing_label', severity: 'error', field: 'label' })
  }
  if (!CONTEXT_SET.has(token(input.contextType))) {
    issues.push({ code: 'invalid_context_type', severity: 'error', field: 'contextType' })
  }
  if (!token(input.contextId)) {
    issues.push({ code: 'missing_context_id', severity: 'error', field: 'contextId' })
  }
  if (!STATE_SET.has(token(input.validityState))) {
    issues.push({ code: 'invalid_validity_state', severity: 'error', field: 'validityState' })
  }
  if (!DECAY_SET.has(token(input.decayModeOnExit))) {
    issues.push({ code: 'invalid_decay_mode', severity: 'error', field: 'decayModeOnExit' })
  }

  if (!Array.isArray(input.contextTags)) {
    issues.push({ code: 'invalid_context_tags', severity: 'error', field: 'contextTags' })
  } else {
    const seen = new Set<string>()
    for (const tag of input.contextTags) {
      const t = token(tag)
      if (!t) {
        issues.push({ code: 'invalid_tag', severity: 'error', field: 'contextTags' })
        continue
      }
      if (seen.has(t)) {
        issues.push({ code: 'duplicate_tag', severity: 'warning', field: 'contextTags' })
      }
      seen.add(t)
    }
  }

  if (input.visibleCue !== undefined && typeof input.visibleCue !== 'string') {
    issues.push({ code: 'invalid_visible_cue', severity: 'error', field: 'visibleCue' })
  }

  return issuesResult(issues)
}

/**
 * Normalize a raw entry into a frozen canonical record after validation.
 * Returns null on invalid input.
 */
export function normalizeLocationBoundItemEntry(
  input: unknown
): LocationBoundItemEntry | null {
  const result = validateLocationBoundItemEntry(input)
  if (!result.valid || !isPlainRecord(input)) return null

  const tags = Array.isArray(input.contextTags)
    ? [...new Set(input.contextTags.map((t) => token(t)).filter(Boolean))].sort(compareStrings)
    : []

  return Object.freeze({
    id: token(input.id),
    label: token(input.label),
    contextType: token(input.contextType) as ValidityContextType,
    contextId: token(input.contextId),
    validityState: token(input.validityState) as ValidityState,
    decayModeOnExit: token(input.decayModeOnExit) as DecayMode,
    contextTags: Object.freeze(tags),
    visibleCue: typeof input.visibleCue === 'string' ? token(input.visibleCue) || undefined : undefined,
  })
}

/**
 * Deterministic lookup by id from a frozen catalog. Returns null if missing.
 */
export function lookupLocationBoundItem(
  catalog: readonly LocationBoundItemEntry[],
  id: string
): LocationBoundItemEntry | null {
  const key = token(id)
  if (!key) return null
  return catalog.find((entry) => entry.id === key) ?? null
}
