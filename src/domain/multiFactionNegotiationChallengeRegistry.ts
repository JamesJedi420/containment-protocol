/**
 * SPE-2180: pure multi-faction negotiation challenge registry (slice 1).
 *
 * Bounded negotiation packet/state layer for structured multi-faction noncombat
 * conflicts. Does not own conflict lifecycle, authority graph, favor ledger,
 * relationship, or presentation.
 *
 * Non-goals: GameState persistence, UI, one-roll persuasion, second authority
 * or relationship system, omniscient projection.
 */

export type NegotiationChallengeId = string
export type ParticipantRef = string
export type FactionRef = string

export type RepresentativeAuthorityClaim =
  | 'negotiate_only'
  | 'provisional_agree'
  | 'bind_faction'
  | 'recommend_only'

export type RatificationRequirement =
  | 'none'
  | 'required'
  | 'extension_required'
  | 'additional_approver'

export interface NegotiationParticipant {
  participantRef: ParticipantRef
  factionRef: FactionRef
  claimedAuthority: RepresentativeAuthorityClaim
  verifiedAuthorityScopeRef?: string
  canFinalizeBinding: boolean
  ratificationRequirement: RatificationRequirement
}

export interface NegotiationPosition {
  participantRef: ParticipantRef
  positionSummary: string
  demands: readonly string[]
  redLines: readonly string[]
  concessionsOffered: readonly string[]
}

export type NegotiationProgressState =
  | 'opened'
  | 'positions_exchanged'
  | 'concessions_pending'
  | 'ratification_pending'
  | 'resolved'
  | 'failed'

export interface NegotiationChallengePacket {
  id: NegotiationChallengeId
  label: string
  participants: readonly NegotiationParticipant[]
  positions: readonly NegotiationPosition[]
  deadlineWeek?: number
  leverageInputs: readonly string[]
  progressState: NegotiationProgressState
  resultCode?: string
  handoffTargets: readonly string[]
}

export type NegotiationValidationIssueCode =
  | 'missing_id'
  | 'missing_label'
  | 'empty_participants'
  | 'duplicate_participant'
  | 'missing_position_for_participant'
  | 'invalid_ratification_for_binding'
  | 'franchise_token'

export interface NegotiationValidationIssue {
  code: NegotiationValidationIssueCode
  detail: string
  severity: 'error' | 'warning'
  relatedIds?: readonly string[]
}

export interface NegotiationValidationResult {
  valid: boolean
  issues: readonly NegotiationValidationIssue[]
}

const FRANCHISE_TOKEN_PATTERN =
  /\b(scp|mtf|foundation|goc|chaos insurgency)\b/i

function normalize(value: string) {
  return value.trim()
}

function tokenContainsFranchise(token: string) {
  return FRANCHISE_TOKEN_PATTERN.test(token)
}

export function validateNegotiationChallenge(
  packet: NegotiationChallengePacket
): NegotiationValidationResult {
  const issues: NegotiationValidationIssue[] = []
  const id = normalize(packet.id)
  const label = normalize(packet.label)

  if (!id) {
    issues.push({
      code: 'missing_id',
      severity: 'error',
      detail: 'Negotiation packet is missing id.',
    })
  } else if (tokenContainsFranchise(id)) {
    issues.push({
      code: 'franchise_token',
      severity: 'error',
      detail: `Negotiation id ${id} contains a franchise token.`,
      relatedIds: [id],
    })
  }

  if (!label) {
    issues.push({
      code: 'missing_label',
      severity: 'error',
      detail: 'Negotiation packet is missing label.',
      relatedIds: id ? [id] : undefined,
    })
  } else if (tokenContainsFranchise(label)) {
    issues.push({
      code: 'franchise_token',
      severity: 'error',
      detail: `Negotiation label contains a franchise token.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (packet.participants.length === 0) {
    issues.push({
      code: 'empty_participants',
      severity: 'error',
      detail: 'Negotiation packet requires at least one participant.',
      relatedIds: id ? [id] : undefined,
    })
  }

  const seenParticipants = new Set<string>()
  for (const participant of packet.participants) {
    const ref = normalize(participant.participantRef)
    if (!ref) continue
    if (seenParticipants.has(ref)) {
      issues.push({
        code: 'duplicate_participant',
        severity: 'error',
        detail: `Duplicate participant ${ref}.`,
        relatedIds: [id, ref].filter(Boolean),
      })
    }
    seenParticipants.add(ref)

    if (
      participant.canFinalizeBinding &&
      participant.ratificationRequirement === 'none' &&
      participant.claimedAuthority !== 'bind_faction'
    ) {
      issues.push({
        code: 'invalid_ratification_for_binding',
        severity: 'error',
        detail: `Participant ${ref} claims binding finalization without verified authority or ratification.`,
        relatedIds: [id, ref].filter(Boolean),
      })
    }

    for (const token of [ref, participant.factionRef, participant.verifiedAuthorityScopeRef ?? '']) {
      if (token && tokenContainsFranchise(token)) {
        issues.push({
          code: 'franchise_token',
          severity: 'error',
          detail: `Participant field contains a franchise token.`,
          relatedIds: [id, ref].filter(Boolean),
        })
      }
    }
  }

  for (const participant of packet.participants) {
    const ref = normalize(participant.participantRef)
    const hasPosition = packet.positions.some((position) => normalize(position.participantRef) === ref)
    if (!hasPosition) {
      issues.push({
        code: 'missing_position_for_participant',
        severity: 'error',
        detail: `Participant ${ref} has no position record.`,
        relatedIds: [id, ref].filter(Boolean),
      })
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  }
}

export function deriveNegotiationProgress(
  packet: NegotiationChallengePacket
): NegotiationProgressState {
  if (packet.progressState === 'resolved' || packet.progressState === 'failed') {
    return packet.progressState
  }

  const hasPositions = packet.positions.length >= packet.participants.length
  const hasConcessions = packet.positions.some((position) => position.concessionsOffered.length > 0)
  const needsRatification = packet.participants.some(
    (participant) =>
      participant.ratificationRequirement !== 'none' || !participant.canFinalizeBinding
  )

  if (!hasPositions) {
    return 'opened'
  }
  if (!hasConcessions) {
    return 'positions_exchanged'
  }
  if (needsRatification) {
    return 'ratification_pending'
  }
  return 'concessions_pending'
}

export function projectHandoffTargets(
  packet: NegotiationChallengePacket
): readonly string[] {
  // Pure handoff identifiers; actual mutation belongs to owners (SPE-1495, SPE-788, SPE-1144).
  return [...new Set(packet.handoffTargets)].sort()
}
