/**
 * SPE-1333 slice 1: pure omen-evidence confidence registry.
 *
 * Records omen evidence with explicit confidence, cultural source tradition,
 * possible mundane explanation, and operational recommendation. Distinguishes
 * warning value from proof. Supports accurate, ambiguous, self-fulfilling,
 * and false-positive outcomes without becoming a prophecy engine or guilt
 * detector.
 *
 * Pure domain only. No GameState, store, UI, or runtime imports.
 */

export type OmenCategory =
  | 'weather_sign'
  | 'entity_sighting'
  | 'rare_animal'
  | 'monstrous_birth'
  | 'celestial_sign'
  | 'architectural_warning'
  | 'other'

export type OmenAccuracy =
  | 'accurate'
  | 'ambiguous'
  | 'self_fulfilling'
  | 'false_positive'
  | 'unknown'

export type ConfidenceLevel = 'low' | 'medium' | 'high' | 'very_high'

export interface OmenEvidenceRecord {
  readonly id: string
  readonly category: OmenCategory
  readonly description: string
  readonly confidence: ConfidenceLevel
  readonly sourceTradition: string
  readonly mundaneExplanation?: string
  readonly recommendedFollowUp: string
  readonly accuracy: OmenAccuracy
  readonly recordedAtWeek?: number
}

const VALID_CATEGORIES: ReadonlySet<OmenCategory> = new Set([
  'weather_sign',
  'entity_sighting',
  'rare_animal',
  'monstrous_birth',
  'celestial_sign',
  'architectural_warning',
  'other',
])

const VALID_ACCURACY: ReadonlySet<OmenAccuracy> = new Set([
  'accurate',
  'ambiguous',
  'self_fulfilling',
  'false_positive',
  'unknown',
])

const VALID_CONFIDENCE: ReadonlySet<ConfidenceLevel> = new Set([
  'low',
  'medium',
  'high',
  'very_high',
])

export function isOmenCategory(value: unknown): value is OmenCategory {
  return typeof value === 'string' && VALID_CATEGORIES.has(value as OmenCategory)
}

export function isOmenAccuracy(value: unknown): value is OmenAccuracy {
  return typeof value === 'string' && VALID_ACCURACY.has(value as OmenAccuracy)
}

export function isConfidenceLevel(value: unknown): value is ConfidenceLevel {
  return typeof value === 'string' && VALID_CONFIDENCE.has(value as ConfidenceLevel)
}

export function validateOmenEvidenceRecord(input: unknown): OmenEvidenceRecord {
  if (!input || typeof input !== 'object') {
    throw new Error('omen evidence record must be an object')
  }
  const rec = input as Partial<OmenEvidenceRecord>
  if (typeof rec.id !== 'string' || !rec.id.trim()) {
    throw new Error('id is required')
  }
  if (!isOmenCategory(rec.category)) {
    throw new Error('category is required and must be a known omen category')
  }
  if (typeof rec.description !== 'string' || !rec.description.trim()) {
    throw new Error('description is required')
  }
  if (!isConfidenceLevel(rec.confidence)) {
    throw new Error('confidence is required and must be a known level')
  }
  if (typeof rec.sourceTradition !== 'string' || !rec.sourceTradition.trim()) {
    throw new Error('sourceTradition is required')
  }
  if (typeof rec.recommendedFollowUp !== 'string' || !rec.recommendedFollowUp.trim()) {
    throw new Error('recommendedFollowUp is required')
  }
  if (!isOmenAccuracy(rec.accuracy)) {
    throw new Error('accuracy is required and must be a known outcome')
  }
  if (rec.mundaneExplanation !== undefined && typeof rec.mundaneExplanation !== 'string') {
    throw new Error('mundaneExplanation must be a string when present')
  }
  if (rec.recordedAtWeek !== undefined) {
    if (typeof rec.recordedAtWeek !== 'number' || !Number.isSafeInteger(rec.recordedAtWeek) || rec.recordedAtWeek < 0) {
      throw new Error('recordedAtWeek must be a non-negative safe integer when present')
    }
  }
  return {
    id: rec.id.trim(),
    category: rec.category,
    description: rec.description.trim(),
    confidence: rec.confidence,
    sourceTradition: rec.sourceTradition.trim(),
    mundaneExplanation: rec.mundaneExplanation?.trim() || undefined,
    recommendedFollowUp: rec.recommendedFollowUp.trim(),
    accuracy: rec.accuracy,
    recordedAtWeek: rec.recordedAtWeek,
  }
}

export function createOmenEvidenceRegistry(
  records: readonly OmenEvidenceRecord[] = []
): ReadonlyMap<string, OmenEvidenceRecord> {
  const map = new Map<string, OmenEvidenceRecord>()
  for (const raw of records) {
    const validated = validateOmenEvidenceRecord(raw)
    if (map.has(validated.id)) {
      throw new Error(`duplicate omen evidence id: ${validated.id}`)
    }
    map.set(validated.id, validated)
  }
  return map
}

export function lookupOmenEvidence(
  registry: ReadonlyMap<string, OmenEvidenceRecord>,
  id: string
): OmenEvidenceRecord | undefined {
  return registry.get(id)
}

export function listOmenEvidenceByCategory(
  registry: ReadonlyMap<string, OmenEvidenceRecord>,
  category: OmenCategory
): readonly OmenEvidenceRecord[] {
  return [...registry.values()].filter((r) => r.category === category)
}
