/**
 * SPE-1580 slice 1: multi-seed combination validator.
 *
 * Pure deterministic registry and validator for combining two seed elements
 * on selected contract fields (sponsor, objective, timeline, actor, complication)
 * without generating incoherent state. Distinct from general contract generation.
 */

export type ContractFieldKind =
  | 'sponsor'
  | 'objective'
  | 'timeline'
  | 'actor'
  | 'complication'

export const CONTRACT_FIELD_KINDS: readonly ContractFieldKind[] = [
  'sponsor',
  'objective',
  'timeline',
  'actor',
  'complication',
] as const

export type CombinationOutcome = 'accepted' | 'rejected' | 'normalized'

export const COMBINATION_OUTCOMES: readonly CombinationOutcome[] = [
  'accepted',
  'rejected',
  'normalized',
] as const

export interface SeedElement {
  readonly id: string
  readonly label: string
  readonly field: ContractFieldKind
  readonly tags: readonly string[]
}

export interface CombinationRule {
  readonly id: string
  readonly field: ContractFieldKind
  readonly leftTags: readonly string[]
  readonly rightTags: readonly string[]
  readonly outcome: CombinationOutcome
  readonly reason: string
  /** Optional normalized label when outcome is 'normalized'. */
  readonly normalizedLabel?: string
}

export interface CombinationResult {
  readonly valid: boolean
  readonly outcome: CombinationOutcome
  readonly reason: string
  readonly combinedLabel: string
  readonly appliedRuleId: string | null
}

const FIELD_SET = new Set<string>(CONTRACT_FIELD_KINDS)
const OUTCOME_SET = new Set<string>(COMBINATION_OUTCOMES)

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function validateCombinationRule(rule: CombinationRule): string | null {
  const id = normalizeToken(rule.id)
  if (id.length === 0) return 'missing_id'
  if (!FIELD_SET.has(rule.field)) return 'invalid_field'
  if (!OUTCOME_SET.has(rule.outcome)) return 'invalid_outcome'
  if (normalizeToken(rule.reason).length === 0) return 'missing_reason'
  if (rule.outcome === 'normalized' && normalizeToken(rule.normalizedLabel ?? '').length === 0) {
    return 'missing_normalized_label'
  }
  return null
}

export function combineSeeds(
  left: SeedElement,
  right: SeedElement,
  rules: readonly CombinationRule[]
): CombinationResult {
  if (left.field !== right.field) {
    return {
      valid: false,
      outcome: 'rejected',
      reason: 'Fields do not match; cannot combine across different contract fields.',
      combinedLabel: '',
      appliedRuleId: null,
    }
  }

  const field = left.field
  const leftTagSet = new Set(left.tags.map(normalizeToken).filter(Boolean))
  const rightTagSet = new Set(right.tags.map(normalizeToken).filter(Boolean))

  for (const rule of rules) {
    if (rule.field !== field) continue
    const leftMatch = rule.leftTags.every((t) => leftTagSet.has(normalizeToken(t)))
    const rightMatch = rule.rightTags.every((t) => rightTagSet.has(normalizeToken(t)))
    if (leftMatch && rightMatch) {
      const validRule = validateCombinationRule(rule)
      if (validRule !== null) continue
      const combined =
        rule.outcome === 'normalized'
          ? normalizeToken(rule.normalizedLabel ?? '')
          : `${left.label} + ${right.label}`
      return {
        valid: rule.outcome !== 'rejected',
        outcome: rule.outcome,
        reason: rule.reason,
        combinedLabel: combined,
        appliedRuleId: rule.id,
      }
    }
  }

  // Default: accept with concatenation if no rule matches (productive complexity preserved)
  return {
    valid: true,
    outcome: 'accepted',
    reason: 'No conflicting rule; combination accepted by default.',
    combinedLabel: `${left.label} + ${right.label}`,
    appliedRuleId: null,
  }
}
