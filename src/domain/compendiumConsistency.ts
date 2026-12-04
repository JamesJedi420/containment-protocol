import type { OperationalExplanationRecord } from './operationalExplanation'

/** The SPE-755 authoring review input. Shared scale labels keep their owner-defined meanings. */
export interface CompendiumRecord {
  id: string
  family: string
  scale: string
  statusTerm: string
  confidenceTerm: string
  actionTerm: string
  blockerMessage?: string
}

export interface CompendiumReviewContext {
  /** SPE-753 allows ranked hardness tiers to be compared by rank. */
  readonly rankedHardnessUse?:
    'rank-comparison' | 'equal-interval-arithmetic' | 'material-conversion'
  /** Supply only when the authored copy describes this operational explanation. */
  readonly explanation?: Pick<
    OperationalExplanationRecord,
    'severity' | 'confidence' | 'correctionCondition' | 'correctiveAction'
  >
  /** The reviewed action term labels the explanation's corrective action. */
  readonly actionTermIsCorrectiveLabel?: boolean
}

const REQUIRED_FIELDS = [
  'id',
  'family',
  'scale',
  'statusTerm',
  'confidenceTerm',
  'actionTerm',
] as const
const JARGON_LEAKS = /\b(?:GameState|hydrate|reducer|slice|registry\.ts)\b/gi

export interface ConsistencyIssue {
  code:
    | 'missing-field'
    | 'invalid-scale'
    | 'terminology-drift'
    | 'jargon-leak'
    | 'non-actionable-blocker'
  field: string
  message: string
}

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function normalizeCopy(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.!?]+$/, '')
    .toLowerCase()
}

function recoverySentences(value: string): string[] {
  // A blank line starts a new paragraph. A single line break can wrap a sentence.
  return value
    .split(/(?<=[.!?])\s+|\r?\n[^\S\r\n]*\r?\n/)
    .filter(hasText)
    .map(normalizeCopy)
}

export function validateCompendiumRecord(
  record: Partial<CompendiumRecord>,
  context: CompendiumReviewContext = {}
): ConsistencyIssue[] {
  const issues: ConsistencyIssue[] = []

  for (const field of REQUIRED_FIELDS) {
    if (!hasText(record[field])) {
      issues.push({ code: 'missing-field', field, message: `${field} is required` })
    }
  }

  if (context.rankedHardnessUse && context.rankedHardnessUse !== 'rank-comparison') {
    issues.push({
      code: 'invalid-scale',
      field: 'scale',
      message: 'Ranked hardness supports order only. Use the material owner for conversions.',
    })
  }

  const explanation = context.explanation
  if (explanation) {
    const expectedTerms = {
      statusTerm: explanation.severity,
      confidenceTerm: explanation.confidence,
      actionTerm: context.actionTermIsCorrectiveLabel
        ? explanation.correctiveAction?.label
        : undefined,
    }
    for (const field of ['statusTerm', 'confidenceTerm', 'actionTerm'] as const) {
      const actual = record[field]
      const expected = expectedTerms[field]
      if (
        hasText(actual) &&
        hasText(expected) &&
        normalizeCopy(actual) !== normalizeCopy(expected)
      ) {
        issues.push({
          code: 'terminology-drift',
          field,
          message: `Expected “${expected}” from the operational explanation, found “${actual}”`,
        })
      }
    }

    const recovery = hasText(explanation.correctionCondition)
      ? explanation.correctionCondition
      : explanation.correctiveAction?.label
    if (
      hasText(recovery) &&
      (explanation.severity === 'blocked' || record.blockerMessage !== undefined)
    ) {
      // Match the complete owner correction as consecutive sentences within the blocker copy.
      const expected = recoverySentences(recovery)
      const message = hasText(record.blockerMessage) ? record.blockerMessage : ''
      const sentences = recoverySentences(message)
      const includesRecovery = sentences.some((_, start) =>
        expected.every((sentence, offset) => sentences[start + offset] === sentence)
      )
      if (!includesRecovery) {
        issues.push({
          code: 'non-actionable-blocker',
          field: 'blockerMessage',
          message: 'Blocked-action copy omits the recovery step from the operational explanation',
        })
      }
    }
  }

  for (const field of ['statusTerm', 'confidenceTerm', 'actionTerm', 'blockerMessage'] as const) {
    const text = record[field]
    if (!hasText(text)) continue
    for (const [jargon] of text.matchAll(JARGON_LEAKS)) {
      issues.push({ code: 'jargon-leak', field, message: `Internal jargon leaked: ${jargon}` })
    }
  }

  return issues
}

export function hasBlockingIssues(issues: ConsistencyIssue[]): boolean {
  return issues.some((issue) => issue.code === 'missing-field' || issue.code === 'invalid-scale')
}
