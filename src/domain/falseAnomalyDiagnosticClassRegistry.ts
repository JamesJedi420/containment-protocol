/**
 * SPE-671 slice 1: deterministic false-anomaly diagnostic class registry.
 *
 * Pure planning/evidence registry for subjects that present as matching an
 * anomaly class but are actually false-positive (pathology, staged deception,
 * or false diagnosis). Does not mutate campaign state or simulate progression.
 */

export type FalseAnomalyDiagnosticClassId = string

export const FALSE_ANOMALY_CATEGORIES = [
  'pathology',
  'staged_deception',
  'false_diagnosis',
  'imitation',
  'curse_adjacent_presentation',
] as const
export type FalseAnomalyCategory = (typeof FALSE_ANOMALY_CATEGORIES)[number]

export const FALSE_ANOMALY_PRESENTATION_STATUSES = [
  'provisional',
  'suspected_false',
  'confirmed_false',
  'recategorized_true',
  'disputed',
] as const
export type FalseAnomalyPresentationStatus = (typeof FALSE_ANOMALY_PRESENTATION_STATUSES)[number]

export interface FalseAnomalyDiagnosticClassEntry {
  readonly id: FalseAnomalyDiagnosticClassId
  readonly label: string
  readonly apparentAnomalyClass: string
  readonly category: FalseAnomalyCategory
  readonly status: FalseAnomalyPresentationStatus
  readonly evidenceNotes: readonly string[]
  readonly socialConsequenceCodes: readonly string[]
  readonly recategorizationTriggers: readonly string[]
}

export interface FalseAnomalyValidationIssue {
  readonly code: string
  readonly severity: 'error' | 'warning'
  readonly field: string
}

export interface FalseAnomalyValidationResult {
  readonly valid: boolean
  readonly issues: readonly FalseAnomalyValidationIssue[]
}

export function validateFalseAnomalyDiagnosticClass(
  entry: FalseAnomalyDiagnosticClassEntry,
): FalseAnomalyValidationResult {
  const issues: FalseAnomalyValidationIssue[] = []

  if (!entry.id || entry.id.trim() === '') {
    issues.push({ code: 'missing_id', severity: 'error', field: 'id' })
  }
  if (!entry.label || entry.label.trim() === '') {
    issues.push({ code: 'missing_label', severity: 'error', field: 'label' })
  }
  if (!FALSE_ANOMALY_CATEGORIES.includes(entry.category)) {
    issues.push({ code: 'invalid_category', severity: 'error', field: 'category' })
  }
  if (!FALSE_ANOMALY_PRESENTATION_STATUSES.includes(entry.status)) {
    issues.push({ code: 'invalid_status', severity: 'error', field: 'status' })
  }
  if (!entry.apparentAnomalyClass || entry.apparentAnomalyClass.trim() === '') {
    issues.push({ code: 'missing_apparent_class', severity: 'error', field: 'apparentAnomalyClass' })
  }

  return { valid: issues.length === 0, issues }
}

export function createFalseAnomalyDiagnosticClassRegistry(
  entries: readonly FalseAnomalyDiagnosticClassEntry[],
): ReadonlyMap<FalseAnomalyDiagnosticClassId, FalseAnomalyDiagnosticClassEntry> {
  const map = new Map<FalseAnomalyDiagnosticClassId, FalseAnomalyDiagnosticClassEntry>()
  for (const entry of entries) {
    const validation = validateFalseAnomalyDiagnosticClass(entry)
    if (!validation.valid) {
      throw new Error(`Invalid false-anomaly entry ${entry.id}: ${validation.issues.map((i) => i.code).join(', ')}`)
    }
    if (map.has(entry.id)) {
      throw new Error(`Duplicate false-anomaly id: ${entry.id}`)
    }
    map.set(entry.id, entry)
  }
  return map
}

export function lookupFalseAnomalyByApparentClass(
  registry: ReadonlyMap<FalseAnomalyDiagnosticClassId, FalseAnomalyDiagnosticClassEntry>,
  apparentClass: string,
): readonly FalseAnomalyDiagnosticClassEntry[] {
  return Array.from(registry.values()).filter((e) => e.apparentAnomalyClass === apparentClass)
}
