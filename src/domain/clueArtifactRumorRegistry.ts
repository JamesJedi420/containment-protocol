/**
 * SPE-127 slice 1: pure clue artifact and rumor packet registry.
 *
 * Player-facing artifact clues are distinct from internal site truth. Rumor packets
 * carry per-claim truth bits (true/false/inverted/partial) and quality that varies
 * by source distance or specialist access. No GameState, no procedural prose, no
 * map rendering.
 */

export const CLUE_ARTIFACT_MEDIA = [
  'note',
  'map',
  'journal',
  'sketch',
  'photograph',
  'dossier',
  'forged_notice',
  'audio',
] as const
export type ClueArtifactMedia = (typeof CLUE_ARTIFACT_MEDIA)[number]

export const RUMOR_CLAIM_TRUTH = ['true', 'false', 'inverted', 'partial'] as const
export type RumorClaimTruth = (typeof RUMOR_CLAIM_TRUTH)[number]

export const RUMOR_QUALITY_BANDS = ['high', 'medium', 'low', 'unreliable'] as const
export type RumorQualityBand = (typeof RUMOR_QUALITY_BANDS)[number]

export interface ClueArtifact {
  readonly id: string
  readonly siteId: string
  readonly media: ClueArtifactMedia
  readonly label: string
  readonly claim: string
  readonly provenance: string
  /** Distinct from internal site truth. */
  readonly internalTruthRef?: string
}

export interface RumorClaim {
  readonly id: string
  readonly text: string
  readonly truth: RumorClaimTruth
}

export interface RumorPacket {
  readonly id: string
  readonly artifactId: string
  readonly siteId: string
  readonly claims: readonly RumorClaim[]
  readonly sourceDistance: number
  readonly specialistAccess: boolean
}

export interface ClueArtifactValidationIssue {
  readonly code: string
  readonly field: string
}

export interface ClueArtifactValidationResult {
  readonly valid: boolean
  readonly issues: readonly ClueArtifactValidationIssue[]
}

const MEDIA_SET: ReadonlySet<string> = new Set(CLUE_ARTIFACT_MEDIA)
const TRUTH_SET: ReadonlySet<string> = new Set(RUMOR_CLAIM_TRUTH)
const ARTIFACT_ID = /^clue-artifact:[a-z0-9]+(?:-[a-z0-9]+)*$/
const PACKET_ID = /^rumor-packet:[a-z0-9]+(?:-[a-z0-9]+)*$/
const CLAIM_ID = /^rumor-claim:[a-z0-9]+(?:-[a-z0-9]+)*$/
const SITE_ID = /^site:[a-z0-9]+(?:-[a-z0-9]+)*$/
const TRUTH_REF = /^truth:[a-z0-9]+(?:-[a-z0-9]+)*$/

function token(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function issuesResult(issues: ClueArtifactValidationIssue[]): ClueArtifactValidationResult {
  return Object.freeze({
    valid: issues.length === 0,
    issues: Object.freeze(issues.map((i) => Object.freeze({ ...i }))),
  })
}

export function validateClueArtifact(input: unknown): ClueArtifactValidationResult {
  const issues: ClueArtifactValidationIssue[] = []
  if (!isPlainRecord(input)) {
    return issuesResult([{ code: 'invalid_artifact', field: 'artifact' }])
  }
  const id = token(input.id)
  if (!ARTIFACT_ID.test(id)) issues.push({ code: 'invalid_artifact_id', field: 'id' })
  const siteId = token(input.siteId)
  if (!SITE_ID.test(siteId)) issues.push({ code: 'invalid_site_id', field: 'siteId' })
  const media = token(input.media)
  if (!MEDIA_SET.has(media)) issues.push({ code: 'unknown_media', field: 'media' })
  const label = token(input.label)
  if (!label || label.length > 120) issues.push({ code: 'invalid_label', field: 'label' })
  const claim = token(input.claim)
  if (!claim || claim.length > 240) issues.push({ code: 'invalid_claim', field: 'claim' })
  const provenance = token(input.provenance)
  if (!provenance || provenance.length > 120)
    issues.push({ code: 'invalid_provenance', field: 'provenance' })
  if (input.internalTruthRef !== undefined && !TRUTH_REF.test(token(input.internalTruthRef))) {
    issues.push({ code: 'invalid_internal_truth_ref', field: 'internalTruthRef' })
  }
  return issuesResult(issues)
}

export function validateRumorPacket(input: unknown): ClueArtifactValidationResult {
  const issues: ClueArtifactValidationIssue[] = []
  if (!isPlainRecord(input)) {
    return issuesResult([{ code: 'invalid_packet', field: 'packet' }])
  }
  const id = token(input.id)
  if (!PACKET_ID.test(id)) issues.push({ code: 'invalid_packet_id', field: 'id' })
  const artifactId = token(input.artifactId)
  if (!ARTIFACT_ID.test(artifactId))
    issues.push({ code: 'invalid_artifact_id', field: 'artifactId' })
  const siteId = token(input.siteId)
  if (!SITE_ID.test(siteId)) issues.push({ code: 'invalid_site_id', field: 'siteId' })
  if (!Array.isArray(input.claims) || input.claims.length === 0) {
    issues.push({ code: 'invalid_claims', field: 'claims' })
  } else {
    for (let i = 0; i < input.claims.length; i++) {
      const c = input.claims[i]
      if (!isPlainRecord(c)) {
        issues.push({ code: 'invalid_claim', field: `claims[${i}]` })
        continue
      }
      if (!CLAIM_ID.test(token(c.id)))
        issues.push({ code: 'invalid_claim_id', field: `claims[${i}].id` })
      if (!token(c.text) || token(c.text).length > 180)
        issues.push({ code: 'invalid_claim_text', field: `claims[${i}].text` })
      if (!TRUTH_SET.has(token(c.truth)))
        issues.push({ code: 'unknown_truth', field: `claims[${i}].truth` })
    }
  }
  if (
    typeof input.sourceDistance !== 'number' ||
    !Number.isFinite(input.sourceDistance) ||
    input.sourceDistance < 0
  ) {
    issues.push({ code: 'invalid_source_distance', field: 'sourceDistance' })
  }
  if (typeof input.specialistAccess !== 'boolean') {
    issues.push({ code: 'invalid_specialist_access', field: 'specialistAccess' })
  }
  return issuesResult(issues)
}

/** Deterministic quality from source distance and specialist access. */
export function rumorQuality(packet: RumorPacket): RumorQualityBand {
  if (packet.specialistAccess) return 'high'
  if (packet.sourceDistance <= 1) return 'high'
  if (packet.sourceDistance <= 3) return 'medium'
  if (packet.sourceDistance <= 6) return 'low'
  return 'unreliable'
}

export const CLUE_ARTIFACT_FIXTURE: readonly ClueArtifact[] = Object.freeze([
  Object.freeze({
    id: 'clue-artifact:site-alpha-journal',
    siteId: 'site:alpha',
    media: 'journal',
    label: 'smudged field journal',
    claim: 'the east gallery holds the archive',
    provenance: 'recovered from locked desk',
    internalTruthRef: 'truth:site-alpha-east-gallery',
  }),
])

export const RUMOR_PACKET_FIXTURE: readonly RumorPacket[] = Object.freeze([
  Object.freeze({
    id: 'rumor-packet:site-alpha-journal',
    artifactId: 'clue-artifact:site-alpha-journal',
    siteId: 'site:alpha',
    sourceDistance: 2,
    specialistAccess: false,
    claims: Object.freeze([
      Object.freeze({
        id: 'rumor-claim:archive-location',
        text: 'archive is in the east gallery',
        truth: 'true',
      }),
      Object.freeze({
        id: 'rumor-claim:guard-count',
        text: 'only two guards remain',
        truth: 'false',
      }),
      Object.freeze({
        id: 'rumor-claim:hazard-inverted',
        text: 'the vault is safe to enter',
        truth: 'inverted',
      }),
      Object.freeze({
        id: 'rumor-claim:partial-key',
        text: 'a key was seen near the desk',
        truth: 'partial',
      }),
    ]),
  }),
])
