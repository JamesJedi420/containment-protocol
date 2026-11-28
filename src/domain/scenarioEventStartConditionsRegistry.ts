/**
 * SPE-1605 — scenario event start conditions registry (slice 1).
 *
 * Pure registry for authored start-condition families and event lifecycle
 * states. Caller owns evaluation against scenario entities, time, and
 * interaction facts. No GameState, no random policy, no always-on assumption.
 */

export const SCENARIO_EVENT_START_CONDITIONS_OWNER = 'SPE-1605' as const

export const START_CONDITION_KINDS = [
  'elapsed_time',
  'time_of_day',
  'tactical_delay',
  'deadline_window',
  'enter_zone',
  'make_noise',
  'operate_control',
  'open_access',
  'search',
  'remove_asset',
  'interview_witness',
  'touch_sensitive_object',
] as const

export type StartConditionKind = (typeof START_CONDITION_KINDS)[number]

export const EVENT_LIFECYCLE_STATES = [
  'dormant',
  'armed',
  'active',
  'spent',
  'recurring',
] as const

export type EventLifecycleState = (typeof EVENT_LIFECYCLE_STATES)[number]

export interface ScenarioEventStartCondition {
  readonly conditionId: string
  readonly kind: StartConditionKind
  /** Optional required entity reference (faction, org, contact, facility, actor). */
  readonly requiredEntityId?: string
  /** When true, the event itself introduces the entity; absence is allowed. */
  readonly introducesEntity?: boolean
  readonly label?: string
}

export interface ScenarioEventFamily {
  readonly familyId: string
  readonly label: string
  readonly startConditions: readonly ScenarioEventStartCondition[]
  readonly initialState: EventLifecycleState
}

export interface ScenarioEventStartConditionsRegistry {
  readonly schemaVersion: 'spe-1605.v1'
  readonly families: Readonly<Record<string, ScenarioEventFamily>>
}

export interface StartConditionValidationResult {
  readonly ok: boolean
  readonly errors: readonly string[]
}

function isStartConditionKind(value: unknown): value is StartConditionKind {
  return typeof value === 'string' && (START_CONDITION_KINDS as readonly string[]).includes(value)
}

function isEventLifecycleState(value: unknown): value is EventLifecycleState {
  return typeof value === 'string' && (EVENT_LIFECYCLE_STATES as readonly string[]).includes(value)
}

function requireNonEmpty(value: string, label: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new Error(`scenario event start condition ${label} is required`)
  return trimmed
}

export function createScenarioEventStartCondition(
  input: ScenarioEventStartCondition
): ScenarioEventStartCondition {
  const conditionId = requireNonEmpty(input.conditionId, 'conditionId')
  if (!isStartConditionKind(input.kind)) {
    throw new Error(`unknown start condition kind: ${input.kind}`)
  }
  return {
    conditionId,
    kind: input.kind,
    requiredEntityId: input.requiredEntityId?.trim() || undefined,
    introducesEntity: input.introducesEntity === true,
    label: input.label?.trim() || undefined,
  }
}

export function createScenarioEventFamily(input: ScenarioEventFamily): ScenarioEventFamily {
  const familyId = requireNonEmpty(input.familyId, 'familyId')
  const label = requireNonEmpty(input.label, 'label')
  if (!isEventLifecycleState(input.initialState)) {
    throw new Error(`unknown initial state: ${input.initialState}`)
  }
  if (!input.startConditions.length) {
    throw new Error('scenario event family requires at least one start condition')
  }
  const startConditions = input.startConditions.map(createScenarioEventStartCondition)
  const ids = new Set<string>()
  for (const c of startConditions) {
    if (ids.has(c.conditionId)) {
      throw new Error(`duplicate start condition id in family: ${c.conditionId}`)
    }
    ids.add(c.conditionId)
  }
  return { familyId, label, startConditions, initialState: input.initialState }
}

export function validateScenarioEventStartConditionsRegistry(
  registry: ScenarioEventStartConditionsRegistry
): StartConditionValidationResult {
  const errors: string[] = []
  if (registry.schemaVersion !== 'spe-1605.v1') {
    errors.push(`unsupported schema version: ${registry.schemaVersion}`)
  }
  const familyIds = Object.keys(registry.families)
  for (const familyId of familyIds) {
    try {
      createScenarioEventFamily(registry.families[familyId]!)
    } catch (e) {
      errors.push(`${familyId}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return { ok: errors.length === 0, errors }
}
