/**
 * SPE-774 — one-way perimeter wards and asymmetric barrier logic (slice 1).
 *
 * Pure registry for fixed-perimeter wards with directional blocking.
 * No simulation engine, no GameState mutation. Caller owns placement and effects.
 */

export const ONE_WAY_PERIMETER_WARD_REGISTRY_OWNER = 'SPE-774' as const

export type WardDirection = 'inbound' | 'outbound' | 'both' | 'none'

export type PerimeterGeometry =
  | 'circle'
  | 'room-perimeter'
  | 'sanctum-border'
  | 'traced-line'
  | 'fixed-surface'

export interface OneWayPerimeterWard {
  readonly wardId: string
  readonly label: string
  readonly geometry: PerimeterGeometry
  /** Direction blocked for effects/entities. */
  readonly blockedDirection: WardDirection
  readonly allowsInteriorOperation: boolean
  readonly bypassCondition?: string
}

export interface WardResolutionInput {
  readonly ward: OneWayPerimeterWard
  readonly approachDirection: 'inbound' | 'outbound'
  readonly hasBypass?: boolean
}

export interface WardFacts {
  readonly wardId: string
  readonly blocksApproach: boolean
  readonly geometry: PerimeterGeometry
  readonly allowsInterior: boolean
}

const DIRECTIONS: readonly WardDirection[] = ['inbound', 'outbound', 'both', 'none']
const GEOMETRIES: readonly PerimeterGeometry[] = [
  'circle',
  'room-perimeter',
  'sanctum-border',
  'traced-line',
  'fixed-surface',
]

function isWardDirection(value: unknown): value is WardDirection {
  return typeof value === 'string' && (DIRECTIONS as readonly string[]).includes(value)
}

function isPerimeterGeometry(value: unknown): value is PerimeterGeometry {
  return typeof value === 'string' && (GEOMETRIES as readonly string[]).includes(value)
}

function requireNonEmpty(value: string, label: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new Error(`one-way ward ${label} is required`)
  return trimmed
}

export function createOneWayPerimeterWard(
  input: OneWayPerimeterWard,
): OneWayPerimeterWard {
  const wardId = requireNonEmpty(input.wardId, 'wardId')
  const label = requireNonEmpty(input.label, 'label')
  if (!isPerimeterGeometry(input.geometry)) {
    throw new Error('one-way ward geometry is invalid')
  }
  if (!isWardDirection(input.blockedDirection)) {
    throw new Error('one-way ward blockedDirection is invalid')
  }

  const bypassCondition = input.bypassCondition?.trim() || undefined

  return Object.freeze({
    wardId,
    label,
    geometry: input.geometry,
    blockedDirection: input.blockedDirection,
    allowsInteriorOperation: input.allowsInteriorOperation === true,
    ...(bypassCondition ? { bypassCondition } : {}),
  })
}

export function validateOneWayPerimeterWardRegistry(
  wards: readonly OneWayPerimeterWard[],
): string[] {
  const errors: string[] = []
  const seen = new Set<string>()
  for (const ward of wards) {
    if (seen.has(ward.wardId)) {
      errors.push(`duplicate wardId: ${ward.wardId}`)
    }
    seen.add(ward.wardId)
    if (!ward.wardId.trim()) errors.push('missing wardId')
    if (!ward.label.trim()) errors.push(`${ward.wardId}: missing label`)
    if (!isPerimeterGeometry(ward.geometry)) {
      errors.push(`${ward.wardId}: invalid geometry`)
    }
    if (!isWardDirection(ward.blockedDirection)) {
      errors.push(`${ward.wardId}: invalid blockedDirection`)
    }
  }
  return errors
}

export function resolveWardFacts(input: WardResolutionInput): WardFacts {
  const { ward, approachDirection, hasBypass } = input
  let blocksApproach = false

  if (!hasBypass) {
    if (ward.blockedDirection === 'both') {
      blocksApproach = true
    } else if (ward.blockedDirection === approachDirection) {
      blocksApproach = true
    }
  }

  return Object.freeze({
    wardId: ward.wardId,
    blocksApproach,
    geometry: ward.geometry,
    allowsInterior: ward.allowsInteriorOperation,
  })
}
