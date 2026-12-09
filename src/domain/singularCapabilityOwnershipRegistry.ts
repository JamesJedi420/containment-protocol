/**
 * SPE-3795 slice 1: exceptional capability ownership and singular lifecycle registry.
 *
 * Pure deterministic contract for campaign-singular exceptional capabilities.
 * Enforces at most one authoritative bearer, atomic permanent transfer,
 * extinction, and rejection of duplicate acquisition. Does not implement
 * acquisition, effects, knowledge, or persistence engines.
 */

export type SingularCapabilityId = string
export type ActorRef = string

export type OwnershipState =
  | 'unowned'
  | 'owned'
  | 'extinct'
  | 'suppressed'

export const OWNERSHIP_STATES: readonly OwnershipState[] = [
  'unowned',
  'owned',
  'extinct',
  'suppressed',
] as const

export interface SingularCapabilityOwnershipRecord {
  readonly capabilityId: SingularCapabilityId
  readonly label: string
  readonly bearerRef: ActorRef | null
  readonly state: OwnershipState
  readonly isSingular: boolean
  readonly allowsTemporaryGrant: boolean
  readonly extinct: boolean
}

export type OwnershipValidationCode =
  | 'missing_capability_id'
  | 'missing_label'
  | 'invalid_state'
  | 'owned_without_bearer'
  | 'unowned_with_bearer'
  | 'extinct_with_bearer'
  | 'non_singular_marked_singular'

export interface OwnershipValidationIssue {
  readonly code: OwnershipValidationCode
  readonly detail: string
  readonly severity: 'error'
}

export interface OwnershipValidationResult {
  readonly valid: boolean
  readonly issues: readonly OwnershipValidationIssue[]
}

export interface TransferResult {
  readonly success: boolean
  readonly newRecord: SingularCapabilityOwnershipRecord | null
  readonly reason: string
}

const STATE_SET = new Set<string>(OWNERSHIP_STATES)

function normalize(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function validateSingularOwnership(
  record: SingularCapabilityOwnershipRecord
): OwnershipValidationResult {
  const issues: OwnershipValidationIssue[] = []
  const id = normalize(record.capabilityId)
  const label = normalize(record.label)

  if (id.length === 0) {
    issues.push({
      code: 'missing_capability_id',
      detail: 'Singular capability requires a nonempty capabilityId.',
      severity: 'error',
    })
  }

  if (label.length === 0) {
    issues.push({
      code: 'missing_label',
      detail: `Singular capability ${id || '(unknown)'} requires a nonempty label.`,
      severity: 'error',
    })
  }

  if (!STATE_SET.has(record.state)) {
    issues.push({
      code: 'invalid_state',
      detail: `Singular capability ${id || '(unknown)'} has invalid ownership state.`,
      severity: 'error',
    })
  }

  if (record.state === 'owned' && !record.bearerRef) {
    issues.push({
      code: 'owned_without_bearer',
      detail: `Singular capability ${id || '(unknown)'} is owned but has no bearerRef.`,
      severity: 'error',
    })
  }

  if ((record.state === 'unowned' || record.state === 'extinct') && record.bearerRef) {
    issues.push({
      code: record.state === 'extinct' ? 'extinct_with_bearer' : 'unowned_with_bearer',
      detail: `Singular capability ${id || '(unknown)'} is ${record.state} but has a bearerRef.`,
      severity: 'error',
    })
  }

  if (record.extinct && record.state !== 'extinct') {
    issues.push({
      code: 'invalid_state',
      detail: `Singular capability ${id || '(unknown)'} is marked extinct but state is ${record.state}.`,
      severity: 'error',
    })
  }

  return { valid: issues.length === 0, issues }
}

export function attemptPermanentTransfer(
  record: SingularCapabilityOwnershipRecord,
  fromRef: ActorRef,
  toRef: ActorRef
): TransferResult {
  const validation = validateSingularOwnership(record)
  if (!validation.valid) {
    return { success: false, newRecord: null, reason: 'invalid_record' }
  }

  if (record.state !== 'owned' || record.bearerRef !== fromRef) {
    return { success: false, newRecord: null, reason: 'not_current_bearer' }
  }

  if (record.extinct) {
    return { success: false, newRecord: null, reason: 'extinct' }
  }

  if (normalize(toRef).length === 0) {
    return { success: false, newRecord: null, reason: 'invalid_recipient' }
  }

  const newRecord: SingularCapabilityOwnershipRecord = {
    ...record,
    bearerRef: toRef,
  }

  return { success: true, newRecord, reason: 'transferred' }
}

export function rejectDuplicateAcquisition(
  record: SingularCapabilityOwnershipRecord,
  proposedBearer: ActorRef
): boolean {
  if (!record.isSingular) return false
  if (record.state === 'owned' && record.bearerRef !== proposedBearer) return true
  if (record.extinct) return true
  return false
}
