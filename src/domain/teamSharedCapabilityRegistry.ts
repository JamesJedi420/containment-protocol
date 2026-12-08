/**
 * SPE-2199 — team-shared capability access registry (slice 1).
 *
 * Pure deterministic contract for temporary capability grants from one actor
 * or asset to eligible allies. Grants are inspectable, revocable, and never
 * become permanent progression or ownership transfer.
 *
 * Non-goals: GameState persistence, UI, full action economy engine, cohesion
 * systems, or permanent skill transfer.
 */

export const TEAM_SHARED_CAPABILITY_REGISTRY_OWNER = 'SPE-2199' as const
export const TEAM_SHARED_CAPABILITY_SCHEMA_VERSION = 'spe-2199.v1' as const

export const GRANT_MECHANISMS = [
  'close_coordination',
  'linked_equipment',
  'shared_sensor_feed',
  'synchronized_training',
  'command_protocol',
  'specialist_supervision',
  'explicit_team_procedure',
] as const
export type GrantMechanism = (typeof GRANT_MECHANISMS)[number]

export const GRANT_REASON_CODES = [
  'grant_eligible',
  'denied_ineligible_recipient',
  'denied_source_unavailable',
  'denied_link_broken',
  'denied_proximity_required',
  'denied_action_cost',
  'denied_concurrent_limit',
  'denied_capability_restriction',
  'revoked_source_unavailable',
  'revoked_link_broken',
  'revoked_team_separated',
  'revoked_equipment_failed',
  'revoked_expired',
  'degraded_partial_link',
] as const
export type GrantReasonCode = (typeof GRANT_REASON_CODES)[number]

export interface SharedCapabilityGrant {
  readonly grantId: string
  readonly sourceActorOrAssetId: string
  readonly capabilityRef: string
  readonly eligibleRecipientIds: readonly string[]
  readonly mechanism: GrantMechanism
  readonly requiresProximityOrLink: boolean
  readonly actionCost: number
  readonly durationWeeks: number
  readonly concurrentUseLimit: number
  readonly lossConditions: readonly string[]
}

export interface GrantAccessEvaluation {
  readonly grantId: string
  readonly recipientId: string
  readonly hasAccess: boolean
  readonly reasonCodes: readonly GrantReasonCode[]
  readonly remainingConcurrentSlots: number
}

const FORBIDDEN_IDS = new Set(['__proto__', 'constructor', 'prototype'])

function isSafeId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && !FORBIDDEN_IDS.has(value.trim())
}

function isGrantMechanism(value: unknown): value is GrantMechanism {
  return typeof value === 'string' && (GRANT_MECHANISMS as readonly string[]).includes(value)
}

export function createSharedCapabilityGrant(
  input: Omit<SharedCapabilityGrant, never> & { grantId: string }
): SharedCapabilityGrant {
  if (!isSafeId(input.grantId)) throw new Error('grantId required')
  if (!isSafeId(input.sourceActorOrAssetId)) throw new Error('sourceActorOrAssetId required')
  if (!isSafeId(input.capabilityRef)) throw new Error('capabilityRef required')
  if (!Array.isArray(input.eligibleRecipientIds) || input.eligibleRecipientIds.length === 0) {
    throw new Error('eligibleRecipientIds required')
  }
  for (const id of input.eligibleRecipientIds) {
    if (!isSafeId(id)) throw new Error('invalid recipient id')
  }
  if (!isGrantMechanism(input.mechanism)) throw new Error('invalid mechanism')
  if (typeof input.actionCost !== 'number' || input.actionCost < 0) throw new Error('invalid actionCost')
  if (typeof input.durationWeeks !== 'number' || input.durationWeeks < 0) throw new Error('invalid durationWeeks')
  if (typeof input.concurrentUseLimit !== 'number' || input.concurrentUseLimit < 1) {
    throw new Error('invalid concurrentUseLimit')
  }

  return Object.freeze({
    grantId: input.grantId.trim(),
    sourceActorOrAssetId: input.sourceActorOrAssetId.trim(),
    capabilityRef: input.capabilityRef.trim(),
    eligibleRecipientIds: Object.freeze([...input.eligibleRecipientIds].map((id) => id.trim())),
    mechanism: input.mechanism,
    requiresProximityOrLink: input.requiresProximityOrLink === true,
    actionCost: Math.trunc(input.actionCost),
    durationWeeks: Math.trunc(input.durationWeeks),
    concurrentUseLimit: Math.trunc(input.concurrentUseLimit),
    lossConditions: Object.freeze([...(input.lossConditions ?? [])]),
  })
}

export function evaluateGrantAccess(input: {
  readonly grant: SharedCapabilityGrant
  readonly recipientId: string
  readonly sourceAvailable: boolean
  readonly linkIntact: boolean
  readonly withinProximity: boolean
  readonly currentConcurrentUses: number
  readonly actionEconomyAvailable: boolean
  readonly weeksElapsed: number
}): GrantAccessEvaluation {
  const reasons: GrantReasonCode[] = []
  const recipientEligible = input.grant.eligibleRecipientIds.includes(input.recipientId.trim())
  if (!recipientEligible) reasons.push('denied_ineligible_recipient')
  if (!input.sourceAvailable) reasons.push('denied_source_unavailable')
  if (input.grant.requiresProximityOrLink && !input.linkIntact) reasons.push('denied_link_broken')
  if (input.grant.requiresProximityOrLink && !input.withinProximity) reasons.push('denied_proximity_required')
  if (input.currentConcurrentUses >= input.grant.concurrentUseLimit) reasons.push('denied_concurrent_limit')
  if (!input.actionEconomyAvailable && input.grant.actionCost > 0) reasons.push('denied_action_cost')
  if (input.weeksElapsed > input.grant.durationWeeks) reasons.push('revoked_expired')

  const hasAccess = reasons.length === 0
  if (hasAccess) reasons.push('grant_eligible')

  return Object.freeze({
    grantId: input.grant.grantId,
    recipientId: input.recipientId.trim(),
    hasAccess,
    reasonCodes: Object.freeze(reasons),
    remainingConcurrentSlots: Math.max(0, input.grant.concurrentUseLimit - input.currentConcurrentUses),
  })
}

export function revokeGrant(input: {
  readonly grant: SharedCapabilityGrant
  readonly reason: GrantReasonCode
}): { readonly revoked: true; readonly reasonCode: GrantReasonCode } {
  return Object.freeze({ revoked: true, reasonCode: input.reason })
}
