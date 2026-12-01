/**
 * SPE-3092 — profile-scoped operational template registry (slice 1).
 *
 * Pure deterministic registry contract for reusable operational templates
 * stored at profile scope. Does not implement full persistence, adapters,
 * or campaign import; those remain for later slices or owning subsystems.
 */

export const PROFILE_TEMPLATE_REGISTRY_SCHEMA_VERSION = 'spe-3092.v1' as const
export type ProfileTemplateRegistrySchemaVersion = typeof PROFILE_TEMPLATE_REGISTRY_SCHEMA_VERSION

export type ProfileTemplateId = string
export type TemplateFamilyId = string

export interface ProfileTemplateRecord {
  readonly templateId: ProfileTemplateId
  readonly familyId: TemplateFamilyId
  readonly schemaVersion: string
  readonly label: string
  readonly metadata?: Readonly<Record<string, string>>
  readonly payload: Readonly<Record<string, unknown>>
  readonly sourceProvenance: string
}

export interface ProfileTemplateRegistry {
  readonly schemaVersion: ProfileTemplateRegistrySchemaVersion
  readonly templates: Readonly<Record<string, ProfileTemplateRecord>>
}

export type ProfileTemplateLookupKind =
  | 'found'
  | 'unknown_template'
  | 'unknown_family'
  | 'schema_mismatch'

export interface ProfileTemplateLookup {
  readonly kind: ProfileTemplateLookupKind
  readonly templateId: ProfileTemplateId
  readonly record: ProfileTemplateRecord | null
  readonly explanation: string
}

function compareStrings(left: string, right: string): number {
  if (left < right) return -1
  if (left > right) return 1
  return 0
}

export function createEmptyProfileTemplateRegistry(): ProfileTemplateRegistry {
  return Object.freeze({
    schemaVersion: PROFILE_TEMPLATE_REGISTRY_SCHEMA_VERSION,
    templates: Object.freeze(Object.create(null) as Record<string, ProfileTemplateRecord>),
  })
}

export function upsertProfileTemplate(
  registry: ProfileTemplateRegistry,
  record: ProfileTemplateRecord,
): ProfileTemplateRegistry {
  const templateId = record.templateId.trim()
  if (!templateId) {
    throw new Error('templateId must be non-empty')
  }
  const next: Record<string, ProfileTemplateRecord> = Object.create(null)
  for (const [id, entry] of Object.entries(registry.templates)) {
    next[id] = entry
  }
  next[templateId] = Object.freeze({
    ...record,
    templateId,
    familyId: record.familyId.trim(),
    schemaVersion: record.schemaVersion.trim(),
    label: record.label.trim(),
    sourceProvenance: record.sourceProvenance.trim(),
    metadata: record.metadata
      ? Object.freeze({ ...record.metadata })
      : undefined,
    payload: Object.freeze({ ...record.payload }),
  })
  return Object.freeze({
    schemaVersion: PROFILE_TEMPLATE_REGISTRY_SCHEMA_VERSION,
    templates: Object.freeze(next),
  })
}

export function deleteProfileTemplate(
  registry: ProfileTemplateRegistry,
  templateId: ProfileTemplateId,
): ProfileTemplateRegistry {
  const id = templateId.trim()
  if (!(id in registry.templates)) {
    return registry
  }
  const next: Record<string, ProfileTemplateRecord> = Object.create(null)
  for (const [key, entry] of Object.entries(registry.templates)) {
    if (key !== id) next[key] = entry
  }
  return Object.freeze({
    schemaVersion: PROFILE_TEMPLATE_REGISTRY_SCHEMA_VERSION,
    templates: Object.freeze(next),
  })
}

export function resetProfileTemplateRegistry(): ProfileTemplateRegistry {
  return createEmptyProfileTemplateRegistry()
}

export function lookupProfileTemplate(
  registry: ProfileTemplateRegistry,
  templateId: ProfileTemplateId,
  expectedFamilyId?: TemplateFamilyId,
  expectedSchemaVersion?: string,
): ProfileTemplateLookup {
  const id = templateId.trim()
  const record = registry.templates[id] ?? null
  if (!record) {
    return Object.freeze({
      kind: 'unknown_template',
      templateId: id,
      record: null,
      explanation: `No profile template registered for id ${id}`,
    })
  }
  if (expectedFamilyId && record.familyId !== expectedFamilyId.trim()) {
    return Object.freeze({
      kind: 'unknown_family',
      templateId: id,
      record,
      explanation: `Template ${id} belongs to family ${record.familyId}, expected ${expectedFamilyId}`,
    })
  }
  if (expectedSchemaVersion && record.schemaVersion !== expectedSchemaVersion.trim()) {
    return Object.freeze({
      kind: 'schema_mismatch',
      templateId: id,
      record,
      explanation: `Template ${id} schema ${record.schemaVersion} does not match expected ${expectedSchemaVersion}`,
    })
  }
  return Object.freeze({
    kind: 'found',
    templateId: id,
    record,
    explanation: `Profile template ${id} found`,
  })
}

export function listProfileTemplates(
  registry: ProfileTemplateRegistry,
  familyId?: TemplateFamilyId,
): readonly ProfileTemplateRecord[] {
  const entries = Object.values(registry.templates)
  const filtered = familyId
    ? entries.filter((entry) => entry.familyId === familyId.trim())
    : entries
  return Object.freeze(
    [...filtered].sort((a, b) => compareStrings(a.templateId, b.templateId)),
  )
}
