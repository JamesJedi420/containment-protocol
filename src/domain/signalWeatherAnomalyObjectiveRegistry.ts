/**
 * SPE-1582 slice 1: signal and weather anomaly objective pack registry.
 *
 * Pure deterministic registry for bounded objective packs centered on
 * non-entity signal and weather anomalies — distinct from actor-centered
 * investigation objectives.
 */

// ---------------------------------------------------------------------------
// Identifiers and unions
// ---------------------------------------------------------------------------

export type SignalWeatherAnomalyId = string

export type SignalWeatherAnomalyClass = 'signal' | 'weather'

export const SIGNAL_WEATHER_ANOMALY_CLASSES: readonly SignalWeatherAnomalyClass[] = [
  'signal',
  'weather',
] as const

export type ObjectiveFamily =
  | 'diagnosis'
  | 'source_tracing'
  | 'stabilization'
  | 'shutdown'
  | 'containment'
  | 'interpretation'

export const OBJECTIVE_FAMILIES: readonly ObjectiveFamily[] = [
  'diagnosis',
  'source_tracing',
  'stabilization',
  'shutdown',
  'containment',
  'interpretation',
] as const

export type DownstreamEffectKind = 'route' | 'witness' | 'equipment' | 'timing'

export const DOWNSTREAM_EFFECT_KINDS: readonly DownstreamEffectKind[] = [
  'route',
  'witness',
  'equipment',
  'timing',
] as const

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

export interface DownstreamEffect {
  readonly kind: DownstreamEffectKind
  readonly summary: string
}

export interface SignalWeatherObjectivePackRecord {
  readonly id: SignalWeatherAnomalyId
  readonly label: string
  readonly anomalyClass: SignalWeatherAnomalyClass
  readonly objectiveFamily: ObjectiveFamily
  readonly summary?: string
  readonly downstreamEffects: readonly DownstreamEffect[]
  readonly confidence?: number
  readonly unknownFields?: readonly string[]
  readonly redactedFields?: readonly string[]
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export type SignalWeatherObjectiveValidationCode =
  | 'missing_id'
  | 'missing_label'
  | 'invalid_anomaly_class'
  | 'invalid_objective_family'
  | 'invalid_downstream_effect_kind'
  | 'empty_downstream_effect_summary'
  | 'missing_downstream_effects'
  | 'invalid_confidence'
  | 'franchise_token_in_id'
  | 'franchise_token_in_label'
  | 'franchise_token_in_field'
  | 'branded_object_number_in_id'
  | 'branded_object_number_in_label'
  | 'branded_object_number_in_field'

export interface SignalWeatherObjectiveValidationIssue {
  readonly code: SignalWeatherObjectiveValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
  readonly relatedIds?: readonly string[]
}

export interface SignalWeatherObjectiveValidationResult {
  readonly valid: boolean
  readonly issues: readonly SignalWeatherObjectiveValidationIssue[]
}

// ---------------------------------------------------------------------------
// Selection / projection
// ---------------------------------------------------------------------------

export interface ObjectiveSelectionInput {
  readonly anomalyClass: SignalWeatherAnomalyClass
  readonly preferredFamily?: ObjectiveFamily
}

export interface GeneratedObjective {
  readonly packId: SignalWeatherAnomalyId
  readonly anomalyClass: SignalWeatherAnomalyClass
  readonly objectiveFamily: ObjectiveFamily
  readonly title: string
  readonly differsFromActorCentered: boolean
}

// ---------------------------------------------------------------------------
// Internal constants
// ---------------------------------------------------------------------------

const ANOMALY_CLASS_SET = new Set<string>(SIGNAL_WEATHER_ANOMALY_CLASSES)
const OBJECTIVE_FAMILY_SET = new Set<string>(OBJECTIVE_FAMILIES)
const DOWNSTREAM_EFFECT_KIND_SET = new Set<string>(DOWNSTREAM_EFFECT_KINDS)

export const FRANCHISE_TOKEN_PATTERN =
  /\b(scp|mtf|mobile task force|foundation|goc|gru|uiu|chaos insurgency|goi-|group of interest|broken masquerade|masquerade breach|wiki\.|wikidot)(?!\w)/i

export const BRANDED_OBJECT_NUMBER_PATTERN = /\bSCP[\s-]?\d{3,4}\b/i

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function normalizeToken(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function asStringArray(value: unknown): readonly string[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.filter((item): item is string => typeof item === 'string')
}

function pushIssue(
  issues: SignalWeatherObjectiveValidationIssue[],
  issue: SignalWeatherObjectiveValidationIssue
) {
  issues.push(issue)
}

function sortValidationIssues(issues: SignalWeatherObjectiveValidationIssue[]) {
  return [...issues].sort((left, right) => {
    const codeCompare = left.code.localeCompare(right.code)
    if (codeCompare !== 0) return codeCompare
    const severityCompare = left.severity.localeCompare(right.severity)
    if (severityCompare !== 0) return severityCompare
    return left.detail.localeCompare(right.detail)
  })
}

function isValidConfidence(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1
}

function freezeValidationResult(
  issues: SignalWeatherObjectiveValidationIssue[]
): SignalWeatherObjectiveValidationResult {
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

function containsFranchiseToken(value: string): boolean {
  const token = normalizeToken(value)
  return token.length > 0 && FRANCHISE_TOKEN_PATTERN.test(token)
}

function containsBrandedObjectNumber(value: string): boolean {
  const token = normalizeToken(value)
  return token.length > 0 && BRANDED_OBJECT_NUMBER_PATTERN.test(token)
}

function scanStringFieldTokens(
  issues: SignalWeatherObjectiveValidationIssue[],
  id: string,
  field: string,
  value: string
) {
  const token = normalizeToken(value)
  if (!token) return
  if (containsFranchiseToken(token)) {
    pushIssue(issues, {
      code: 'franchise_token_in_field',
      severity: 'error',
      detail: `Signal/weather objective pack ${id || '(unknown)'} field ${field} contains a franchise or source-literal token.`,
      relatedIds: id ? [id] : undefined,
    })
  }
  if (containsBrandedObjectNumber(token)) {
    pushIssue(issues, {
      code: 'branded_object_number_in_field',
      severity: 'error',
      detail: `Signal/weather objective pack ${id || '(unknown)'} field ${field} contains a branded object number.`,
      relatedIds: id ? [id] : undefined,
    })
  }
}

function scanForbiddenTokens(
  issues: SignalWeatherObjectiveValidationIssue[],
  id: string,
  label: string,
  record: SignalWeatherObjectivePackRecord
) {
  if (containsFranchiseToken(id)) {
    pushIssue(issues, {
      code: 'franchise_token_in_id',
      severity: 'error',
      detail: `Signal/weather objective pack id ${id || '(unknown)'} contains a franchise or source-literal token.`,
      relatedIds: id ? [id] : undefined,
    })
  }
  if (containsBrandedObjectNumber(id)) {
    pushIssue(issues, {
      code: 'branded_object_number_in_id',
      severity: 'error',
      detail: `Signal/weather objective pack id ${id || '(unknown)'} contains a branded object number.`,
      relatedIds: id ? [id] : undefined,
    })
  }
  if (containsFranchiseToken(label)) {
    pushIssue(issues, {
      code: 'franchise_token_in_label',
      severity: 'error',
      detail: `Signal/weather objective pack label ${label || '(unknown)'} contains a franchise or source-literal token.`,
      relatedIds: id ? [id] : undefined,
    })
  }
  if (containsBrandedObjectNumber(label)) {
    pushIssue(issues, {
      code: 'branded_object_number_in_label',
      severity: 'error',
      detail: `Signal/weather objective pack label ${label || '(unknown)'} contains a branded object number.`,
      relatedIds: id ? [id] : undefined,
    })
  }
  if (record.summary) {
    scanStringFieldTokens(issues, id, 'summary', record.summary)
  }
  for (const effect of record.downstreamEffects ?? []) {
    scanStringFieldTokens(issues, id, 'downstreamEffects.summary', effect.summary)
  }
}

// ---------------------------------------------------------------------------
// Type guards
// ---------------------------------------------------------------------------

export function isSignalWeatherAnomalyClass(value: unknown): value is SignalWeatherAnomalyClass {
  return typeof value === 'string' && ANOMALY_CLASS_SET.has(value)
}

export function isObjectiveFamily(value: unknown): value is ObjectiveFamily {
  return typeof value === 'string' && OBJECTIVE_FAMILY_SET.has(value)
}

export function isDownstreamEffectKind(value: unknown): value is DownstreamEffectKind {
  return typeof value === 'string' && DOWNSTREAM_EFFECT_KIND_SET.has(value)
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function validateSignalWeatherObjectivePack(
  record: SignalWeatherObjectivePackRecord
): SignalWeatherObjectiveValidationResult {
  const issues: SignalWeatherObjectiveValidationIssue[] = []
  const id = normalizeToken(record.id)
  const label = normalizeToken(record.label)

  if (!id) {
    pushIssue(issues, {
      code: 'missing_id',
      severity: 'error',
      detail: 'Signal/weather objective pack is missing id.',
    })
  }

  if (!label) {
    pushIssue(issues, {
      code: 'missing_label',
      severity: 'error',
      detail: 'Signal/weather objective pack is missing label.',
    })
  }

  if (!isSignalWeatherAnomalyClass(record.anomalyClass)) {
    pushIssue(issues, {
      code: 'invalid_anomaly_class',
      severity: 'error',
      detail: `Signal/weather objective pack ${id || '(unknown)'} has invalid anomalyClass ${String(record.anomalyClass)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isObjectiveFamily(record.objectiveFamily)) {
    pushIssue(issues, {
      code: 'invalid_objective_family',
      severity: 'error',
      detail: `Signal/weather objective pack ${id || '(unknown)'} has invalid objectiveFamily ${String(record.objectiveFamily)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  const effects = record.downstreamEffects ?? []
  if (!Array.isArray(effects) || effects.length === 0) {
    pushIssue(issues, {
      code: 'missing_downstream_effects',
      severity: 'error',
      detail: `Signal/weather objective pack ${id || '(unknown)'} requires at least one downstream effect.`,
      relatedIds: id ? [id] : undefined,
    })
  } else {
    for (const effect of effects) {
      if (!isDownstreamEffectKind(effect.kind)) {
        pushIssue(issues, {
          code: 'invalid_downstream_effect_kind',
          severity: 'error',
          detail: `Signal/weather objective pack ${id || '(unknown)'} has invalid downstream effect kind ${String(effect.kind)}.`,
          relatedIds: id ? [id] : undefined,
        })
      }
      if (!normalizeToken(effect.summary)) {
        pushIssue(issues, {
          code: 'empty_downstream_effect_summary',
          severity: 'error',
          detail: `Signal/weather objective pack ${id || '(unknown)'} has empty downstream effect summary.`,
          relatedIds: id ? [id] : undefined,
        })
      }
    }
  }

  if (record.confidence !== undefined && !isValidConfidence(record.confidence)) {
    pushIssue(issues, {
      code: 'invalid_confidence',
      severity: 'error',
      detail: `Signal/weather objective pack ${id || '(unknown)'} confidence must be a finite number between 0 and 1.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  scanForbiddenTokens(issues, id, label, record)

  return freezeValidationResult(issues)
}

/**
 * Deterministic selection of an objective pack matching the anomaly class.
 * Prefers the requested family when supplied; otherwise uses a stable default
 * that differs by class (signal -> source_tracing, weather -> stabilization).
 */
export function selectObjectivePack(
  packs: readonly SignalWeatherObjectivePackRecord[],
  input: ObjectiveSelectionInput
): SignalWeatherObjectivePackRecord | null {
  const matching = packs.filter(
    (pack) =>
      isSignalWeatherAnomalyClass(pack.anomalyClass) &&
      pack.anomalyClass === input.anomalyClass &&
      validateSignalWeatherObjectivePack(pack).valid
  )

  if (matching.length === 0) return null

  if (input.preferredFamily && isObjectiveFamily(input.preferredFamily)) {
    const preferred = matching.find((pack) => pack.objectiveFamily === input.preferredFamily)
    if (preferred) return preferred
  }

  const defaultFamily: ObjectiveFamily =
    input.anomalyClass === 'signal' ? 'source_tracing' : 'stabilization'

  const byDefault = matching.find((pack) => pack.objectiveFamily === defaultFamily)
  if (byDefault) return byDefault

  // Stable fallback: lowest id
  return [...matching].sort((a, b) => a.id.localeCompare(b.id))[0] ?? null
}

/**
 * Generate a player-facing objective title that differs by anomaly class.
 * Signal packs emphasize tracing/communication; weather packs emphasize
 * environmental stabilization — neither assumes a primary hostile entity.
 */
export function generateObjective(
  pack: SignalWeatherObjectivePackRecord
): GeneratedObjective {
  const family = isObjectiveFamily(pack.objectiveFamily) ? pack.objectiveFamily : 'diagnosis'
  const cls = isSignalWeatherAnomalyClass(pack.anomalyClass) ? pack.anomalyClass : 'signal'

  let title: string
  if (cls === 'signal') {
    title =
      family === 'source_tracing'
        ? `Trace the source of the anomalous ${pack.label}`
        : `Diagnose and interpret the signal anomaly: ${pack.label}`
  } else {
    title =
      family === 'stabilization'
        ? `Stabilize the localized weather distortion: ${pack.label}`
        : `Contain the environmental anomaly: ${pack.label}`
  }

  return Object.freeze({
    packId: pack.id,
    anomalyClass: cls,
    objectiveFamily: family,
    title,
    differsFromActorCentered: true,
  })
}
