/**
 * SPE-546 — environmental mutation template registry (slice 1).
 *
 * Pure registry of reusable mutation overlay packets that can be applied to
 * familiar fauna baselines by regional anomaly fields. Overlays add or modify
 * attacks, senses, resistances, movement, and ecology behaviors without
 * replacing the original baseline.
 *
 * No creature-builder sandbox, no one-off magical transformation scenes,
 * no GameState persistence. Deterministic only.
 */

export const ENVIRONMENTAL_MUTATION_TEMPLATE_REGISTRY_OWNER = 'SPE-546' as const

export type MutationScale = 'small_fauna' | 'swarm' | 'medium' | 'apex' | 'multipart'

export type MutationEffectKind =
  | 'attack'
  | 'sense'
  | 'resistance'
  | 'movement'
  | 'behavior'
  | 'ecology'

export interface MutationEffect {
  readonly kind: MutationEffectKind
  readonly label: string
  readonly magnitude: number
  readonly dependency?: string
}

export interface EnvironmentalMutationTemplate {
  readonly templateId: string
  readonly label: string
  readonly scale: MutationScale
  readonly effects: readonly MutationEffect[]
  readonly createsDependency: boolean
  readonly majorBehaviorDrift: boolean
}

export interface RegionalMutationApplication {
  readonly regionId: string
  readonly templateIds: readonly string[]
  readonly speciesBaselines: readonly string[]
}

const SCALES: readonly MutationScale[] = ['small_fauna', 'swarm', 'medium', 'apex', 'multipart']
const EFFECT_KINDS: readonly MutationEffectKind[] = [
  'attack',
  'sense',
  'resistance',
  'movement',
  'behavior',
  'ecology',
]

function isMutationScale(value: unknown): value is MutationScale {
  return typeof value === 'string' && (SCALES as readonly string[]).includes(value)
}

function isEffectKind(value: unknown): value is MutationEffectKind {
  return typeof value === 'string' && (EFFECT_KINDS as readonly string[]).includes(value)
}

function requireNonEmpty(value: string, label: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new Error(`environmental mutation ${label} is required`)
  return trimmed
}

export function createMutationEffect(input: MutationEffect): MutationEffect {
  const label = requireNonEmpty(input.label, 'effect.label')
  if (!isEffectKind(input.kind)) {
    throw new Error('environmental mutation effect.kind is invalid')
  }
  if (!Number.isFinite(input.magnitude) || input.magnitude < 0) {
    throw new Error('environmental mutation effect.magnitude must be a non-negative finite number')
  }
  const dependency = input.dependency?.trim() || undefined
  return Object.freeze({
    kind: input.kind,
    label,
    magnitude: input.magnitude,
    ...(dependency ? { dependency } : {}),
  })
}

export function createEnvironmentalMutationTemplate(
  input: EnvironmentalMutationTemplate,
): EnvironmentalMutationTemplate {
  const templateId = requireNonEmpty(input.templateId, 'templateId')
  const label = requireNonEmpty(input.label, 'label')
  if (!isMutationScale(input.scale)) {
    throw new Error('environmental mutation scale is invalid')
  }
  if (!Array.isArray(input.effects) || input.effects.length === 0) {
    throw new Error('environmental mutation template requires at least one effect')
  }
  const effects = input.effects.map((effect) => createMutationEffect(effect))
  return Object.freeze({
    templateId,
    label,
    scale: input.scale,
    effects: Object.freeze(effects),
    createsDependency: input.createsDependency === true,
    majorBehaviorDrift: input.majorBehaviorDrift === true,
  })
}

export function validateEnvironmentalMutationRegistry(
  templates: readonly EnvironmentalMutationTemplate[],
): string[] {
  const errors: string[] = []
  const seen = new Set<string>()
  for (const template of templates) {
    if (seen.has(template.templateId)) {
      errors.push(`duplicate templateId: ${template.templateId}`)
    }
    seen.add(template.templateId)
    if (!template.templateId.trim()) errors.push('missing templateId')
    if (!template.label.trim()) errors.push(`${template.templateId}: missing label`)
    if (!isMutationScale(template.scale)) {
      errors.push(`${template.templateId}: invalid scale`)
    }
    if (!Array.isArray(template.effects) || template.effects.length === 0) {
      errors.push(`${template.templateId}: requires at least one effect`)
    }
  }
  return errors
}

export function applyRegionalMutationOverlay(
  application: RegionalMutationApplication,
  registry: readonly EnvironmentalMutationTemplate[],
): {
  readonly regionId: string
  readonly appliedTemplates: readonly EnvironmentalMutationTemplate[]
  readonly speciesBaselines: readonly string[]
  readonly hasDependency: boolean
  readonly hasMajorDrift: boolean
} {
  const regionId = requireNonEmpty(application.regionId, 'regionId')
  const byId = new Map(registry.map((t) => [t.templateId, t]))
  const applied: EnvironmentalMutationTemplate[] = []
  for (const id of application.templateIds) {
    const template = byId.get(id)
    if (!template) {
      throw new Error(`unknown mutation template: ${id}`)
    }
    applied.push(template)
  }
  if (applied.length === 0) {
    throw new Error('regional application requires at least one template')
  }
  const speciesBaselines = application.speciesBaselines.map((s) => requireNonEmpty(s, 'speciesBaseline'))
  if (speciesBaselines.length === 0) {
    throw new Error('regional application requires at least one species baseline')
  }
  const hasDependency = applied.some((t) => t.createsDependency)
  const hasMajorDrift = applied.some((t) => t.majorBehaviorDrift)
  return Object.freeze({
    regionId,
    appliedTemplates: Object.freeze(applied),
    speciesBaselines: Object.freeze(speciesBaselines),
    hasDependency,
    hasMajorDrift,
  })
}
