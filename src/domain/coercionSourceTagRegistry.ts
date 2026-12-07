/**
 * SPE-1122: Coercion source tagging grammar (slice 1).
 *
 * Pure deterministic registry of explicit coercion-source tags so compromised
 * volition is represented by inspectable provenance rather than a generic
 * compelled-state prose flag. Multiple tags may coexist on one actor or action.
 * Downstream consumers (consent, custody, autonomy) read the tag set; this
 * module does not own those systems.
 */

export type CoercionSourceTagId = string

export type CoercionSourceTagKind =
  | 'physical_restraint'
  | 'social_threat'
  | 'rank_order'
  | 'legal_compulsion'
  | 'ritual_compulsion'
  | 'possession'
  | 'addiction'
  | 'panic'
  | 'misinformation'
  | 'prophecy_pressure'
  | 'debt'
  | 'blackmail'
  | 'sedation'
  | 'system_override'

export const COERCION_SOURCE_TAG_KINDS: readonly CoercionSourceTagKind[] = [
  'physical_restraint',
  'social_threat',
  'rank_order',
  'legal_compulsion',
  'ritual_compulsion',
  'possession',
  'addiction',
  'panic',
  'misinformation',
  'prophecy_pressure',
  'debt',
  'blackmail',
  'sedation',
  'system_override',
] as const

export interface CoercionSourceTagRecord {
  readonly id: CoercionSourceTagId
  readonly kind: CoercionSourceTagKind
  readonly label: string
  readonly provenanceRef?: string
  readonly intensity?: number
}

export interface ActorCoercionTagSet {
  readonly actorId: string
  readonly tags: readonly CoercionSourceTagRecord[]
}

export interface ActionCoercionTagSet {
  readonly actionId: string
  readonly tags: readonly CoercionSourceTagRecord[]
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export type CoercionSourceTagValidationCode =
  | 'missing_id'
  | 'missing_kind'
  | 'invalid_kind'
  | 'missing_label'
  | 'invalid_intensity'
  | 'duplicate_tag_id'

export interface CoercionSourceTagValidationIssue {
  readonly code: CoercionSourceTagValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
}

export interface CoercionSourceTagValidationResult {
  readonly valid: boolean
  readonly issues: readonly CoercionSourceTagValidationIssue[]
}

function isKnownKind(kind: string): kind is CoercionSourceTagKind {
  return (COERCION_SOURCE_TAG_KINDS as readonly string[]).includes(kind)
}

export function validateCoercionSourceTag(
  record: Partial<CoercionSourceTagRecord>
): CoercionSourceTagValidationResult {
  const issues: CoercionSourceTagValidationIssue[] = []
  if (!record.id || record.id.trim() === '') {
    issues.push({ code: 'missing_id', detail: 'id is required', severity: 'error' })
  }
  if (!record.kind) {
    issues.push({ code: 'missing_kind', detail: 'kind is required', severity: 'error' })
  } else if (!isKnownKind(record.kind)) {
    issues.push({
      code: 'invalid_kind',
      detail: `unknown kind: ${record.kind}`,
      severity: 'error',
    })
  }
  if (!record.label || record.label.trim() === '') {
    issues.push({ code: 'missing_label', detail: 'label is required', severity: 'error' })
  }
  if (record.intensity !== undefined && (record.intensity < 0 || record.intensity > 10)) {
    issues.push({
      code: 'invalid_intensity',
      detail: 'intensity must be 0-10 when present',
      severity: 'error',
    })
  }
  return { valid: issues.length === 0, issues }
}

export function validateTagSet(
  tags: readonly Partial<CoercionSourceTagRecord>[]
): CoercionSourceTagValidationResult {
  const issues: CoercionSourceTagValidationIssue[] = []
  const seen = new Set<string>()
  for (const tag of tags) {
    const single = validateCoercionSourceTag(tag)
    issues.push(...single.issues)
    if (tag.id) {
      if (seen.has(tag.id)) {
        issues.push({
          code: 'duplicate_tag_id',
          detail: `duplicate id ${tag.id}`,
          severity: 'error',
        })
      }
      seen.add(tag.id)
    }
  }
  return { valid: issues.length === 0, issues }
}

// ---------------------------------------------------------------------------
// Projection helpers (downstream consumption seam)
// ---------------------------------------------------------------------------

/**
 * Deterministic consent-confidence reduction when coercion tags are present.
 * Zero tags leave confidence unchanged. Presence of any tag lowers the ceiling.
 * Multiple tags compound the reduction (bounded). Pure function — no side effects.
 */
export function projectConsentConfidenceWithCoercion(
  baseConfidence: number,
  tags: readonly CoercionSourceTagRecord[]
): { readonly projected: number; readonly reason: string } {
  const validBase = Math.max(0, Math.min(1, baseConfidence))
  if (tags.length === 0) {
    return { projected: validBase, reason: 'no_coercion_tags' }
  }
  const reduction = Math.min(0.8, 0.25 + tags.length * 0.15)
  const projected = Math.max(0, validBase * (1 - reduction))
  return {
    projected: Number(projected.toFixed(3)),
    reason: `coercion_tags_present:${tags.map((t) => t.kind).sort().join(',')}`,
  }
}

/**
 * Returns true when an action carries at least one explicit coercion tag
 * (rather than a generic compelled flag).
 */
export function actionHasExplicitCoercionTags(
  set: ActionCoercionTagSet | undefined
): boolean {
  return !!set && set.tags.length > 0
}

export const COERCION_SOURCE_TAG_REGISTRY_OWNER = 'SPE-1122'
export const COERCION_SOURCE_TAG_REGISTRY_SCHEMA_VERSION = 'spe-1122.v1'
