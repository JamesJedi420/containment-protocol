/**
 * SPE-1247 — efficiency metrics, waste ledgers, and rebound effects (slice 1).
 *
 * Pure registry for multi-category efficiency metric profiles and waste ledgers.
 * Does not collapse to a single scalar. Distinguishes effectiveness from efficiency.
 * No economics simulator; compact deterministic packets only.
 */

export const EFFICIENCY_WASTE_REGISTRY_SCHEMA_VERSION = 'spe-1247.v1' as const
export type EfficiencyWasteRegistrySchemaVersion = typeof EFFICIENCY_WASTE_REGISTRY_SCHEMA_VERSION

export type WasteCategory =
  | 'time'
  | 'labor'
  | 'material'
  | 'energy'
  | 'money'
  | 'evidence_opportunity'
  | 'public_trust'
  | 'attention'

export const WASTE_CATEGORIES: readonly WasteCategory[] = Object.freeze([
  'time',
  'labor',
  'material',
  'energy',
  'money',
  'evidence_opportunity',
  'public_trust',
  'attention',
])

export type MeasurementScope = 'local' | 'system_wide'

export interface EfficiencyMetricProfile {
  readonly profileId: string
  readonly label: string
  readonly outputType: string
  readonly inputTypes: readonly string[]
  readonly measurementWindow: string
  readonly scope: MeasurementScope
  readonly confidence?: number
}

export interface WasteLedgerEntry {
  readonly category: WasteCategory
  readonly amount: number
  readonly unit: string
  readonly note?: string
}

export interface EfficiencyReport {
  readonly reportId: string
  readonly operationId: string
  readonly profileId: string
  readonly inputs: Readonly<Record<string, number>>
  readonly outputs: Readonly<Record<string, number>>
  readonly waste: readonly WasteLedgerEntry[]
  readonly effective: boolean
  readonly efficient: boolean
}

export interface EfficiencyWasteRegistry {
  readonly schemaVersion: EfficiencyWasteRegistrySchemaVersion
  readonly profiles: Readonly<Record<string, EfficiencyMetricProfile>>
  readonly reports: Readonly<Record<string, EfficiencyReport>>
}

function compareStrings(left: string, right: string): number {
  if (left < right) return -1
  if (left > right) return 1
  return 0
}

export function createEmptyEfficiencyWasteRegistry(): EfficiencyWasteRegistry {
  return Object.freeze({
    schemaVersion: EFFICIENCY_WASTE_REGISTRY_SCHEMA_VERSION,
    profiles: Object.freeze(Object.create(null) as Record<string, EfficiencyMetricProfile>),
    reports: Object.freeze(Object.create(null) as Record<string, EfficiencyReport>),
  })
}

export function upsertEfficiencyProfile(
  registry: EfficiencyWasteRegistry,
  profile: EfficiencyMetricProfile,
): EfficiencyWasteRegistry {
  const profileId = profile.profileId.trim()
  const nextProfiles: Record<string, EfficiencyMetricProfile> = Object.create(null)
  for (const [id, entry] of Object.entries(registry.profiles)) {
    nextProfiles[id] = entry
  }
  nextProfiles[profileId] = Object.freeze({
    ...profile,
    profileId,
    inputTypes: Object.freeze([...profile.inputTypes].sort(compareStrings)),
  })
  return Object.freeze({
    ...registry,
    profiles: Object.freeze(nextProfiles),
  })
}

export function upsertEfficiencyReport(
  registry: EfficiencyWasteRegistry,
  report: EfficiencyReport,
): EfficiencyWasteRegistry {
  const reportId = report.reportId.trim()
  const nextReports: Record<string, EfficiencyReport> = Object.create(null)
  for (const [id, entry] of Object.entries(registry.reports)) {
    nextReports[id] = entry
  }
  nextReports[reportId] = Object.freeze({
    ...report,
    reportId,
    waste: Object.freeze(
      [...report.waste].sort((a, b) => compareStrings(a.category, b.category)),
    ),
  })
  return Object.freeze({
    ...registry,
    reports: Object.freeze(nextReports),
  })
}

export type ValidationError =
  | { code: 'malformed'; message: string }
  | { code: 'unknown_category'; message: string }
  | { code: 'duplicate_id'; message: string }
  | { code: 'missing_profile'; message: string }

export function validateEfficiencyWasteRegistry(
  registry: EfficiencyWasteRegistry,
): ValidationError | null {
  if (registry.schemaVersion !== EFFICIENCY_WASTE_REGISTRY_SCHEMA_VERSION) {
    return { code: 'malformed', message: 'Unsupported schema version' }
  }
  const seenProfiles = new Set<string>()
  for (const [id, profile] of Object.entries(registry.profiles)) {
    if (id.trim() !== profile.profileId.trim()) {
      return { code: 'malformed', message: `Profile key mismatch for ${id}` }
    }
    if (seenProfiles.has(id)) {
      return { code: 'duplicate_id', message: `Duplicate profile ${id}` }
    }
    seenProfiles.add(id)
    if (profile.inputTypes.length === 0) {
      return { code: 'malformed', message: `Profile ${id} has no input types` }
    }
  }
  for (const [id, report] of Object.entries(registry.reports)) {
    if (id.trim() !== report.reportId.trim()) {
      return { code: 'malformed', message: `Report key mismatch for ${id}` }
    }
    if (!registry.profiles[report.profileId]) {
      return { code: 'missing_profile', message: `Report ${id} references unknown profile ${report.profileId}` }
    }
    for (const waste of report.waste) {
      if (!WASTE_CATEGORIES.includes(waste.category)) {
        return { code: 'unknown_category', message: `Unknown waste category ${waste.category}` }
      }
      if (waste.amount < 0) {
        return { code: 'malformed', message: `Negative waste amount in ${id}` }
      }
    }
  }
  return null
}

export function getWasteByCategory(
  report: EfficiencyReport,
  category: WasteCategory,
): number {
  return report.waste
    .filter((entry) => entry.category === category)
    .reduce((sum, entry) => sum + entry.amount, 0)
}

export function isMultiCategoryReport(report: EfficiencyReport): boolean {
  const categories = new Set(report.waste.map((w) => w.category))
  return categories.size > 1 || Object.keys(report.inputs).length > 1
}
