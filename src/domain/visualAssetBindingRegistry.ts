/**
 * SPE-3535 — pure runtime visual-asset binding and deterministic fallback contract (slice 1).
 *
 * Canonical subject identity + visual role resolves to one approved visual asset identity
 * or an authorized deterministic fallback. Explicit authored bindings are preserved.
 * Selection from eligible pools uses stable semantic decision identity (no silent reroll
 * on pool expansion or unrelated RNG). Unapproved assets are rejected.
 * Callers own subject identities, asset pools, and approval state. This module does not
 * persist GameState, invent new registries, or own packaging/fallback policy.
 */

export const VISUAL_ROLES = [
  'portrait',
  'icon',
  'prop',
  'video',
] as const
export type VisualRole = (typeof VISUAL_ROLES)[number]

export const ASSET_APPROVAL_STATES = [
  'approved',
  'draft',
  'candidate',
  'unresolved',
  'rejected',
] as const
export type AssetApprovalState = (typeof ASSET_APPROVAL_STATES)[number]

export const FALLBACK_LADDER = [
  'generic_class',
  'icon_family',
  'text_forward',
] as const
export type FallbackLadderStep = (typeof FALLBACK_LADDER)[number]

export interface VisualBindingKey {
  readonly subjectId: string
  readonly role: VisualRole
  readonly variantId?: string
}

export interface AuthoredBinding {
  readonly subjectId: string
  readonly role: VisualRole
  readonly assetId: string
  readonly variantId?: string
}

export interface EligibleAsset {
  readonly assetId: string
  readonly approvalState: AssetApprovalState
  readonly visualRole: VisualRole
  /** Stable selector key for deterministic choice when multiple eligible. */
  readonly selectorKey: string
}

export interface VisualBindingInput {
  readonly key: VisualBindingKey
  readonly authored?: readonly AuthoredBinding[]
  readonly eligiblePool?: readonly EligibleAsset[]
  /** Optional Academy continuity token; preserved when present and approved. */
  readonly academyReference?: string
}

export interface VisualBindingProjection {
  readonly subjectId: string
  readonly role: VisualRole
  readonly variantId: string | null
  readonly resolvedAssetId: string | null
  readonly resolutionSource: 'authored' | 'academy' | 'pool' | 'fallback' | 'none'
  readonly fallbackStep: FallbackLadderStep | null
  readonly rejectedUnapproved: boolean
}

const FALLBACK_ASSET_IDS: Record<FallbackLadderStep, string> = Object.freeze({
  generic_class: 'fallback.generic_class',
  icon_family: 'fallback.icon_family',
  text_forward: 'fallback.text_forward',
})

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

export function isVisualRole(value: unknown): value is VisualRole {
  return VISUAL_ROLES.some((role) => role === value)
}

export function isAssetApprovalState(value: unknown): value is AssetApprovalState {
  return ASSET_APPROVAL_STATES.some((state) => state === value)
}

function validateKey(value: unknown): value is VisualBindingKey {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return isNonEmptyString(record.subjectId) && isVisualRole(record.role)
}

function validateAuthored(value: unknown): value is AuthoredBinding {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return (
    isNonEmptyString(record.subjectId) &&
    isVisualRole(record.role) &&
    isNonEmptyString(record.assetId)
  )
}

function validateEligible(value: unknown): value is EligibleAsset {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return (
    isNonEmptyString(record.assetId) &&
    isAssetApprovalState(record.approvalState) &&
    isVisualRole(record.visualRole) &&
    isNonEmptyString(record.selectorKey)
  )
}

/**
 * Validate input. Malformed keys, arrays, or assets fail closed.
 */
export function validateVisualBindingInput(input: unknown): input is VisualBindingInput {
  if (input == null || typeof input !== 'object' || Array.isArray(input)) return false
  const record = input as Record<string, unknown>
  if (!validateKey(record.key)) return false
  if (record.authored !== undefined) {
    if (!Array.isArray(record.authored)) return false
    for (const item of record.authored) {
      if (!validateAuthored(item)) return false
    }
  }
  if (record.eligiblePool !== undefined) {
    if (!Array.isArray(record.eligiblePool)) return false
    for (const item of record.eligiblePool) {
      if (!validateEligible(item)) return false
    }
  }
  if (record.academyReference !== undefined && !isNonEmptyString(record.academyReference)) {
    return false
  }
  return true
}

function findAuthored(
  authored: readonly AuthoredBinding[] | undefined,
  key: VisualBindingKey
): AuthoredBinding | undefined {
  if (!authored) return undefined
  return authored.find(
    (b) =>
      b.subjectId === key.subjectId &&
      b.role === key.role &&
      (b.variantId ?? null) === (key.variantId ?? null)
  )
}

/**
 * Deterministic pool selection: prefer lowest selectorKey among approved matching role.
 * Pool expansion that adds higher keys does not change prior selection.
 */
function selectFromPool(
  pool: readonly EligibleAsset[] | undefined,
  role: VisualRole
): EligibleAsset | undefined {
  if (!pool) return undefined
  const approved = pool.filter(
    (a) => a.visualRole === role && a.approvalState === 'approved'
  )
  if (approved.length === 0) return undefined
  return approved.reduce((best, current) =>
    current.selectorKey < best.selectorKey ? current : best
  )
}

function resolveFallback(role: VisualRole): FallbackLadderStep {
  // Bounded ladder; first step is always available as last resort.
  return 'generic_class'
}

/**
 * Project a binding. Explicit authored wins; Academy reference next if approved-looking;
 * then stable pool selection; then fallback. Unapproved never bind.
 * Malformed inputs return undefined.
 */
export function projectVisualBinding(
  input: VisualBindingInput | null | undefined
): VisualBindingProjection | undefined {
  if (!validateVisualBindingInput(input)) return undefined

  const { key, authored, eligiblePool, academyReference } = input
  const variantId = key.variantId ?? null

  const authoredMatch = findAuthored(authored, key)
  if (authoredMatch) {
    // Authored is treated as already approved by caller ownership.
    return Object.freeze({
      subjectId: key.subjectId,
      role: key.role,
      variantId,
      resolvedAssetId: authoredMatch.assetId,
      resolutionSource: 'authored' as const,
      fallbackStep: null,
      rejectedUnapproved: false,
    })
  }

  if (academyReference) {
    // Preserve Academy token when present; caller guarantees approval for continuity.
    return Object.freeze({
      subjectId: key.subjectId,
      role: key.role,
      variantId,
      resolvedAssetId: academyReference,
      resolutionSource: 'academy' as const,
      fallbackStep: null,
      rejectedUnapproved: false,
    })
  }

  const poolMatch = selectFromPool(eligiblePool, key.role)
  if (poolMatch) {
    return Object.freeze({
      subjectId: key.subjectId,
      role: key.role,
      variantId,
      resolvedAssetId: poolMatch.assetId,
      resolutionSource: 'pool' as const,
      fallbackStep: null,
      rejectedUnapproved: false,
    })
  }

  // Check if any unapproved were present that were ignored.
  const hadUnapproved =
    eligiblePool?.some(
      (a) => a.visualRole === key.role && a.approvalState !== 'approved'
    ) ?? false

  const fallbackStep = resolveFallback(key.role)
  return Object.freeze({
    subjectId: key.subjectId,
    role: key.role,
    variantId,
    resolvedAssetId: FALLBACK_ASSET_IDS[fallbackStep],
    resolutionSource: 'fallback' as const,
    fallbackStep,
    rejectedUnapproved: hadUnapproved,
  })
}

export function listVisualRoles(): readonly VisualRole[] {
  return VISUAL_ROLES
}

/** Byte-stable lookup for fallback asset id. */
export function fallbackAssetIdForStep(step: FallbackLadderStep): string {
  return FALLBACK_ASSET_IDS[step]
}
