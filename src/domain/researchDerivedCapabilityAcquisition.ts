/**
 * SPE-3782 slice 1: pure deterministic research-derived capability acquisition boundary.
 *
 * Maps an eligible research milestone completion to a single capability acquisition record.
 * Does not create a second research queue, registry, knowledge model, or action resolver.
 * Preserves source identity and provenance. Operational readiness is evaluated separately.
 */

export type ResearchMilestoneId = string
export type CapabilityId = string
export type ActorId = string

export interface ResearchMilestoneCompletion {
  readonly milestoneId: ResearchMilestoneId
  readonly projectId: string
  readonly outputType: 'capability_definition'
  readonly capabilityId: CapabilityId
  readonly completedAtTick: number
  readonly sourceProvenance: readonly string[]
}

export interface CapabilityAcquisitionRecord {
  readonly capabilityId: CapabilityId
  readonly acquiredFromMilestoneId: ResearchMilestoneId
  readonly acquiredAtTick: number
  readonly sourceProvenance: readonly string[]
  readonly known: true
  readonly operationallyReady: false
}

export type AcquisitionErrorCode =
  | 'missing_milestone'
  | 'invalid_output_type'
  | 'missing_capability_id'
  | 'duplicate_acquisition'
  | 'invalid_tick'

export interface AcquisitionResult {
  readonly ok: boolean
  readonly record?: CapabilityAcquisitionRecord
  readonly error?: AcquisitionErrorCode
}

export function acquireCapabilityFromResearchMilestone(
  completion: ResearchMilestoneCompletion | null | undefined,
  existingAcquisitions: readonly CapabilityAcquisitionRecord[] = [],
): AcquisitionResult {
  if (!completion) {
    return { ok: false, error: 'missing_milestone' }
  }
  if (completion.outputType !== 'capability_definition') {
    return { ok: false, error: 'invalid_output_type' }
  }
  if (!completion.capabilityId || completion.capabilityId.trim() === '') {
    return { ok: false, error: 'missing_capability_id' }
  }
  if (typeof completion.completedAtTick !== 'number' || completion.completedAtTick < 0) {
    return { ok: false, error: 'invalid_tick' }
  }
  const already = existingAcquisitions.some(
    (a) => a.capabilityId === completion.capabilityId,
  )
  if (already) {
    return { ok: false, error: 'duplicate_acquisition' }
  }
  const record: CapabilityAcquisitionRecord = {
    capabilityId: completion.capabilityId.trim(),
    acquiredFromMilestoneId: completion.milestoneId,
    acquiredAtTick: completion.completedAtTick,
    sourceProvenance: [...completion.sourceProvenance],
    known: true,
    operationallyReady: false,
  }
  return { ok: true, record }
}
