/**
 * SPE-2082 — pure clearance-gated document and case-field projection.
 *
 * Viewer-scoped visibility variants for documents and case fields.
 * Deterministic, projection-only. Does not own registries, grants, or persistence.
 */

export const CLEARANCE_GATED_PROJECTION_OWNER = 'SPE-2082'
export const CLEARANCE_GATED_PROJECTION_SCHEMA_VERSION = 'spe-2082.v1'

export const PROJECTION_REASON_CODES = [
  'not_cleared',
  'not_read_in',
  'sealed',
  'compartment_excluded',
  'no_precedent',
  'full_access',
] as const
export type ProjectionReasonCode = (typeof PROJECTION_REASON_CODES)[number]

export const PROJECTION_VARIANTS = ['full', 'redacted', 'partial', 'absent'] as const
export type ProjectionVariant = (typeof PROJECTION_VARIANTS)[number]

export interface ViewerContext {
  readonly staffId: string
  readonly clearanceCeiling: number
  readonly readInGrants: readonly string[]
  readonly compartmentTags: readonly string[]
}

export interface FieldVisibilityMeta {
  readonly requiredClearance: number
  readonly requiredReadIn?: string
  readonly compartmentTag?: string
  readonly sealed?: boolean
}

export interface DocumentField {
  readonly id: string
  readonly value: string
  readonly meta: FieldVisibilityMeta
}

export interface SourceDocument {
  readonly id: string
  readonly family: string
  readonly fields: readonly DocumentField[]
}

export interface ProjectedField {
  readonly id: string
  readonly variant: ProjectionVariant
  readonly value?: string
  readonly reasonCode: ProjectionReasonCode
  readonly sourceFieldId: string
}

export interface DocumentProjection {
  readonly sourceDocumentId: string
  readonly sourceFamily: string
  readonly viewerStaffId: string
  readonly schemaVersion: typeof CLEARANCE_GATED_PROJECTION_SCHEMA_VERSION
  readonly fields: readonly ProjectedField[]
  readonly overallVariant: ProjectionVariant
}

function freeze<T>(value: T): T {
  return Object.freeze(value)
}

function isNonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function decideField(
  field: DocumentField,
  viewer: ViewerContext,
): { variant: ProjectionVariant; reasonCode: ProjectionReasonCode; value?: string } {
  const meta = field.meta
  if (meta.sealed) {
    return { variant: 'absent', reasonCode: 'sealed' }
  }
  if (viewer.clearanceCeiling < meta.requiredClearance) {
    return { variant: 'redacted', reasonCode: 'not_cleared' }
  }
  if (meta.requiredReadIn && !viewer.readInGrants.includes(meta.requiredReadIn)) {
    return { variant: 'absent', reasonCode: 'not_read_in' }
  }
  if (meta.compartmentTag && !viewer.compartmentTags.includes(meta.compartmentTag)) {
    return { variant: 'partial', reasonCode: 'compartment_excluded' }
  }
  if (!meta.requiredClearance && !meta.requiredReadIn && !meta.compartmentTag) {
    return { variant: 'full', reasonCode: 'no_precedent', value: field.value }
  }
  return { variant: 'full', reasonCode: 'full_access', value: field.value }
}

export function projectDocument(
  source: SourceDocument,
  viewer: ViewerContext,
): DocumentProjection {
  if (!isNonEmpty(source.id) || !isNonEmpty(source.family) || !isNonEmpty(viewer.staffId)) {
    throw new Error('projectDocument: malformed source or viewer')
  }

  const projectedFields: ProjectedField[] = source.fields.map((field) => {
    const decision = decideField(field, viewer)
    return freeze({
      id: field.id,
      variant: decision.variant,
      ...(decision.value !== undefined ? { value: decision.value } : {}),
      reasonCode: decision.reasonCode,
      sourceFieldId: field.id,
    })
  })

  const variants = new Set(projectedFields.map((f) => f.variant))
  let overall: ProjectionVariant = 'full'
  if (variants.has('absent')) overall = 'absent'
  else if (variants.has('redacted')) overall = 'redacted'
  else if (variants.has('partial')) overall = 'partial'

  return freeze({
    sourceDocumentId: source.id,
    sourceFamily: source.family,
    viewerStaffId: viewer.staffId,
    schemaVersion: CLEARANCE_GATED_PROJECTION_SCHEMA_VERSION,
    fields: freeze(projectedFields),
    overallVariant: overall,
  })
}

export const DEMO_SOURCE_DOCUMENT: SourceDocument = freeze({
  id: 'doc:briefing-alpha',
  family: 'briefing_packet',
  fields: freeze([
    freeze({
      id: 'field:summary',
      value: 'Public-safe summary of the incident.',
      meta: freeze({ requiredClearance: 1 }),
    }),
    freeze({
      id: 'field:classified-detail',
      value: 'Sensitive operational detail requiring higher clearance.',
      meta: freeze({ requiredClearance: 3 }),
    }),
    freeze({
      id: 'field:read-in-only',
      value: 'Mission-specific read-in content.',
      meta: freeze({ requiredClearance: 2, requiredReadIn: 'mission:alpha' }),
    }),
    freeze({
      id: 'field:compartment',
      value: 'Compartment-restricted analysis.',
      meta: freeze({ requiredClearance: 2, compartmentTag: 'comp:special' }),
    }),
  ]),
})

export const HIGH_CLEARANCE_VIEWER: ViewerContext = freeze({
  staffId: 'staff:high',
  clearanceCeiling: 5,
  readInGrants: freeze(['mission:alpha']),
  compartmentTags: freeze(['comp:special']),
})

export const LOW_CLEARANCE_VIEWER: ViewerContext = freeze({
  staffId: 'staff:low',
  clearanceCeiling: 1,
  readInGrants: freeze([]),
  compartmentTags: freeze([]),
})
