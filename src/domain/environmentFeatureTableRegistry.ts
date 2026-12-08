/**
 * SPE-1596 slice 1: pure environment feature table registry.
 *
 * Bounded feature tables keyed by environment class or rare state. Features are
 * singular operational nodes that may expose multiple affordances (utility +
 * hazard). Deterministic selection only. No GameState, no procedural generation,
 * no subsystem rule implementation.
 */

export const ENVIRONMENT_CLASSES = ['ordinary_urban', 'ordinary_wilderness', 'rare_anomaly_residue', 'rare_sealed_archive'] as const
export type EnvironmentClass = (typeof ENVIRONMENT_CLASSES)[number]

export const AFFORDANCE_FAMILIES = [
  'resource_access',
  'utility',
  'traversal',
  'cover',
  'visibility',
  'hazard',
  'contamination',
  'evidence',
  'communication',
  'infrastructure_interaction',
] as const
export type AffordanceFamily = (typeof AFFORDANCE_FAMILIES)[number]

export interface EnvironmentFeature {
  readonly id: string
  readonly environmentClass: EnvironmentClass
  readonly label: string
  readonly affordances: readonly AffordanceFamily[]
  /** Compact operational descriptor; not decorative prose. */
  readonly operationalNote: string
}

export interface FeatureTable {
  readonly environmentClass: EnvironmentClass
  readonly features: readonly EnvironmentFeature[]
  readonly isRareMicroTable: boolean
}

export interface FeatureSelection {
  readonly feature: EnvironmentFeature
  readonly selectedIndex: number
}

export interface EnvironmentFeatureValidationIssue {
  readonly code: string
  readonly field: string
}

export interface EnvironmentFeatureValidationResult {
  readonly valid: boolean
  readonly issues: readonly EnvironmentFeatureValidationIssue[]
}

const CLASS_SET: ReadonlySet<string> = new Set(ENVIRONMENT_CLASSES)
const AFFORDANCE_SET: ReadonlySet<string> = new Set(AFFORDANCE_FAMILIES)
const FEATURE_ID = /^env-feature:[a-z0-9]+(?:-[a-z0-9]+)*$/

function token(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function issuesResult(issues: EnvironmentFeatureValidationIssue[]): EnvironmentFeatureValidationResult {
  return Object.freeze({
    valid: issues.length === 0,
    issues: Object.freeze(issues.map((i) => Object.freeze({ ...i }))),
  })
}

export function validateEnvironmentFeature(input: unknown): EnvironmentFeatureValidationResult {
  const issues: EnvironmentFeatureValidationIssue[] = []
  if (!isPlainRecord(input)) {
    return issuesResult([{ code: 'invalid_feature', field: 'feature' }])
  }
  const id = token(input.id)
  if (!FEATURE_ID.test(id)) issues.push({ code: 'invalid_feature_id', field: 'id' })
  const environmentClass = token(input.environmentClass)
  if (!CLASS_SET.has(environmentClass)) issues.push({ code: 'unknown_environment_class', field: 'environmentClass' })
  const label = token(input.label)
  if (!label || label.length > 80) issues.push({ code: 'invalid_label', field: 'label' })
  if (!Array.isArray(input.affordances) || input.affordances.length === 0) {
    issues.push({ code: 'invalid_affordances', field: 'affordances' })
  } else {
    for (let i = 0; i < input.affordances.length; i++) {
      if (!AFFORDANCE_SET.has(token(input.affordances[i]))) {
        issues.push({ code: 'unknown_affordance', field: `affordances[${i}]` })
      }
    }
  }
  const operationalNote = token(input.operationalNote)
  if (!operationalNote || operationalNote.length > 160) issues.push({ code: 'invalid_operational_note', field: 'operationalNote' })
  return issuesResult(issues)
}

/** Deterministic index selection: seed modulo table length. */
export function selectFeature(table: FeatureTable, seed: number): FeatureSelection | null {
  if (!table.features.length) return null
  const index = Math.abs(Math.floor(seed)) % table.features.length
  return Object.freeze({ feature: table.features[index]!, selectedIndex: index })
}

export const ORDINARY_URBAN_TABLE: FeatureTable = Object.freeze({
  environmentClass: 'ordinary_urban',
  isRareMicroTable: false,
  features: Object.freeze([
    Object.freeze({
      id: 'env-feature:urban-damaged-infrastructure',
      environmentClass: 'ordinary_urban',
      label: 'damaged utility conduit',
      affordances: Object.freeze(['infrastructure_interaction', 'hazard']),
      operationalNote: 'accessible service hatch with live residual charge',
    }),
    Object.freeze({
      id: 'env-feature:urban-cover-alley',
      environmentClass: 'ordinary_urban',
      label: 'narrow service alley',
      affordances: Object.freeze(['cover', 'traversal']),
      operationalNote: 'partial visual occlusion; single-file movement',
    }),
  ]),
})

export const RARE_RESIDUE_TABLE: FeatureTable = Object.freeze({
  environmentClass: 'rare_anomaly_residue',
  isRareMicroTable: true,
  features: Object.freeze([
    Object.freeze({
      id: 'env-feature:residue-resource-pocket',
      environmentClass: 'rare_anomaly_residue',
      label: 'concentrated residue pocket',
      affordances: Object.freeze(['resource_access', 'contamination', 'evidence']),
      operationalNote: 'high-yield sample with persistent exposure risk',
    }),
  ]),
})

export const ENVIRONMENT_FEATURE_TABLES: readonly FeatureTable[] = Object.freeze([
  ORDINARY_URBAN_TABLE,
  RARE_RESIDUE_TABLE,
])
