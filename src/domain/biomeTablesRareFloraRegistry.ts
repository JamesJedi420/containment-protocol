/**
 * SPE-118 slice 1: biome tables and rare flora anomaly nodes.
 *
 * Pure deterministic registry for terrain-aware ordinary flora/fauna tables
 * and rare flora that resolve as discrete anomaly nodes with bounded interactions.
 * Distinct from full ecology simulation, regional map occupancy, and generic harvesting.
 */

// ---------------------------------------------------------------------------
// Identifiers and unions
// ---------------------------------------------------------------------------

export type BiomeTableId = string
export type TerrainClassId = string
export type FloraFaunaKind = 'flora' | 'fauna' | 'insect' | 'herb' | 'crop' | 'tree'
export type RareFloraInteractionKind = 'harvest' | 'timed_effect' | 'special_yield' | 'use_condition'

export const FLORA_FAUNA_KINDS: readonly FloraFaunaKind[] = [
  'flora',
  'fauna',
  'insect',
  'herb',
  'crop',
  'tree',
] as const

export const RARE_FLORA_INTERACTION_KINDS: readonly RareFloraInteractionKind[] = [
  'harvest',
  'timed_effect',
  'special_yield',
  'use_condition',
] as const

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

export interface OrdinaryBiomeEntry {
  readonly kind: FloraFaunaKind
  readonly label: string
  readonly weight: number
  readonly terrainClasses: readonly TerrainClassId[]
}

export interface RareFloraNode {
  readonly id: string
  readonly label: string
  readonly interactionKind: RareFloraInteractionKind
  readonly useConditions: readonly string[]
  readonly yields: readonly string[]
  readonly timedEffectTicks?: number
  readonly isAnomalyNode: true
}

export interface BiomeTableRecord {
  readonly id: BiomeTableId
  readonly terrainClass: TerrainClassId
  readonly ordinaryEntries: readonly OrdinaryBiomeEntry[]
  readonly rareFloraNodes: readonly RareFloraNode[]
  readonly isTransitionBiome: boolean
  readonly reducedFrequencyFactor?: number
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export type BiomeTableValidationCode =
  | 'missing_id'
  | 'missing_terrain_class'
  | 'empty_ordinary_entries'
  | 'invalid_weight'
  | 'invalid_kind'
  | 'rare_node_not_anomaly'
  | 'missing_interaction'
  | 'transition_without_factor'

export interface BiomeTableValidationIssue {
  readonly code: BiomeTableValidationCode
  readonly detail: string
  readonly severity: 'error' | 'warning'
}

export interface BiomeTableValidationResult {
  readonly valid: boolean
  readonly issues: readonly BiomeTableValidationIssue[]
}

export function validateBiomeTableRecord(record: BiomeTableRecord): BiomeTableValidationResult {
  const issues: BiomeTableValidationIssue[] = []
  if (!record.id?.trim()) {
    issues.push({ code: 'missing_id', detail: 'Biome table requires id.', severity: 'error' })
  }
  if (!record.terrainClass?.trim()) {
    issues.push({ code: 'missing_terrain_class', detail: 'Biome table requires terrainClass.', severity: 'error' })
  }
  if (!record.ordinaryEntries?.length) {
    issues.push({ code: 'empty_ordinary_entries', detail: 'Biome table requires ordinary entries.', severity: 'error' })
  }
  for (const entry of record.ordinaryEntries ?? []) {
    if (entry.weight <= 0) {
      issues.push({ code: 'invalid_weight', detail: `Invalid weight for ${entry.label}.`, severity: 'error' })
    }
    if (!FLORA_FAUNA_KINDS.includes(entry.kind)) {
      issues.push({ code: 'invalid_kind', detail: `Invalid kind ${entry.kind}.`, severity: 'error' })
    }
  }
  for (const node of record.rareFloraNodes ?? []) {
    if (!node.isAnomalyNode) {
      issues.push({ code: 'rare_node_not_anomaly', detail: `Rare flora ${node.id} must be anomaly node.`, severity: 'error' })
    }
    if (!RARE_FLORA_INTERACTION_KINDS.includes(node.interactionKind)) {
      issues.push({ code: 'missing_interaction', detail: `Rare flora ${node.id} missing valid interaction.`, severity: 'error' })
    }
  }
  if (record.isTransitionBiome && (record.reducedFrequencyFactor == null || record.reducedFrequencyFactor <= 0 || record.reducedFrequencyFactor >= 1)) {
    issues.push({ code: 'transition_without_factor', detail: 'Transition biome requires reducedFrequencyFactor in (0,1).', severity: 'error' })
  }
  return { valid: issues.length === 0, issues }
}

// ---------------------------------------------------------------------------
// Projection
// ---------------------------------------------------------------------------

export interface BiomeTableProjection {
  readonly tableId: BiomeTableId
  readonly terrainClass: TerrainClassId
  readonly ordinaryCount: number
  readonly rareAnomalyCount: number
  readonly isTransition: boolean
  readonly hasSpecialInteraction: boolean
}

export function projectBiomeTable(record: BiomeTableRecord): BiomeTableProjection {
  return {
    tableId: record.id,
    terrainClass: record.terrainClass,
    ordinaryCount: record.ordinaryEntries.length,
    rareAnomalyCount: record.rareFloraNodes.length,
    isTransition: record.isTransitionBiome,
    hasSpecialInteraction: record.rareFloraNodes.some((n) => n.interactionKind !== 'harvest'),
  }
}

// ---------------------------------------------------------------------------
// Deterministic selection (slice 1 bounded)
// ---------------------------------------------------------------------------

export function selectOrdinaryEntry(
  record: BiomeTableRecord,
  seed: number
): OrdinaryBiomeEntry | null {
  if (!record.ordinaryEntries.length) return null
  const total = record.ordinaryEntries.reduce((sum, e) => sum + e.weight, 0)
  const factor = record.isTransitionBiome ? (record.reducedFrequencyFactor ?? 1) : 1
  const adjusted = Math.floor(seed * factor) % total
  let acc = 0
  for (const entry of record.ordinaryEntries) {
    acc += entry.weight
    if (adjusted < acc) return entry
  }
  return record.ordinaryEntries[0]
}
