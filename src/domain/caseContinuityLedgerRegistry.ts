/**
 * SPE-2171 — case continuity ledger registry (slice 1).
 *
 * Pure caller-owned ledger records for case continuity entry kinds,
 * map sketch references, and unresolved clue references.
 * Does not own canonical case history, maps, or player-declared facts
 * (those remain with SPE-901 / SPE-2182 and existing owners).
 * No persistence, weekly hook, or UI.
 */

export const CASE_CONTINUITY_LEDGER_REGISTRY_OWNER = 'SPE-2171' as const

export type ContinuityEntryKind =
  'person' | 'site' | 'theme' | 'clue' | 'map_position' | 'player_seeded_fact'

export interface CaseContinuityLedgerRecord {
  readonly entryId: string
  readonly continuityEntryKind: ContinuityEntryKind
  readonly mapSketchRef?: string
  readonly unresolvedClueRefs: readonly string[]
  readonly label?: string
}

const ENTRY_KINDS: readonly ContinuityEntryKind[] = [
  'person',
  'site',
  'theme',
  'clue',
  'map_position',
  'player_seeded_fact',
]

function isContinuityEntryKind(value: unknown): value is ContinuityEntryKind {
  return typeof value === 'string' && (ENTRY_KINDS as readonly string[]).includes(value)
}

function trimIdentity(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function requireNonEmpty(value: string, label: string): string {
  const trimmed = trimIdentity(value)
  if (!trimmed) throw new Error(`case continuity ${label} is required`)
  return trimmed
}

/**
 * Fail-closed create for one continuity ledger record.
 */
export function createCaseContinuityLedgerRecord(
  input: CaseContinuityLedgerRecord
): CaseContinuityLedgerRecord {
  const entryId = requireNonEmpty(input.entryId, 'entryId')
  if (!isContinuityEntryKind(input.continuityEntryKind)) {
    throw new Error('case continuity continuityEntryKind is invalid')
  }

  const mapSketchRef = input.mapSketchRef?.trim() || undefined
  if (!Array.isArray(input.unresolvedClueRefs)) {
    throw new Error('case continuity unresolvedClueRefs is required')
  }
  const unresolvedClueRefs = Array.from(input.unresolvedClueRefs, (ref) =>
    requireNonEmpty(ref, 'unresolvedClueRef')
  )

  const label = input.label?.trim() || undefined

  return Object.freeze({
    entryId,
    continuityEntryKind: input.continuityEntryKind,
    unresolvedClueRefs: Object.freeze(unresolvedClueRefs),
    ...(mapSketchRef ? { mapSketchRef } : {}),
    ...(label ? { label } : {}),
  })
}

export interface CaseContinuityValidationResult {
  readonly valid: boolean
  readonly issues: readonly string[]
}

/**
 * Validate uniqueness and field integrity across a registry set.
 */
export function validateCaseContinuityLedgerRegistry(
  records: readonly CaseContinuityLedgerRecord[]
): CaseContinuityValidationResult {
  const issues: string[] = []
  const seen = new Set<string>()

  for (const record of records) {
    const entryId = trimIdentity(record.entryId)
    if (!entryId) {
      issues.push('missing entryId')
    } else if (seen.has(entryId)) {
      issues.push(`duplicate entryId: ${entryId}`)
    } else {
      seen.add(entryId)
    }

    const entryLabel = entryId || 'record without entryId'
    if (!isContinuityEntryKind(record.continuityEntryKind)) {
      issues.push(`${entryLabel}: invalid continuityEntryKind`)
    }

    if (!Array.isArray(record.unresolvedClueRefs)) {
      issues.push(`${entryLabel}: unresolvedClueRefs is required`)
      continue
    }

    const clueSeen = new Set<string>()
    for (const rawClue of record.unresolvedClueRefs) {
      const clue = trimIdentity(rawClue)
      if (!clue) {
        issues.push(`${entryLabel}: empty unresolvedClueRef`)
      } else if (clueSeen.has(clue)) {
        issues.push(`${entryLabel}: duplicate unresolvedClueRef ${clue}`)
      } else {
        clueSeen.add(clue)
      }
    }
  }

  return Object.freeze({
    valid: issues.length === 0,
    issues: Object.freeze(issues),
  })
}
