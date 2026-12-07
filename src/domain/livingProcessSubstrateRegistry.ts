/**
 * SPE-1112 — living-process substrate schema (slice 1).
 *
 * Pure registry for compact process packets so anomalies, constructs,
 * synthetic organisms, and comparable entities can be authored through one
 * substrate-aware contract. No universal life simulator, no biological
 * default, no GameState mutation. Identity persistence across substrate
 * changes is represented by stable processIdentityId.
 */

export const LIVING_PROCESS_SUBSTRATE_REGISTRY_OWNER = 'SPE-1112' as const

export type SubstrateClass =
  | 'digital'
  | 'mechanical'
  | 'biochemical'
  | 'ritual-symbolic'
  | 'document'
  | 'signal'
  | 'spatial'
  | 'social'
  | 'hybrid'

export type PersistenceMode = 'ephemeral' | 'durable' | 'transferable' | 'copyable'

export type ActivationMode = 'passive' | 'triggered' | 'continuous' | 'conditional'

export type SensingMode = 'none' | 'local' | 'proximal' | 'directed' | 'broadcast'

export type ReplicationClass = 'none' | 'limited' | 'unbounded' | 'host-dependent'

export type MutationClass = 'stable' | 'gradual' | 'rapid' | 'catastrophic'

export type LearningClass = 'none' | 'associative' | 'adaptive' | 'recursive'

export type MaturityState = 'newborn' | 'immature' | 'mature' | 'degraded' | 'unstable'

export type CareBurden = 'none' | 'low' | 'moderate' | 'high' | 'intensive'

export interface LivingProcessPacket {
  readonly processIdentityId: string
  readonly label: string
  readonly substrateClass: SubstrateClass
  readonly persistenceMode: PersistenceMode
  readonly activationMode: ActivationMode
  readonly sensingMode: SensingMode
  readonly resourceDependency: string
  readonly replicationClass: ReplicationClass
  readonly mutationClass: MutationClass
  readonly learningClass: LearningClass
  readonly degradationPath: string
  readonly containmentVulnerabilities: readonly string[]
  readonly maturityState?: MaturityState
  readonly careBurden?: CareBurden
  /** Stable identity preserved across substrate/host transfers. */
  readonly identityStableAcrossTransfer: boolean
}

const SUBSTRATE_CLASSES: readonly SubstrateClass[] = [
  'digital',
  'mechanical',
  'biochemical',
  'ritual-symbolic',
  'document',
  'signal',
  'spatial',
  'social',
  'hybrid',
]

function isSubstrateClass(value: unknown): value is SubstrateClass {
  return typeof value === 'string' && (SUBSTRATE_CLASSES as readonly string[]).includes(value)
}

function requireNonEmpty(value: string, label: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new Error(`living process ${label} is required`)
  return trimmed
}

/**
 * Fail-closed create for one living-process packet.
 */
export function createLivingProcessPacket(input: LivingProcessPacket): LivingProcessPacket {
  const processIdentityId = requireNonEmpty(input.processIdentityId, 'processIdentityId')
  const label = requireNonEmpty(input.label, 'label')
  if (!isSubstrateClass(input.substrateClass)) {
    throw new Error('living process substrateClass is invalid')
  }
  const resourceDependency = requireNonEmpty(input.resourceDependency, 'resourceDependency')
  const degradationPath = requireNonEmpty(input.degradationPath, 'degradationPath')

  const vulnerabilities = input.containmentVulnerabilities.map((v) => {
    const t = v.trim()
    if (!t) throw new Error('living process containmentVulnerabilities entries must be non-empty')
    return t
  })

  return Object.freeze({
    processIdentityId,
    label,
    substrateClass: input.substrateClass,
    persistenceMode: input.persistenceMode,
    activationMode: input.activationMode,
    sensingMode: input.sensingMode,
    resourceDependency,
    replicationClass: input.replicationClass,
    mutationClass: input.mutationClass,
    learningClass: input.learningClass,
    degradationPath,
    containmentVulnerabilities: Object.freeze([...vulnerabilities]),
    ...(input.maturityState ? { maturityState: input.maturityState } : {}),
    ...(input.careBurden ? { careBurden: input.careBurden } : {}),
    identityStableAcrossTransfer: input.identityStableAcrossTransfer === true,
  })
}

/**
 * Validate uniqueness and required fields across a registry set.
 */
export function validateLivingProcessRegistry(packets: readonly LivingProcessPacket[]): string[] {
  const errors: string[] = []
  const seen = new Set<string>()
  for (const packet of packets) {
    if (seen.has(packet.processIdentityId)) {
      errors.push(`duplicate processIdentityId: ${packet.processIdentityId}`)
    }
    seen.add(packet.processIdentityId)
    if (!packet.processIdentityId.trim()) errors.push('missing processIdentityId')
    if (!packet.label.trim()) errors.push(`${packet.processIdentityId}: missing label`)
    if (!isSubstrateClass(packet.substrateClass)) {
      errors.push(`${packet.processIdentityId}: invalid substrateClass`)
    }
    if (!packet.resourceDependency.trim()) {
      errors.push(`${packet.processIdentityId}: missing resourceDependency`)
    }
    if (!packet.degradationPath.trim()) {
      errors.push(`${packet.processIdentityId}: missing degradationPath`)
    }
  }
  return errors
}

/**
 * Resolve substrate-specific containment consequence difference.
 * Example: digital may allow isolation via air-gap; biochemical may not.
 */
export function resolveContainmentConsequence(
  packet: LivingProcessPacket,
  option: string,
): { legal: boolean; reason: string } {
  const opt = option.trim().toLowerCase()
  if (packet.substrateClass === 'digital' && opt === 'air-gap-isolation') {
    return { legal: true, reason: 'digital substrate supports air-gap isolation' }
  }
  if (packet.substrateClass === 'biochemical' && opt === 'air-gap-isolation') {
    return { legal: false, reason: 'biochemical substrate not contained by air-gap' }
  }
  return { legal: true, reason: 'no substrate-specific prohibition for this option' }
}
