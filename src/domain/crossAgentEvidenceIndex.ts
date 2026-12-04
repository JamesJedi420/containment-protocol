/**
 * SPE-3493: pure cross-agent evidence reference index.
 *
 * Deterministic schema and validation for repository-readable evidence records.
 * Non-goals: GameState, UI, Linear mutation, approval authority, or live generation.
 */

export type EvidenceId = string

export type EvidenceType =
  | 'linear_issue'
  | 'github_pr'
  | 'github_commit'
  | 'ci_run'
  | 'test_result'
  | 'repository_path'
  | 'planning_slice'
  | 'other'

export type SourceAgent = 'chatgpt' | 'cursor' | 'codex' | 'grok' | 'human' | 'other'

export type FreshnessState =
  | 'verified'
  | 'unverified'
  | 'stale'
  | 'superseded'
  | 'conflicting'
  | 'unavailable'
  | 'incomplete'
  | 'unresolvable'

export interface EvidenceRecord {
  id: EvidenceId
  evidenceType: EvidenceType
  sourceAgent: SourceAgent
  sourceRevision?: string
  linearIssueIds?: readonly string[]
  githubRefs?: readonly string[]
  repositoryPaths?: readonly string[]
  observedAt?: string
  validatedAt?: string
  freshness: FreshnessState
  notes?: string
  consumerAgents?: readonly SourceAgent[]
}

export type EvidenceIndexValidationIssueCode =
  | 'missing_id'
  | 'duplicate_id'
  | 'missing_evidence_type'
  | 'invalid_freshness'
  | 'franchise_token'
  | 'missing_source_agent'

export interface EvidenceIndexValidationIssue {
  code: EvidenceIndexValidationIssueCode
  detail: string
  severity: 'error' | 'warning'
  relatedIds?: readonly string[]
}

export interface EvidenceIndexValidationResult {
  valid: boolean
  issues: readonly EvidenceIndexValidationIssue[]
}

const FRANCHISE_TOKEN_PATTERN =
  /\b(scp|mtf|foundation|goc|chaos insurgency)\b/i

function normalizeToken(value: string) {
  return value.trim()
}

function pushIssue(
  issues: EvidenceIndexValidationIssue[],
  issue: EvidenceIndexValidationIssue
) {
  issues.push(issue)
}

function sortIssues(issues: EvidenceIndexValidationIssue[]) {
  return [...issues].sort((left, right) => left.code.localeCompare(right.code) || left.detail.localeCompare(right.detail))
}

export function validateEvidenceRecord(record: EvidenceRecord): EvidenceIndexValidationResult {
  const issues: EvidenceIndexValidationIssue[] = []
  const id = normalizeToken(record.id)

  if (!id) {
    pushIssue(issues, { code: 'missing_id', severity: 'error', detail: 'Evidence record is missing id.' })
  } else if (FRANCHISE_TOKEN_PATTERN.test(id)) {
    pushIssue(issues, {
      code: 'franchise_token',
      severity: 'error',
      detail: `Evidence id ${id} contains a franchise token.`,
      relatedIds: [id],
    })
  }

  if (!record.evidenceType) {
    pushIssue(issues, {
      code: 'missing_evidence_type',
      severity: 'error',
      detail: `Evidence ${id || '(unknown)'} is missing evidenceType.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!record.sourceAgent) {
    pushIssue(issues, {
      code: 'missing_source_agent',
      severity: 'error',
      detail: `Evidence ${id || '(unknown)'} is missing sourceAgent.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  const validFreshness: FreshnessState[] = [
    'verified',
    'unverified',
    'stale',
    'superseded',
    'conflicting',
    'unavailable',
    'incomplete',
    'unresolvable',
  ]
  if (!validFreshness.includes(record.freshness)) {
    pushIssue(issues, {
      code: 'invalid_freshness',
      severity: 'error',
      detail: `Evidence ${id || '(unknown)'} has invalid freshness ${String(record.freshness)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  return { valid: issues.length === 0, issues: sortIssues(issues) }
}

export function validateEvidenceIndex(records: readonly EvidenceRecord[]): EvidenceIndexValidationResult {
  const issues: EvidenceIndexValidationIssue[] = []
  const seen = new Set<string>()

  for (const record of records) {
    const single = validateEvidenceRecord(record)
    issues.push(...single.issues)

    const id = normalizeToken(record.id)
    if (id) {
      if (seen.has(id)) {
        pushIssue(issues, {
          code: 'duplicate_id',
          severity: 'error',
          detail: `Duplicate evidence id ${id}.`,
          relatedIds: [id],
        })
      } else {
        seen.add(id)
      }
    }
  }

  return { valid: issues.length === 0, issues: sortIssues(issues) }
}
