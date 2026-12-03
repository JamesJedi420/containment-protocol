/**
 * SPE-1307 slice 1: deterministic top-level mission-mode taxonomy.
 *
 * Pure registry for classifying incident surfaces by operational intent.
 * Does not implement objective libraries, routing, sequencing, or campaign logic.
 */

export type MissionModeId = string

export const MISSION_MODE_IDS = [
  'facility_breach_response',
  'off_site_recapture',
  'exploration_knowledge',
  'rival_organization_operations',
  'procedural_flat_tactics',
] as const
export type CanonicalMissionModeId = (typeof MISSION_MODE_IDS)[number]

export const OPERATIONAL_INTENT_FRAMES = [
  'contain_and_stabilize',
  'retrieve_and_secure',
  'observe_and_document',
  'disrupt_and_deny',
  'repair_and_clear',
] as const
export type OperationalIntentFrame = (typeof OPERATIONAL_INTENT_FRAMES)[number]

export const SUCCESS_PRESSURE_CLASSES = [
  'time_critical',
  'resource_limited',
  'exposure_sensitive',
  'information_priority',
  'stability_first',
] as const
export type SuccessPressureClass = (typeof SUCCESS_PRESSURE_CLASSES)[number]

export interface MissionModeRecord {
  readonly id: CanonicalMissionModeId
  readonly label: string
  readonly operationalIntent: OperationalIntentFrame
  readonly successPressure: SuccessPressureClass
  readonly distinguishesFrom: readonly CanonicalMissionModeId[]
  readonly isDefault: boolean
  readonly notes: readonly string[]
}

export type MissionModeValidationSeverity = 'error' | 'warning'

export interface MissionModeValidationIssue {
  readonly code: string
  readonly severity: MissionModeValidationSeverity
  readonly field: string
}

export interface MissionModeValidationResult {
  readonly valid: boolean
  readonly issues: readonly MissionModeValidationIssue[]
}

const MODE_SET: ReadonlySet<string> = new Set(MISSION_MODE_IDS)
const INTENT_SET: ReadonlySet<string> = new Set(OPERATIONAL_INTENT_FRAMES)
const PRESSURE_SET: ReadonlySet<string> = new Set(SUCCESS_PRESSURE_CLASSES)

function token(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function issuesResult(issues: MissionModeValidationIssue[]): MissionModeValidationResult {
  const ordered = issues
    .slice()
    .sort((a, b) => a.code.localeCompare(b.code) || a.field.localeCompare(b.field))
  return Object.freeze({
    valid: !ordered.some((issue) => issue.severity === 'error'),
    issues: Object.freeze(ordered.map((issue) => Object.freeze(issue))),
  })
}

/**
 * Validate one mission-mode record. Pure; does not mutate input or imply runtime routing.
 */
export function validateMissionModeRecord(input: unknown): MissionModeValidationResult {
  if (!isPlainRecord(input)) {
    return issuesResult([{ code: 'invalid_record', severity: 'error', field: 'record' }])
  }

  const issues: MissionModeValidationIssue[] = []

  const id = token(input.id)
  if (!id || !MODE_SET.has(id)) {
    issues.push({ code: 'invalid_or_unknown_mode_id', severity: 'error', field: 'id' })
  }
  if (!token(input.label)) {
    issues.push({ code: 'missing_label', severity: 'error', field: 'label' })
  }
  if (!INTENT_SET.has(token(input.operationalIntent))) {
    issues.push({ code: 'invalid_operational_intent', severity: 'error', field: 'operationalIntent' })
  }
  if (!PRESSURE_SET.has(token(input.successPressure))) {
    issues.push({ code: 'invalid_success_pressure', severity: 'error', field: 'successPressure' })
  }
  if (typeof input.isDefault !== 'boolean') {
    issues.push({ code: 'invalid_is_default', severity: 'error', field: 'isDefault' })
  }

  if (Array.isArray(input.distinguishesFrom)) {
    const seen = new Set<string>()
    for (const other of input.distinguishesFrom) {
      const otherId = token(other)
      if (!otherId || !MODE_SET.has(otherId)) {
        issues.push({ code: 'invalid_distinguishes_from', severity: 'error', field: 'distinguishesFrom' })
        continue
      }
      if (otherId === id) {
        issues.push({ code: 'self_distinction', severity: 'error', field: 'distinguishesFrom' })
      }
      if (seen.has(otherId)) {
        issues.push({ code: 'duplicate_distinction', severity: 'warning', field: 'distinguishesFrom' })
      }
      seen.add(otherId)
    }
  } else if (input.distinguishesFrom !== undefined) {
    issues.push({ code: 'invalid_distinguishes_from', severity: 'error', field: 'distinguishesFrom' })
  }

  if (Array.isArray(input.notes)) {
    for (const note of input.notes) {
      if (!token(note)) {
        issues.push({ code: 'empty_note', severity: 'warning', field: 'notes' })
      }
    }
  } else if (input.notes !== undefined) {
    issues.push({ code: 'invalid_notes', severity: 'error', field: 'notes' })
  }

  // Procedural mode must not be marked default.
  if (id === 'procedural_flat_tactics' && input.isDefault === true) {
    issues.push({ code: 'procedural_must_not_be_default', severity: 'error', field: 'isDefault' })
  }

  return issuesResult(issues)
}

/** Canonical records for the five top-level modes. */
export const CANONICAL_MISSION_MODES: readonly MissionModeRecord[] = Object.freeze([
  {
    id: 'facility_breach_response',
    label: 'Facility breach response',
    operationalIntent: 'contain_and_stabilize',
    successPressure: 'time_critical',
    distinguishesFrom: ['off_site_recapture', 'exploration_knowledge', 'rival_organization_operations', 'procedural_flat_tactics'],
    isDefault: false,
    notes: ['Primary when an incident originates inside or at a controlled facility perimeter.'],
  },
  {
    id: 'off_site_recapture',
    label: 'Off-site recapture',
    operationalIntent: 'retrieve_and_secure',
    successPressure: 'exposure_sensitive',
    distinguishesFrom: ['facility_breach_response', 'exploration_knowledge', 'rival_organization_operations', 'procedural_flat_tactics'],
    isDefault: false,
    notes: ['Focused on recovering subjects or assets outside primary facility control.'],
  },
  {
    id: 'exploration_knowledge',
    label: 'Exploration or knowledge mission',
    operationalIntent: 'observe_and_document',
    successPressure: 'information_priority',
    distinguishesFrom: ['facility_breach_response', 'off_site_recapture', 'rival_organization_operations', 'procedural_flat_tactics'],
    isDefault: false,
    notes: ['Priority is documentation and understanding rather than immediate containment or denial.'],
  },
  {
    id: 'rival_organization_operations',
    label: 'Rival-organization operations',
    operationalIntent: 'disrupt_and_deny',
    successPressure: 'stability_first',
    distinguishesFrom: ['facility_breach_response', 'off_site_recapture', 'exploration_knowledge', 'procedural_flat_tactics'],
    isDefault: false,
    notes: ['Actions directed at other organized actors rather than independent anomalies.'],
  },
  {
    id: 'procedural_flat_tactics',
    label: 'Procedural or flat-tactics',
    operationalIntent: 'repair_and_clear',
    successPressure: 'resource_limited',
    distinguishesFrom: ['facility_breach_response', 'off_site_recapture', 'exploration_knowledge', 'rival_organization_operations'],
    isDefault: false,
    notes: ['Optional mode for clear operational problems; not the default form of every incident.'],
  },
])

/** Lookup a canonical mode by id. Returns undefined for unknown ids. */
export function getCanonicalMissionMode(id: string): MissionModeRecord | undefined {
  const key = token(id)
  return CANONICAL_MISSION_MODES.find((mode) => mode.id === key)
}

/**
 * Demonstrate that the same incident family can be classified differently by mode.
 * Pure classification; no routing or state mutation.
 */
export function classifyIncidentByMode(
  incidentFamily: string,
  modeId: string
): { mode: CanonicalMissionModeId; routingHint: string } | null {
  const mode = getCanonicalMissionMode(modeId)
  if (!mode || !token(incidentFamily)) return null
  const hint = `Route ${incidentFamily} under ${mode.label} intent=${mode.operationalIntent} pressure=${mode.successPressure}`
  return { mode: mode.id, routingHint: hint }
}
