/**
 * SPE-1206 slice 1: Parasite lifecycle and host role taxonomy registry.
 *
 * Pure deterministic registry for parasite profiles, lifecycle types,
 * host roles, and compatibility. No GameState, no UI, no full simulator.
 */

export const PARASITE_LIFECYCLE_OWNER = 'SPE-1206' as const

export type ParasiteLifecycleType = 'direct' | 'indirect'

export const PARASITE_LIFECYCLE_TYPES: readonly ParasiteLifecycleType[] = Object.freeze([
  'direct',
  'indirect',
])

export type HostRole =
  | 'definitive'
  | 'intermediate'
  | 'reservoir'
  | 'accidental'
  | 'dead_end'
  | 'vector'
  | 'carrier'
  | 'environmental_substrate'
  | 'artificial'

export const HOST_ROLES: readonly HostRole[] = Object.freeze([
  'definitive',
  'intermediate',
  'reservoir',
  'accidental',
  'dead_end',
  'vector',
  'carrier',
  'environmental_substrate',
  'artificial',
])

export type DevelopmentStage = 'egg' | 'larva' | 'nymph' | 'adult' | 'cyst'

export const DEVELOPMENT_STAGES: readonly DevelopmentStage[] = Object.freeze([
  'egg',
  'larva',
  'nymph',
  'adult',
  'cyst',
])

export type TransmissionRoute = 'contact' | 'ingestion' | 'vector_borne' | 'environmental' | 'vertical'

export const TRANSMISSION_ROUTES: readonly TransmissionRoute[] = Object.freeze([
  'contact',
  'ingestion',
  'vector_borne',
  'environmental',
  'vertical',
])

export type VirulenceLevel = 'low' | 'moderate' | 'high' | 'extreme'

export const VIRULENCE_LEVELS: readonly VirulenceLevel[] = Object.freeze([
  'low',
  'moderate',
  'high',
  'extreme',
])

export type OffHostSurvival = 'none' | 'short' | 'extended'

export const OFF_HOST_SURVIVALS: readonly OffHostSurvival[] = Object.freeze([
  'none',
  'short',
  'extended',
])

export interface HostCompatibilityEntry {
  readonly role: HostRole
  readonly compatible: boolean
  readonly severityModifier: 'blocked' | 'reduced' | 'normal' | 'elevated'
}

export interface ParasiteProfile {
  readonly id: string
  readonly label: string
  readonly lifecycleType: ParasiteLifecycleType
  readonly developmentStages: readonly DevelopmentStage[]
  readonly transmissionRoutes: readonly TransmissionRoute[]
  readonly vectorRequirement: boolean
  readonly offHostSurvival: OffHostSurvival
  readonly virulence: VirulenceLevel
  readonly controlOptions: readonly string[]
  readonly hostRoles: readonly HostRole[]
  readonly hostCompatibility: readonly HostCompatibilityEntry[]
}

export interface ParasiteLifecycleRegistry {
  readonly entries: readonly ParasiteProfile[]
}

export type ParasiteValidationCode =
  | 'invalid_record'
  | 'missing_id'
  | 'invalid_lifecycle_type'
  | 'invalid_host_role'
  | 'indirect_requires_vector'
  | 'direct_forbids_vector'
  | 'duplicate_id'
  | 'empty_stages'
  | 'invalid_compatibility'

export interface ParasiteValidationIssue {
  readonly code: ParasiteValidationCode
  readonly detail: string
}

export interface ParasiteValidationResult {
  readonly valid: boolean
  readonly issues: readonly ParasiteValidationIssue[]
}

const LIFECYCLE_SET = new Set<string>(PARASITE_LIFECYCLE_TYPES)
const HOST_ROLE_SET = new Set<string>(HOST_ROLES)
const STAGE_SET = new Set<string>(DEVELOPMENT_STAGES)
const ROUTE_SET = new Set<string>(TRANSMISSION_ROUTES)
const VIRULENCE_SET = new Set<string>(VIRULENCE_LEVELS)
const SURVIVAL_SET = new Set<string>(OFF_HOST_SURVIVALS)

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function addIssue(
  issues: ParasiteValidationIssue[],
  code: ParasiteValidationCode,
  detail: string
): void {
  issues.push({ code, detail })
}

export function validateParasiteProfile(profile: ParasiteProfile): ParasiteValidationResult {
  if (!isObject(profile)) {
    return {
      valid: false,
      issues: [{ code: 'invalid_record', detail: 'Parasite profile is required.' }],
    }
  }

  const issues: ParasiteValidationIssue[] = []

  if (typeof profile.id !== 'string' || !profile.id.trim()) {
    addIssue(issues, 'missing_id', 'Parasite id is required.')
  }

  if (!LIFECYCLE_SET.has(profile.lifecycleType)) {
    addIssue(issues, 'invalid_lifecycle_type', `Invalid lifecycle type for ${profile.id || '(unknown)'}.`)
  }

  if (profile.lifecycleType === 'indirect' && !profile.vectorRequirement) {
    addIssue(issues, 'indirect_requires_vector', `Indirect lifecycle ${profile.id} requires a vector.`)
  }

  if (profile.lifecycleType === 'direct' && profile.vectorRequirement) {
    addIssue(issues, 'direct_forbids_vector', `Direct lifecycle ${profile.id} cannot require a vector.`)
  }

  if (!Array.isArray(profile.developmentStages) || profile.developmentStages.length === 0) {
    addIssue(issues, 'empty_stages', `Parasite ${profile.id} requires at least one development stage.`)
  } else {
    for (const stage of profile.developmentStages) {
      if (!STAGE_SET.has(stage)) {
        addIssue(issues, 'invalid_record', `Invalid stage ${stage} for ${profile.id}.`)
      }
    }
  }

  if (!Array.isArray(profile.hostRoles) || profile.hostRoles.length === 0) {
    addIssue(issues, 'invalid_host_role', `Parasite ${profile.id} requires host roles.`)
  } else {
    for (const role of profile.hostRoles) {
      if (!HOST_ROLE_SET.has(role)) {
        addIssue(issues, 'invalid_host_role', `Invalid host role ${role} for ${profile.id}.`)
      }
    }
  }

  if (!Array.isArray(profile.transmissionRoutes)) {
    addIssue(issues, 'invalid_record', `Invalid transmission routes for ${profile.id}.`)
  } else {
    for (const route of profile.transmissionRoutes) {
      if (!ROUTE_SET.has(route)) {
        addIssue(issues, 'invalid_record', `Invalid route ${route} for ${profile.id}.`)
      }
    }
  }

  if (!VIRULENCE_SET.has(profile.virulence)) {
    addIssue(issues, 'invalid_record', `Invalid virulence for ${profile.id}.`)
  }

  if (!SURVIVAL_SET.has(profile.offHostSurvival)) {
    addIssue(issues, 'invalid_record', `Invalid off-host survival for ${profile.id}.`)
  }

  if (!Array.isArray(profile.hostCompatibility)) {
    addIssue(issues, 'invalid_compatibility', `Host compatibility required for ${profile.id}.`)
  } else {
    for (const entry of profile.hostCompatibility) {
      if (!isObject(entry) || !HOST_ROLE_SET.has(entry.role)) {
        addIssue(issues, 'invalid_compatibility', `Invalid compatibility entry for ${profile.id}.`)
      }
    }
  }

  return { valid: issues.length === 0, issues: Object.freeze(issues) }
}

export function validateParasiteLifecycleRegistry(
  registry: ParasiteLifecycleRegistry
): ParasiteValidationResult {
  if (!isObject(registry) || !Array.isArray(registry.entries)) {
    return {
      valid: false,
      issues: [{ code: 'invalid_record', detail: 'Registry entries are required.' }],
    }
  }

  const issues: ParasiteValidationIssue[] = []
  const seen = new Set<string>()
  for (const entry of registry.entries) {
    const result = validateParasiteProfile(entry)
    issues.push(...result.issues)
    if (typeof entry?.id === 'string' && entry.id.trim()) {
      if (seen.has(entry.id)) {
        addIssue(issues, 'duplicate_id', `Duplicate parasite id ${entry.id}.`)
      }
      seen.add(entry.id)
    }
  }
  return { valid: issues.length === 0, issues: Object.freeze(issues) }
}

export function evaluateHostCompatibility(
  profile: ParasiteProfile,
  role: HostRole
): { compatible: boolean; severity: string; matures: boolean } {
  const validation = validateParasiteProfile(profile)
  if (!validation.valid) {
    throw new Error(`invalid profile: ${validation.issues.map((i) => i.code).join(', ')}`)
  }
  const entry = profile.hostCompatibility.find((e) => e.role === role)
  if (!entry) {
    return { compatible: false, severity: 'blocked', matures: false }
  }
  const matures = entry.compatible && entry.severityModifier !== 'blocked'
  return {
    compatible: entry.compatible,
    severity: entry.severityModifier,
    matures,
  }
}

function defineProfile(
  id: string,
  label: string,
  lifecycleType: ParasiteLifecycleType,
  stages: DevelopmentStage[],
  routes: TransmissionRoute[],
  vectorRequirement: boolean,
  survival: OffHostSurvival,
  virulence: VirulenceLevel,
  controls: string[],
  roles: HostRole[],
  compatibility: HostCompatibilityEntry[]
): ParasiteProfile {
  const profile: ParasiteProfile = Object.freeze({
    id,
    label,
    lifecycleType,
    developmentStages: Object.freeze(stages),
    transmissionRoutes: Object.freeze(routes),
    vectorRequirement,
    offHostSurvival: survival,
    virulence,
    controlOptions: Object.freeze(controls),
    hostRoles: Object.freeze(roles),
    hostCompatibility: Object.freeze(compatibility.map((e) => Object.freeze(e))),
  })
  const v = validateParasiteProfile(profile)
  if (!v.valid) {
    throw new Error(`fixture invalid: ${v.issues.map((i) => i.code).join(', ')}`)
  }
  return profile
}

export const DEFAULT_PARASITE_LIFECYCLE_REGISTRY: ParasiteLifecycleRegistry = Object.freeze({
  entries: Object.freeze([
    defineProfile(
      'parasite:direct-contact-cyst',
      'Direct contact cyst former',
      'direct',
      ['cyst', 'adult'],
      ['contact'],
      false,
      'short',
      'moderate',
      ['isolation', 'surface-decon'],
      ['definitive', 'carrier'],
      [
        { role: 'definitive', compatible: true, severityModifier: 'normal' },
        { role: 'carrier', compatible: true, severityModifier: 'reduced' },
        { role: 'accidental', compatible: false, severityModifier: 'blocked' },
      ]
    ),
    defineProfile(
      'parasite:indirect-vector-larva',
      'Indirect vector-borne larva',
      'indirect',
      ['egg', 'larva', 'adult'],
      ['vector_borne'],
      true,
      'none',
      'high',
      ['vector-control', 'prophylaxis'],
      ['definitive', 'intermediate', 'vector'],
      [
        { role: 'definitive', compatible: true, severityModifier: 'elevated' },
        { role: 'intermediate', compatible: true, severityModifier: 'normal' },
        { role: 'vector', compatible: true, severityModifier: 'reduced' },
        { role: 'dead_end', compatible: false, severityModifier: 'blocked' },
      ]
    ),
  ]),
})
