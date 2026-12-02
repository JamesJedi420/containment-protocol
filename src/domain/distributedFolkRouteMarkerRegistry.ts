/**
 * SPE-2153 slice 1: distributed folk-route marker registry.
 *
 * Pure deterministic registry for regional folk-route markers with uncertain
 * authorship and variable navigation reliability. Does not establish navigation,
 * map-truth, or route-intelligence authority; consumes the environmental
 * route-mark clue boundary.
 */

// ---------------------------------------------------------------------------
// Identifiers and unions
// ---------------------------------------------------------------------------

export type FolkRouteMarkerId = string

export type AuthorshipConfidence =
  | 'unknown'
  | 'low'
  | 'medium'
  | 'high'
  | 'confirmed'

export const AUTHORSHIP_CONFIDENCE_LEVELS: readonly AuthorshipConfidence[] = [
  'unknown',
  'low',
  'medium',
  'high',
  'confirmed',
] as const

export type RouteIntegrity =
  | 'intact'
  | 'degraded'
  | 'broken'
  | 'unknown'
  | 'contested'

export const ROUTE_INTEGRITY_LEVELS: readonly RouteIntegrity[] = [
  'intact',
  'degraded',
  'broken',
  'unknown',
  'contested',
] as const

export type RegionalSpread =
  | 'local'
  | 'regional'
  | 'cross_regional'
  | 'unknown'

export const REGIONAL_SPREAD_LEVELS: readonly RegionalSpread[] = [
  'local',
  'regional',
  'cross_regional',
  'unknown',
] as const

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

export interface DistributedFolkRouteMarkerRecord {
  readonly id: FolkRouteMarkerId
  readonly markerClusterRef: string
  readonly authorshipConfidence: AuthorshipConfidence
  readonly routeIntegrity: RouteIntegrity
  readonly regionalSpread: RegionalSpread
  readonly label?: string
  readonly notes?: string
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export type DistributedFolkRouteMarkerValidationCode =
  | 'missing_id'
  | 'missing_marker_cluster_ref'
  | 'invalid_authorship_confidence'
  | 'invalid_route_integrity'
  | 'invalid_regional_spread'
  | 'empty_marker_cluster_ref'

export interface DistributedFolkRouteMarkerValidationIssue {
  readonly code: DistributedFolkRouteMarkerValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
  readonly relatedIds?: readonly string[]
}

export interface DistributedFolkRouteMarkerValidationResult {
  readonly valid: boolean
  readonly issues: readonly DistributedFolkRouteMarkerValidationIssue[]
}

// ---------------------------------------------------------------------------
// Internal constants
// ---------------------------------------------------------------------------

const AUTHORSHIP_CONFIDENCE_SET = new Set<string>(AUTHORSHIP_CONFIDENCE_LEVELS)
const ROUTE_INTEGRITY_SET = new Set<string>(ROUTE_INTEGRITY_LEVELS)
const REGIONAL_SPREAD_SET = new Set<string>(REGIONAL_SPREAD_LEVELS)

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function normalizeToken(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function pushIssue(
  issues: DistributedFolkRouteMarkerValidationIssue[],
  issue: DistributedFolkRouteMarkerValidationIssue
) {
  issues.push(issue)
}

function sortValidationIssues(issues: DistributedFolkRouteMarkerValidationIssue[]) {
  return [...issues].sort((left, right) => {
    const codeCompare = left.code.localeCompare(right.code)
    if (codeCompare !== 0) {
      return codeCompare
    }

    const severityCompare = left.severity.localeCompare(right.severity)
    if (severityCompare !== 0) {
      return severityCompare
    }

    return left.detail.localeCompare(right.detail)
  })
}

function freezeValidationResult(
  issues: DistributedFolkRouteMarkerValidationIssue[]
): DistributedFolkRouteMarkerValidationResult {
  const sortedIssues = sortValidationIssues(issues)
  const hasError = sortedIssues.some((issue) => issue.severity === 'error')

  return Object.freeze({
    valid: !hasError,
    issues: Object.freeze(
      sortedIssues.map((issue) =>
        Object.freeze({
          ...issue,
          ...(issue.relatedIds ? { relatedIds: Object.freeze([...issue.relatedIds]) } : {}),
        })
      )
    ),
  })
}

// ---------------------------------------------------------------------------
// Type guards
// ---------------------------------------------------------------------------

export function isAuthorshipConfidence(value: string): value is AuthorshipConfidence {
  return AUTHORSHIP_CONFIDENCE_SET.has(value)
}

export function isRouteIntegrity(value: string): value is RouteIntegrity {
  return ROUTE_INTEGRITY_SET.has(value)
}

export function isRegionalSpread(value: string): value is RegionalSpread {
  return REGIONAL_SPREAD_SET.has(value)
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function validateDistributedFolkRouteMarkerRecord(
  record: DistributedFolkRouteMarkerRecord
): DistributedFolkRouteMarkerValidationResult {
  const issues: DistributedFolkRouteMarkerValidationIssue[] = []
  const id = normalizeToken(record.id)
  const markerClusterRef = normalizeToken(record.markerClusterRef)

  if (!id) {
    pushIssue(issues, {
      code: 'missing_id',
      severity: 'error',
      detail: 'Folk-route marker record is missing id.',
    })
  }

  if (!markerClusterRef) {
    pushIssue(issues, {
      code: 'empty_marker_cluster_ref',
      severity: 'error',
      detail: `Folk-route marker ${id || '(unknown)'} is missing markerClusterRef.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isAuthorshipConfidence(record.authorshipConfidence)) {
    pushIssue(issues, {
      code: 'invalid_authorship_confidence',
      severity: 'error',
      detail: `Folk-route marker ${id || '(unknown)'} has invalid authorshipConfidence ${String(record.authorshipConfidence)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isRouteIntegrity(record.routeIntegrity)) {
    pushIssue(issues, {
      code: 'invalid_route_integrity',
      severity: 'error',
      detail: `Folk-route marker ${id || '(unknown)'} has invalid routeIntegrity ${String(record.routeIntegrity)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isRegionalSpread(record.regionalSpread)) {
    pushIssue(issues, {
      code: 'invalid_regional_spread',
      severity: 'error',
      detail: `Folk-route marker ${id || '(unknown)'} has invalid regionalSpread ${String(record.regionalSpread)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  return freezeValidationResult(issues)
}
