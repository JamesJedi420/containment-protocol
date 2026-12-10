/**
 * SPE-3368 slice 1: Phenomenon manifestation lineage reference & reconciliation.
 *
 * Pure deterministic registry of compact manifestation-origin references.
 * Links one persistent phenomenon identity to zero-or-more local manifestation
 * refs without becoming authoritative over local gameplay state.
 *
 * Manifestation kinds route to existing owners; this registry stores only
 * refs, occurrence keys, and reconciliation metadata.
 */

export type PhenomenonManifestationLineageId = string

export type ManifestationKind =
  | 'event_occurrence'
  | 'site_field'
  | 'actor_like'
  | 'signal_weather_hazard'
  | 'physical_anchor'
  | 'other_governed'

export const MANIFESTATION_KINDS: readonly ManifestationKind[] = [
  'event_occurrence',
  'site_field',
  'actor_like',
  'signal_weather_hazard',
  'physical_anchor',
  'other_governed',
] as const

export interface PhenomenonManifestationLineageRecord {
  readonly id: PhenomenonManifestationLineageId
  /** Stable phenomenon / origin identity ref (opaque). */
  readonly phenomenonRef: string
  /** Local manifestation ref owned by its domain (event, site, actor, etc.). */
  readonly localManifestationRef: string
  readonly kind: ManifestationKind
  /** Deterministic occurrence / materialization key; one key maps to one local target. */
  readonly occurrenceKey: string
  /** Optional source trigger (event / site / case ref). */
  readonly sourceTriggerRef?: string
  /** Optional first-materialized / observed week (opaque string or number token). */
  readonly firstObservedWeek?: string
  /** Explicit reconciliation link when two observations are determined to be one manifestation. */
  readonly reconciledToId?: string
  readonly closed?: boolean
  readonly summary?: string
}

export type PhenomenonManifestationLineageValidationCode =
  | 'missing_id'
  | 'missing_phenomenon_ref'
  | 'missing_local_manifestation_ref'
  | 'missing_occurrence_key'
  | 'invalid_kind'
  | 'duplicate_occurrence_key'
  | 'franchise_token_in_field'

export interface PhenomenonManifestationLineageValidationIssue {
  readonly code: PhenomenonManifestationLineageValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
  readonly relatedIds?: readonly string[]
}

export interface PhenomenonManifestationLineageValidationResult {
  readonly valid: boolean
  readonly issues: readonly PhenomenonManifestationLineageValidationIssue[]
}

export interface PhenomenonManifestationLineageProjection {
  readonly phenomenonRef: string
  readonly manifestations: readonly {
    readonly id: string
    readonly localManifestationRef: string
    readonly kind: ManifestationKind
    readonly occurrenceKey: string
    readonly closed: boolean
  }[]
}

const KIND_SET = new Set<string>(MANIFESTATION_KINDS)

const FRANCHISE_TOKEN_PATTERN =
  /(?:\b(?:scp|mtf|mobile task force|foundation|goc|gru|uiu|chaos insurgency|group of interest)\b|goi-)/i

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function containsFranchiseToken(value: string): boolean {
  return value.length > 0 && FRANCHISE_TOKEN_PATTERN.test(value)
}

function pushIssue(
  issues: PhenomenonManifestationLineageValidationIssue[],
  issue: PhenomenonManifestationLineageValidationIssue
): void {
  issues.push(issue)
}

export function validatePhenomenonManifestationLineageRecord(
  record: PhenomenonManifestationLineageRecord,
  existingOccurrenceKeys: ReadonlySet<string> = new Set()
): PhenomenonManifestationLineageValidationResult {
  const issues: PhenomenonManifestationLineageValidationIssue[] = []
  const id = normalizeToken(record.id)
  const phenomenonRef = normalizeToken(record.phenomenonRef)
  const localRef = normalizeToken(record.localManifestationRef)
  const occurrenceKey = normalizeToken(record.occurrenceKey)

  if (id.length === 0) {
    pushIssue(issues, { code: 'missing_id', detail: 'Lineage record requires a nonempty id.', severity: 'error' })
  }
  if (phenomenonRef.length === 0) {
    pushIssue(issues, { code: 'missing_phenomenon_ref', detail: `Record ${id || '(unknown)'} requires a nonempty phenomenonRef.`, severity: 'error', relatedIds: id ? [id] : undefined })
  } else if (containsFranchiseToken(phenomenonRef)) {
    pushIssue(issues, { code: 'franchise_token_in_field', detail: `Record ${id || '(unknown)'} phenomenonRef contains a franchise token.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }
  if (localRef.length === 0) {
    pushIssue(issues, { code: 'missing_local_manifestation_ref', detail: `Record ${id || '(unknown)'} requires a nonempty localManifestationRef.`, severity: 'error', relatedIds: id ? [id] : undefined })
  } else if (containsFranchiseToken(localRef)) {
    pushIssue(issues, { code: 'franchise_token_in_field', detail: `Record ${id || '(unknown)'} localManifestationRef contains a franchise token.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }
  if (occurrenceKey.length === 0) {
    pushIssue(issues, { code: 'missing_occurrence_key', detail: `Record ${id || '(unknown)'} requires a nonempty occurrenceKey.`, severity: 'error', relatedIds: id ? [id] : undefined })
  } else if (existingOccurrenceKeys.has(occurrenceKey)) {
    pushIssue(issues, { code: 'duplicate_occurrence_key', detail: `Occurrence key '${occurrenceKey}' already maps to another manifestation.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }
  if (!KIND_SET.has(record.kind)) {
    pushIssue(issues, { code: 'invalid_kind', detail: `Record ${id || '(unknown)'} has invalid kind.`, severity: 'error', relatedIds: id ? [id] : undefined })
  }

  return { valid: issues.length === 0, issues }
}

export function projectLineageForPhenomenon(
  phenomenonRef: string,
  records: readonly PhenomenonManifestationLineageRecord[]
): PhenomenonManifestationLineageProjection {
  const normalized = normalizeToken(phenomenonRef)
  const matching = records
    .filter((r) => normalizeToken(r.phenomenonRef) === normalized)
    .map((r) => ({
      id: r.id,
      localManifestationRef: r.localManifestationRef,
      kind: r.kind,
      occurrenceKey: r.occurrenceKey,
      closed: Boolean(r.closed),
    }))
    .sort((a, b) => a.occurrenceKey.localeCompare(b.occurrenceKey))

  return { phenomenonRef: normalized, manifestations: matching }
}
