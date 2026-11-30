/**
 * SPE-1123 — fallible option-space projection (slice 1).
 *
 * Pure deterministic projection of perceived, blocked, unknown, and falsely
 * perceived options. Does not own actual availability, knowledge, or burned-option
 * truth (those remain with SPE-3308 and other owners). No GameState field.
 */

export const FALLIBLE_OPTION_SPACE_PROJECTION_OWNER = 'SPE-1123' as const

export type OptionProjectionBand = 'perceived' | 'blocked' | 'unknown' | 'false'

export interface AuthoritativeOptionAvailability {
  readonly optionId: string
  readonly label: string
  readonly actuallyAvailable: boolean
  readonly burnedOrExhausted?: boolean
  readonly hiddenCause?: string
}

export interface OptionVisibilityContext {
  readonly knowledgeLevel: 'none' | 'partial' | 'full'
  readonly misinformationPresent: boolean
  readonly fearOrCoercionPressure?: boolean
}

export interface ProjectedOption {
  readonly optionId: string
  readonly label: string
  readonly projection: OptionProjectionBand
  readonly explanation?: string
  readonly actualAvailabilityHidden: boolean
}

const BANDS: readonly OptionProjectionBand[] = ['perceived', 'blocked', 'unknown', 'false']

function isBand(value: unknown): value is OptionProjectionBand {
  return typeof value === 'string' && (BANDS as readonly string[]).includes(value)
}

function requireNonEmpty(value: string, label: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new Error(`option-space ${label} is required`)
  return trimmed
}

/**
 * Project one authoritative option into a visibility-appropriate band.
 * Does not leak hiddenCause or burned provenance.
 */
export function projectOption(
  availability: AuthoritativeOptionAvailability,
  context: OptionVisibilityContext,
): ProjectedOption {
  const optionId = requireNonEmpty(availability.optionId, 'optionId')
  const label = requireNonEmpty(availability.label, 'label')

  let projection: OptionProjectionBand
  let explanation: string | undefined
  const actualAvailabilityHidden = true

  if (context.knowledgeLevel === 'none') {
    projection = 'unknown'
    explanation = 'no current knowledge of this approach'
  } else if (context.misinformationPresent && availability.actuallyAvailable) {
    projection = 'false'
    explanation = 'falsely perceived as unavailable or altered'
  } else if (!availability.actuallyAvailable || availability.burnedOrExhausted) {
    projection = context.knowledgeLevel === 'full' ? 'blocked' : 'unknown'
    explanation = projection === 'blocked' ? 'currently blocked' : undefined
  } else if (context.knowledgeLevel === 'full') {
    projection = 'perceived'
    explanation = 'available under current conditions'
  } else {
    projection = 'perceived'
    explanation = 'partially perceived as available'
  }

  if (context.fearOrCoercionPressure && projection === 'perceived') {
    projection = 'blocked'
    explanation = 'pressure suppresses perceived availability'
  }

  return {
    optionId,
    label,
    projection,
    explanation,
    actualAvailabilityHidden,
  }
}

/**
 * Project a small set of options. Deterministic, order-preserving.
 */
export function projectOptionSpace(
  options: readonly AuthoritativeOptionAvailability[],
  context: OptionVisibilityContext,
): readonly ProjectedOption[] {
  return options.map((opt) => projectOption(opt, context))
}

/**
 * Fail-closed validation for a projected option record.
 */
export function validateProjectedOption(record: ProjectedOption): readonly string[] {
  const errors: string[] = []
  if (!record.optionId?.trim()) errors.push('optionId required')
  if (!record.label?.trim()) errors.push('label required')
  if (!isBand(record.projection)) errors.push('invalid projection band')
  if (record.actualAvailabilityHidden !== true) errors.push('must hide actual availability')
  return errors
}
