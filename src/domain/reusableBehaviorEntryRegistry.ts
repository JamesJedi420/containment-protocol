/**
 * SPE-742 slice 1: reusable trigger, modifier, and backlash entry grammar.
 *
 * Pure registry for authored behavior entries that can be referenced by content families.
 * Validation covers deterministic composition checks, duplicate contribution identity,
 * and incompatible combinations. No execution pipeline, stacking authority, or resource accounting.
 */

export type BehaviorEntryKind =
  | 'trigger'
  | 'passive'
  | 'modifier'
  | 'vulnerability'
  | 'backlash'
  | 'exceptional_outcome'

export const BEHAVIOR_ENTRY_KINDS: readonly BehaviorEntryKind[] = [
  'trigger',
  'passive',
  'modifier',
  'vulnerability',
  'backlash',
  'exceptional_outcome',
] as const

export interface BehaviorEntryDefinition {
  readonly id: string
  readonly kind: BehaviorEntryKind
  readonly label: string
  readonly summary?: string
  /** Stable contribution identity for composition. Accidental duplicates share this; intentional repeats may differ. */
  readonly contributionId?: string
  /** Explicit ordering key when the consumer requires deterministic order. Absent means unordered or consumer-owned. */
  readonly orderKey?: number
  /** Compatibility tags. Intersection with consumer requirements must be non-empty for valid composition. */
  readonly compatibilityTags: readonly string[]
}

export interface ReusableBehaviorEntryRegistry {
  readonly entries: readonly BehaviorEntryDefinition[]
}

export type BehaviorEntryValidationCode =
  | 'missing_id'
  | 'duplicate_id'
  | 'missing_label'
  | 'invalid_kind'
  | 'empty_compatibility_tag'
  | 'duplicate_compatibility_tag'
  | 'incompatible_combination'
  | 'accidental_duplicate_contribution'
  | 'ambiguous_order'

export interface BehaviorEntryValidationIssue {
  readonly code: BehaviorEntryValidationCode
  readonly detail: string
  readonly relatedIds?: readonly string[]
}

export interface BehaviorEntryValidationResult {
  readonly valid: boolean
  readonly issues: readonly BehaviorEntryValidationIssue[]
}

const KIND_SET = new Set<string>(BEHAVIOR_ENTRY_KINDS)

export function isBehaviorEntryKind(value: string): value is BehaviorEntryKind {
  return KIND_SET.has(value)
}

function normalizeToken(value: string) {
  return value.trim()
}

function pushIssue(
  issues: BehaviorEntryValidationIssue[],
  issue: BehaviorEntryValidationIssue
) {
  issues.push(issue)
}

export function validateBehaviorEntryDefinition(
  definition: BehaviorEntryDefinition
): BehaviorEntryValidationResult {
  const issues: BehaviorEntryValidationIssue[] = []
  const id = normalizeToken(definition.id)
  const label = normalizeToken(definition.label)

  if (!id) {
    pushIssue(issues, {
      code: 'missing_id',
      detail: 'Behavior entry is missing id.',
    })
  }

  if (!label) {
    pushIssue(issues, {
      code: 'missing_label',
      detail: 'Behavior entry is missing label.',
      relatedIds: id ? [id] : undefined,
    })
  }

  if (!isBehaviorEntryKind(definition.kind)) {
    pushIssue(issues, {
      code: 'invalid_kind',
      detail: `Behavior entry ${id || '(unknown)'} has invalid kind ${String(definition.kind)}.`,
      relatedIds: id ? [id] : undefined,
    })
  }

  const seenTags = new Set<string>()
  for (const tag of definition.compatibilityTags) {
    const normalized = normalizeToken(tag)
    if (!normalized) {
      pushIssue(issues, {
        code: 'empty_compatibility_tag',
        detail: `Behavior entry ${id || '(unknown)'} declares an empty compatibility tag.`,
        relatedIds: id ? [id] : undefined,
      })
      continue
    }
    if (seenTags.has(normalized)) {
      pushIssue(issues, {
        code: 'duplicate_compatibility_tag',
        detail: `Behavior entry ${id || '(unknown)'} repeats compatibility tag ${normalized}.`,
        relatedIds: id ? [id] : undefined,
      })
    } else {
      seenTags.add(normalized)
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  }
}

export function validateReusableBehaviorEntryRegistry(
  registry: ReusableBehaviorEntryRegistry
): BehaviorEntryValidationResult {
  const issues: BehaviorEntryValidationIssue[] = []
  const seenIds = new Set<string>()
  const contributionOwners = new Map<string, string[]>()

  for (const entry of registry.entries) {
    const entryResult = validateBehaviorEntryDefinition(entry)
    issues.push(...entryResult.issues)

    const id = normalizeToken(entry.id)
    if (!id) {
      continue
    }

    if (seenIds.has(id)) {
      pushIssue(issues, {
        code: 'duplicate_id',
        detail: `Duplicate behavior entry id ${id}.`,
        relatedIds: [id],
      })
    } else {
      seenIds.add(id)
    }

    if (entry.contributionId) {
      const owners = contributionOwners.get(entry.contributionId) ?? []
      owners.push(id)
      contributionOwners.set(entry.contributionId, owners)
    }
  }

  for (const [contributionId, owners] of contributionOwners) {
    if (owners.length > 1) {
      pushIssue(issues, {
        code: 'accidental_duplicate_contribution',
        detail: `Contribution identity ${contributionId} is shared by multiple entries without explicit independent provenance: ${owners.join(', ')}.`,
        relatedIds: owners,
      })
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  }
}

/**
 * Deterministic composition check for a set of entry IDs against required compatibility tags.
 * Rejects incompatible combinations and ambiguous ordering when orderKeys collide.
 */
export function validateBehaviorEntryComposition(
  registry: ReusableBehaviorEntryRegistry,
  entryIds: readonly string[],
  requiredCompatibilityTags: readonly string[]
): BehaviorEntryValidationResult {
  const issues: BehaviorEntryValidationIssue[] = []
  const entries = entryIds
    .map((id) => registry.entries.find((e) => e.id === normalizeToken(id)))
    .filter((e): e is BehaviorEntryDefinition => Boolean(e))

  if (entries.length !== entryIds.length) {
    pushIssue(issues, {
      code: 'incompatible_combination',
      detail: 'One or more requested entry IDs are missing from the registry.',
      relatedIds: entryIds.filter((id) => !registry.entries.some((e) => e.id === normalizeToken(id))),
    })
  }

  const required = new Set(requiredCompatibilityTags.map(normalizeToken).filter(Boolean))
  for (const entry of entries) {
    const tags = new Set(entry.compatibilityTags.map(normalizeToken))
    const overlap = [...required].some((tag) => tags.has(tag))
    if (required.size > 0 && !overlap) {
      pushIssue(issues, {
        code: 'incompatible_combination',
        detail: `Entry ${entry.id} is incompatible with required tags [${[...required].join(', ')}].`,
        relatedIds: [entry.id],
      })
    }
  }

  const orderKeys = entries.map((e) => e.orderKey).filter((k): k is number => typeof k === 'number')
  const uniqueKeys = new Set(orderKeys)
  if (orderKeys.length > 0 && uniqueKeys.size !== orderKeys.length) {
    pushIssue(issues, {
      code: 'ambiguous_order',
      detail: 'Multiple entries share the same orderKey; ordering is ambiguous without an explicit canonical rule.',
      relatedIds: entries.filter((e) => typeof e.orderKey === 'number').map((e) => e.id),
    })
  }

  return {
    valid: issues.length === 0,
    issues,
  }
}

export function getBehaviorEntryById(
  registry: ReusableBehaviorEntryRegistry,
  id: string
): BehaviorEntryDefinition | undefined {
  const normalized = normalizeToken(id)
  if (!normalized) {
    return undefined
  }
  return registry.entries.find((entry) => entry.id === normalized)
}

function defineEntry(input: BehaviorEntryDefinition): BehaviorEntryDefinition {
  return Object.freeze({
    ...input,
    compatibilityTags: Object.freeze([...input.compatibilityTags]),
  })
}

/** Baseline catalog demonstrating one triggered, one passive, and one backlash path. */
export const DEFAULT_REUSABLE_BEHAVIOR_ENTRY_REGISTRY: ReusableBehaviorEntryRegistry = Object.freeze({
  entries: Object.freeze([
    defineEntry({
      id: 'behavior:trigger-on-contact',
      kind: 'trigger',
      label: 'On contact',
      summary: 'Fires when an eligible actor makes physical contact.',
      contributionId: 'contrib:contact',
      orderKey: 10,
      compatibilityTags: ['contact', 'physical'],
    }),
    defineEntry({
      id: 'behavior:passive-aura',
      kind: 'passive',
      label: 'Passive aura',
      summary: 'Continuous field effect while active.',
      contributionId: 'contrib:aura',
      orderKey: 20,
      compatibilityTags: ['aura', 'continuous'],
    }),
    defineEntry({
      id: 'behavior:backlash-injury',
      kind: 'backlash',
      label: 'Operator injury backlash',
      summary: 'Bounded injury outcome on failed or overextended use.',
      contributionId: 'contrib:backlash',
      orderKey: 30,
      compatibilityTags: ['backlash', 'injury'],
    }),
  ]),
})
