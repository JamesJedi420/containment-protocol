import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  deriveNegotiationProgress,
  projectHandoffTargets,
  validateNegotiationChallenge,
  type NegotiationChallengePacket,
} from '../domain/multiFactionNegotiationChallengeRegistry'

const validPacket: NegotiationChallengePacket = {
  id: 'neg-001',
  label: 'Border access negotiation',
  participants: [
    {
      participantRef: 'rep-a',
      factionRef: 'faction-north',
      claimedAuthority: 'negotiate_only',
      canFinalizeBinding: false,
      ratificationRequirement: 'required',
    },
    {
      participantRef: 'rep-b',
      factionRef: 'faction-south',
      claimedAuthority: 'bind_faction',
      verifiedAuthorityScopeRef: 'auth-scope-b',
      canFinalizeBinding: true,
      ratificationRequirement: 'none',
    },
  ],
  positions: [
    {
      participantRef: 'rep-a',
      positionSummary: 'Limited transit corridor',
      demands: ['weekly inspection'],
      redLines: ['permanent base'],
      concessionsOffered: ['reduced tariff'],
    },
    {
      participantRef: 'rep-b',
      positionSummary: 'Open corridor with joint patrol',
      demands: ['shared sensor access'],
      redLines: ['unilateral closure'],
      concessionsOffered: ['emergency access'],
    },
  ],
  leverageInputs: ['shared logistics pressure'],
  progressState: 'opened',
  handoffTargets: ['SPE-1495', 'SPE-788'],
}

describe('multiFactionNegotiationChallengeRegistry', () => {
  it('validates a multi-faction packet with distinct positions, demands, red lines, and concessions', () => {
    const result = validateNegotiationChallenge(validPacket)
    expect(result.valid).toBe(true)
    expect(result.issues).toEqual([])
  })

  it('rejects empty participants and missing positions', () => {
    const empty = { ...validPacket, participants: [], positions: [] }
    const result = validateNegotiationChallenge(empty)
    expect(result.valid).toBe(false)
    expect(result.issues.map((issue) => issue.code)).toContain('empty_participants')
  })

  it('rejects binding finalization without ratification or verified authority', () => {
    const invalid: NegotiationChallengePacket = {
      ...validPacket,
      participants: [
        {
          participantRef: 'rep-c',
          factionRef: 'faction-east',
          claimedAuthority: 'provisional_agree',
          canFinalizeBinding: true,
          ratificationRequirement: 'none',
        },
      ],
      positions: [
        {
          participantRef: 'rep-c',
          positionSummary: 'Immediate binding',
          demands: [],
          redLines: [],
          concessionsOffered: [],
        },
      ],
    }
    const result = validateNegotiationChallenge(invalid)
    expect(result.valid).toBe(false)
    expect(result.issues.map((issue) => issue.code)).toContain('invalid_ratification_for_binding')
  })

  it('derives deterministic progress without exposing hidden state', () => {
    const progress = deriveNegotiationProgress(validPacket)
    expect(['opened', 'positions_exchanged', 'concessions_pending', 'ratification_pending']).toContain(
      progress
    )
    expect(progress).toBe(deriveNegotiationProgress(validPacket))
  })

  it('projects stable handoff targets for downstream owners', () => {
    const targets = projectHandoffTargets(validPacket)
    expect(targets).toEqual(['SPE-1495', 'SPE-788'])
  })

  it('stays a pure domain registry without GameState, React, or runtime imports', () => {
    const source = readFileSync(
      resolve('src/domain/multiFactionNegotiationChallengeRegistry.ts'),
      'utf8'
    )
    expect(source).not.toMatch(/from ['"]react/)
    expect(source).not.toMatch(/GameState/)
    expect(source).not.toMatch(/from ['"].*store/)
  })
})
