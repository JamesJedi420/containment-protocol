/**
 * SPE-646 slice 1: deterministic calendar-bound anomaly window registry.
 *
 * Compact named windows that can spike activity, weaken protections, empower hostiles,
 * or shift settlement policy. Distinguishes from general seasonality. Not a live
 * calendar, holiday simulator, or GameState field.
 */

export const WINDOW_KINDS = [
  'activity_spike',
  'protection_weaken',
  'hostile_empower',
  'inverse_protection',
  'settlement_shift',
] as const
export type WindowKind = (typeof WINDOW_KINDS)[number]

export const EFFECT_BUNDLE_IDS = [
  'anomaly_activity_increase',
  'protection_strength_decrease',
  'hostile_class_empower',
  'ritual_efficacy_increase',
  'route_policy_restrict',
  'hospitality_increase',
] as const
export type EffectBundleId = (typeof EFFECT_BUNDLE_IDS)[number]

export interface CalendarBoundAnomalyWindow {
  readonly id: string
  readonly name: string
  readonly windowKind: WindowKind
  readonly effectBundleIds: readonly EffectBundleId[]
  readonly dateTokens: readonly string[]
  readonly settlementPolicyShift?: string
}

export interface WindowValidationIssue {
  readonly code: string
  readonly field: string
  readonly windowId?: string
}

export interface WindowValidationResult {
  readonly valid: boolean
  readonly issues: readonly WindowValidationIssue[]
}

export type WindowLookup =
  | { readonly status: 'found'; readonly window: CalendarBoundAnomalyWindow }
  | { readonly status: 'unknown_window_id' }
  | { readonly status: 'ambiguous_window_id' }
  | { readonly status: 'invalid_window_id' }
  | { readonly status: 'invalid_window' }

const KIND_SET: ReadonlySet<string> = new Set(WINDOW_KINDS)
const EFFECT_SET: ReadonlySet<string> = new Set(EFFECT_BUNDLE_IDS)
const WINDOW_ID = /^window:[a-z0-9]+(?:-[a-z0-9]+)*$/
const DATE_TOKEN = /^date:[a-z0-9]+(?:-[a-z0-9]+)*$/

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

function freezeWindow(input: CalendarBoundAnomalyWindow): CalendarBoundAnomalyWindow {
  return Object.freeze({
    id: input.id,
    name: input.name,
    windowKind: input.windowKind,
    effectBundleIds: Object.freeze([...input.effectBundleIds]),
    dateTokens: Object.freeze([...input.dateTokens]),
    ...(input.settlementPolicyShift !== undefined
      ? { settlementPolicyShift: input.settlementPolicyShift }
      : {}),
  })
}

function issuesResult(issues: WindowValidationIssue[]): WindowValidationResult {
  const ordered = issues
    .slice()
    .sort(
      (a, b) =>
        compareStrings(a.code, b.code) ||
        compareStrings(a.field, b.field) ||
        compareStrings(a.windowId ?? '', b.windowId ?? '')
    )
  return Object.freeze({
    valid: ordered.length === 0,
    issues: Object.freeze(ordered.map((issue) => Object.freeze({ ...issue }))),
  })
}

function validateWindow(
  input: unknown,
  index: number,
  issues: WindowValidationIssue[]
): CalendarBoundAnomalyWindow | null {
  const field = `windows[${index}]`
  if (!isPlainRecord(input)) {
    issues.push({ code: 'invalid_window', field })
    return null
  }

  const id = token(input.id)
  const name = token(input.name)
  const windowKind = token(input.windowKind)
  let legal = true

  if (!WINDOW_ID.test(id)) {
    issues.push({
      code: 'invalid_window_id',
      field: `${field}.id`,
      ...(id ? { windowId: id } : {}),
    })
    legal = false
  }
  if (!name) {
    issues.push({
      code: 'missing_name',
      field: `${field}.name`,
      ...(id ? { windowId: id } : {}),
    })
    legal = false
  }
  if (!KIND_SET.has(windowKind)) {
    issues.push({
      code: 'unknown_window_kind',
      field: `${field}.windowKind`,
      ...(id ? { windowId: id } : {}),
    })
    legal = false
  }

  const rawEffects = input.effectBundleIds
  const effectBundleIds: EffectBundleId[] = []
  if (!Array.isArray(rawEffects) || rawEffects.length === 0) {
    issues.push({
      code: 'missing_effect_bundles',
      field: `${field}.effectBundleIds`,
      ...(id ? { windowId: id } : {}),
    })
    legal = false
  } else {
    for (let eIndex = 0; eIndex < rawEffects.length; eIndex += 1) {
      const effect = token(rawEffects[eIndex])
      if (!EFFECT_SET.has(effect)) {
        issues.push({
          code: 'unknown_effect_bundle_id',
          field: `${field}.effectBundleIds[${eIndex}]`,
          ...(id ? { windowId: id } : {}),
        })
        legal = false
      } else {
        effectBundleIds.push(effect as EffectBundleId)
      }
    }
  }

  const rawDates = input.dateTokens
  const dateTokens: string[] = []
  if (!Array.isArray(rawDates) || rawDates.length === 0) {
    issues.push({
      code: 'missing_date_tokens',
      field: `${field}.dateTokens`,
      ...(id ? { windowId: id } : {}),
    })
    legal = false
  } else {
    for (let dIndex = 0; dIndex < rawDates.length; dIndex += 1) {
      const date = token(rawDates[dIndex])
      if (!DATE_TOKEN.test(date)) {
        issues.push({
          code: 'invalid_date_token',
          field: `${field}.dateTokens[${dIndex}]`,
          ...(id ? { windowId: id } : {}),
        })
        legal = false
      } else {
        dateTokens.push(date)
      }
    }
  }

  let settlementPolicyShift: string | undefined
  if (input.settlementPolicyShift !== undefined) {
    const value = token(input.settlementPolicyShift)
    if (typeof input.settlementPolicyShift !== 'string' || !value) {
      issues.push({
        code: 'invalid_settlement_policy_shift',
        field: `${field}.settlementPolicyShift`,
        ...(id ? { windowId: id } : {}),
      })
      legal = false
    } else {
      settlementPolicyShift = value
    }
  }

  if (!legal || !KIND_SET.has(windowKind)) return null

  return freezeWindow({
    id,
    name,
    windowKind: windowKind as WindowKind,
    effectBundleIds,
    dateTokens,
    ...(settlementPolicyShift !== undefined ? { settlementPolicyShift } : {}),
  })
}

/**
 * Accept a list of calendar windows. Named windows with explicit effect bundles and date tokens are required.
 * Unknown kinds, missing effects or dates fail closed. Input order is not significant for validity.
 */
export function validateCalendarBoundAnomalyWindows(input: unknown): WindowValidationResult {
  if (!Array.isArray(input)) {
    return issuesResult([{ code: 'invalid_registry', field: 'windows' }])
  }

  const issues: WindowValidationIssue[] = []
  const seenIds = new Set<string>()

  for (let index = 0; index < input.length; index += 1) {
    const window = validateWindow(input[index], index, issues)
    if (!window) continue
    if (seenIds.has(window.id)) {
      issues.push({
        code: 'duplicate_window_id',
        field: `windows[${index}].id`,
        windowId: window.id,
      })
    }
    seenIds.add(window.id)
  }

  return issuesResult(issues)
}

/** Frozen copy sorted by window id. Returns null when validation fails. */
export function normalizeCalendarBoundAnomalyWindows(
  input: readonly CalendarBoundAnomalyWindow[]
): readonly CalendarBoundAnomalyWindow[] | null {
  const validation = validateCalendarBoundAnomalyWindows(input)
  if (!validation.valid) return null
  const ordered = input
    .map((window, index) => validateWindow(window, index, [])!)
    .sort((a, b) => compareStrings(a.id, b.id))
  return Object.freeze(ordered)
}

export function lookupCalendarBoundAnomalyWindow(
  windows: readonly CalendarBoundAnomalyWindow[],
  windowId: string
): WindowLookup {
  const id = token(windowId)
  if (!WINDOW_ID.test(id)) {
    return Object.freeze({ status: 'invalid_window_id' })
  }
  const matches = windows.filter((window) => token(window.id) === id)
  if (matches.length === 0) return Object.freeze({ status: 'unknown_window_id' })
  if (matches.length > 1) return Object.freeze({ status: 'ambiguous_window_id' })
  const window = validateWindow(matches[0], 0, [])
  if (!window) return Object.freeze({ status: 'invalid_window' })
  return Object.freeze({ status: 'found', window })
}

/** Authored slice-1 fixtures. Not live calendar state. */
export const CALENDAR_BOUND_ANOMALY_WINDOW_FIXTURES: readonly CalendarBoundAnomalyWindow[] =
  Object.freeze([
    Object.freeze({
      id: 'window:shadowless-eve',
      name: 'Shadowless Eve',
      windowKind: 'activity_spike',
      effectBundleIds: Object.freeze([
        'anomaly_activity_increase',
        'protection_strength_decrease',
      ] as const),
      dateTokens: Object.freeze(['date:lunar-eve', 'date:feast-of-shadows']),
      settlementPolicyShift: 'Restrict outer routes; increase watch posts',
    }),
    Object.freeze({
      id: 'window:harvest-protection',
      name: 'Harvest Protection Window',
      windowKind: 'inverse_protection',
      effectBundleIds: Object.freeze(['ritual_efficacy_increase', 'hospitality_increase'] as const),
      dateTokens: Object.freeze(['date:harvest-start']),
    }),
  ])
