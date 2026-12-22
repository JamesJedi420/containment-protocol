/**
 * SPE-2164 — Scene escalation queue registry (slice 1).
 *
 * Pure caller-owned records for soft warnings, queued scene threats,
 * and unresolved warning accumulation.
 * Does not own scene scheduling, consequence engines, confidence, or severity.
 * No persistence, UI, or GameState mutation.
 */

export const SCENE_ESCALATION_QUEUE_REGISTRY_OWNER = 'SPE-2164' as const

export interface SceneEscalationQueueRecord {
  readonly recordId: string
  readonly warningCueRefs: readonly string[]
  readonly queuedThreats: readonly string[]
  readonly unresolvedWarningCount: number
}

function trimIdentity(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function requireNonEmpty(value: string, label: string): string {
  const trimmed = trimIdentity(value)
  if (!trimmed) throw new Error(`scene escalation ${label} is required`)
  return trimmed
}

function requireStringArray(value: unknown, label: string): readonly string[] {
  if (!Array.isArray(value)) {
    throw new Error(`scene escalation ${label} is required`)
  }
  return Object.freeze(
    Array.from(value, (item) => requireNonEmpty(String(item), label))
  )
}

/**
 * Fail-closed create for one scene escalation queue record.
 * Repeated unresolved warnings accumulate; conversion is explicit via count.
 */
export function createSceneEscalationQueueRecord(
  input: SceneEscalationQueueRecord
): SceneEscalationQueueRecord {
  const recordId = requireNonEmpty(input.recordId, 'recordId')
  const warningCueRefs = requireStringArray(input.warningCueRefs, 'warningCueRef')
  const queuedThreats = requireStringArray(input.queuedThreats, 'queuedThreat')

  if (typeof input.unresolvedWarningCount !== 'number' || !Number.isInteger(input.unresolvedWarningCount) || input.unresolvedWarningCount < 0) {
    throw new Error('scene escalation unresolvedWarningCount must be a non-negative integer')
  }

  return Object.freeze({
    recordId,
    warningCueRefs,
    queuedThreats,
    unresolvedWarningCount: input.unresolvedWarningCount,
  })
}

export interface SceneEscalationValidationResult {
  readonly valid: boolean
  readonly issues: readonly string[]
}

/**
 * Validate uniqueness and field integrity across a registry set.
 */
export function validateSceneEscalationQueueRegistry(
  records: readonly SceneEscalationQueueRecord[]
): SceneEscalationValidationResult {
  const issues: string[] = []
  const seen = new Set<string>()

  for (const record of records) {
    const recordId = trimIdentity(record.recordId)
    if (!recordId) {
      issues.push('missing recordId')
    } else if (seen.has(recordId)) {
      issues.push(`duplicate recordId: ${recordId}`)
    } else {
      seen.add(recordId)
    }

    const entryLabel = recordId || 'record without recordId'

    if (!Array.isArray(record.warningCueRefs)) {
      issues.push(`${entryLabel}: warningCueRefs is required`)
    } else {
      const cueSeen = new Set<string>()
      for (const raw of record.warningCueRefs) {
        const cue = trimIdentity(raw)
        if (!cue) {
          issues.push(`${entryLabel}: empty warningCueRef`)
        } else if (cueSeen.has(cue)) {
          issues.push(`${entryLabel}: duplicate warningCueRef ${cue}`)
        } else {
          cueSeen.add(cue)
        }
      }
    }

    if (!Array.isArray(record.queuedThreats)) {
      issues.push(`${entryLabel}: queuedThreats is required`)
    } else {
      const threatSeen = new Set<string>()
      for (const raw of record.queuedThreats) {
        const threat = trimIdentity(raw)
        if (!threat) {
          issues.push(`${entryLabel}: empty queuedThreat`)
        } else if (threatSeen.has(threat)) {
          issues.push(`${entryLabel}: duplicate queuedThreat ${threat}`)
        } else {
          threatSeen.add(threat)
        }
      }
    }

    if (typeof record.unresolvedWarningCount !== 'number' || !Number.isInteger(record.unresolvedWarningCount) || record.unresolvedWarningCount < 0) {
      issues.push(`${entryLabel}: unresolvedWarningCount must be a non-negative integer`)
    }
  }

  return Object.freeze({
    valid: issues.length === 0,
    issues: Object.freeze(issues),
  })
}
