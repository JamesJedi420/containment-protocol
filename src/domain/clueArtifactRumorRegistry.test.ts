import { describe, expect, it } from 'vitest'
import {
  validateClueArtifact,
  validateRumorPacket,
  rumorQuality,
  CLUE_ARTIFACT_FIXTURE,
  RUMOR_PACKET_FIXTURE,
} from './clueArtifactRumorRegistry'

describe('clueArtifactRumorRegistry', () => {
  it('validates a player-facing clue artifact distinct from internal truth', () => {
    const result = validateClueArtifact(CLUE_ARTIFACT_FIXTURE[0])
    expect(result.valid).toBe(true)
    expect(CLUE_ARTIFACT_FIXTURE[0].internalTruthRef).toBeDefined()
  })

  it('validates a rumor packet with mixed truth claims', () => {
    const result = validateRumorPacket(RUMOR_PACKET_FIXTURE[0])
    expect(result.valid).toBe(true)
    const truths = RUMOR_PACKET_FIXTURE[0].claims.map((c) => c.truth)
    expect(truths).toEqual(['true', 'false', 'inverted', 'partial'])
  })

  it('modulates rumor quality by source distance', () => {
    expect(
      rumorQuality({ ...RUMOR_PACKET_FIXTURE[0], sourceDistance: 0, specialistAccess: false })
    ).toBe('high')
    expect(
      rumorQuality({ ...RUMOR_PACKET_FIXTURE[0], sourceDistance: 4, specialistAccess: false })
    ).toBe('low')
    expect(
      rumorQuality({ ...RUMOR_PACKET_FIXTURE[0], sourceDistance: 8, specialistAccess: false })
    ).toBe('unreliable')
  })

  it('raises quality for specialist access', () => {
    expect(
      rumorQuality({ ...RUMOR_PACKET_FIXTURE[0], sourceDistance: 10, specialistAccess: true })
    ).toBe('high')
  })

  it('rejects malformed artifacts', () => {
    const artifact = CLUE_ARTIFACT_FIXTURE[0]
    expect(validateClueArtifact({ ...artifact, internalTruthRef: undefined }).valid).toBe(true)
    expect(
      validateClueArtifact({ ...artifact, id: 'bad', internalTruthRef: 'site:alpha' })
    ).toEqual({
      valid: false,
      issues: [
        { code: 'invalid_artifact_id', field: 'id' },
        { code: 'invalid_internal_truth_ref', field: 'internalTruthRef' },
      ],
    })
    expect(
      validateRumorPacket({ ...RUMOR_PACKET_FIXTURE[0], claims: [], sourceDistance: NaN })
    ).toEqual({
      valid: false,
      issues: [
        { code: 'invalid_claims', field: 'claims' },
        { code: 'invalid_source_distance', field: 'sourceDistance' },
      ],
    })
  })
})
