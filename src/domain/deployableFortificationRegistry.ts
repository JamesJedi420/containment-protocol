/**
 * SPE-259 slice 1: deterministic deployable fortification registry.
 *
 * Pure validation and lookup for portable item-state vs deployed structure-state.
 * Does not mutate campaign state, simulate combat, or persist objects.
 */

export type FortificationId = string

export const FORTIFICATION_STATES = ['portable', 'deployed'] as const
export type FortificationState = (typeof FORTIFICATION_STATES)[number]

export const DEPLOY_TRIGGERS = ['command_phrase', 'keyed_activation', 'manual'] as const
export type DeployTrigger = (typeof DEPLOY_TRIGGERS)[number]

export interface DeployableFortificationEntry {
  readonly id: FortificationId
  readonly label: string
  readonly portableItemId: string
  readonly deployedNodeId: string
  readonly deployTriggers: readonly DeployTrigger[]
  readonly restoreSupported: boolean
  readonly chokepointValue: number
  readonly notes: readonly string[]
}

export type FortificationValidationSeverity = 'error' | 'warning'

export interface FortificationValidationIssue {
  readonly code: string
  readonly severity: FortificationValidationSeverity
  readonly field: string
}

export interface FortificationValidationResult {
  readonly valid: boolean
  readonly issues: readonly FortificationValidationIssue[]
}

const STATE_SET: ReadonlySet<string> = new Set(FORTIFICATION_STATES)
const TRIGGER_SET: ReadonlySet<string> = new Set(DEPLOY_TRIGGERS)

function compareStrings(a: string, b: string): number {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

function token(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function issuesResult(issues: FortificationValidationIssue[]): FortificationValidationResult {
  const ordered = issues
    .slice()
    .sort((a, b) => compareStrings(a.code, b.code) || compareStrings(a.field, b.field))
  return Object.freeze({
    valid: !ordered.some((issue) => issue.severity === 'error'),
    issues: Object.freeze(ordered.map((issue) => Object.freeze(issue))),
  })
}

function validateTextList(
  value: unknown,
  field: string,
  issues: FortificationValidationIssue[],
  allowed?: ReadonlySet<string>
): void {
  if (!Array.isArray(value)) {
    issues.push({ code: 'invalid_list', severity: 'error', field })
    return
  }
  const seen = new Set<string>()
  for (const item of value) {
    if (!token(item)) {
      issues.push({ code: 'invalid_list_value', severity: 'error', field })
      continue
    }
    if (allowed && !allowed.has(token(item))) {
      issues.push({ code: 'unknown_list_value', severity: 'error', field })
      continue
    }
    if (seen.has(token(item))) {
      issues.push({ code: 'duplicate_list_value', severity: 'warning', field })
    }
    seen.add(token(item))
  }
}

export function validateFortificationEntry(input: unknown): FortificationValidationResult {
  if (!isPlainRecord(input)) {
    return issuesResult([{ code: 'invalid_entry', severity: 'error', field: 'entry' }])
  }

  const issues: FortificationValidationIssue[] = []

  if (!token(input.id)) issues.push({ code: 'missing_id', severity: 'error', field: 'id' })
  if (!token(input.label)) issues.push({ code: 'missing_label', severity: 'error', field: 'label' })
  if (!token(input.portableItemId)) issues.push({ code: 'missing_portable_item_id', severity: 'error', field: 'portableItemId' })
  if (!token(input.deployedNodeId)) issues.push({ code: 'missing_deployed_node_id', severity: 'error', field: 'deployedNodeId' })

  if (token(input.portableItemId) && token(input.deployedNodeId) && token(input.portableItemId) === token(input.deployedNodeId)) {
    issues.push({ code: 'portable_equals_deployed', severity: 'error', field: 'deployedNodeId' })
  }

  validateTextList(input.deployTriggers, 'deployTriggers', issues, TRIGGER_SET)
  if (Array.isArray(input.deployTriggers) && input.deployTriggers.length === 0) {
    issues.push({ code: 'empty_deploy_triggers', severity: 'error', field: 'deployTriggers' })
  }

  if (typeof input.restoreSupported !== 'boolean') {
    issues.push({ code: 'invalid_restore_supported', severity: 'error', field: 'restoreSupported' })
  }

  if (typeof input.chokepointValue !== 'number' || !Number.isSafeInteger(input.chokepointValue) || input.chokepointValue < 0) {
    issues.push({ code: 'invalid_chokepoint_value', severity: 'error', field: 'chokepointValue' })
  }

  validateTextList(input.notes, 'notes', issues)

  return issuesResult(issues)
}

export function normalizeFortificationLabel(
  raw: string,
  entries: readonly DeployableFortificationEntry[]
): FortificationId | null {
  if (typeof raw !== 'string') return null
  const key = token(raw).toLowerCase()
  if (!key) return null

  const matches = entries.filter(
    (entry) =>
      token(entry.id).toLowerCase() === key ||
      token(entry.label).toLowerCase() === key
  )
  if (matches.length !== 1) return null
  return matches[0]!.id
}

export function lookupFortificationState(
  entry: DeployableFortificationEntry,
  requestedState: unknown
): FortificationState | null {
  const state = token(requestedState)
  if (!STATE_SET.has(state)) return null
  return state as FortificationState
}
