/**
 * SPE-2195 slice 1: pure anomalous resource-output mode registry.
 *
 * Artifact-side output definitions only. Downstream owners admit, store,
 * allocate, and persist canonical resource state. No inventory or economy
 * authority here.
 */

export const OUTPUT_MODES = ['continuous', 'burst', 'on_demand', 'conditional'] as const
export type OutputMode = (typeof OUTPUT_MODES)[number]

export const COMMAND_INTERFACES = ['none', 'manual', 'remote', 'ritual'] as const
export type CommandInterface = (typeof COMMAND_INTERFACES)[number]

export const HAZARD_BANDS = ['none', 'low', 'medium', 'high', 'extreme'] as const
export type HazardBand = (typeof HAZARD_BANDS)[number]

export interface AnomalousResourceOutputModeRecord {
  readonly id: string
  readonly outputMode: OutputMode
  readonly flowRate: number
  readonly commandInterface: CommandInterface
  readonly hazardBand: HazardBand
  /** Stable reference to an existing canonical resource type. */
  readonly canonicalOutputResourceRef: string
  /** Deterministic occurrence identity for downstream replay rejection. */
  readonly occurrenceIdentity: string
}

export interface OutputModeValidationIssue {
  readonly code: string
  readonly field: string
}

export interface OutputModeValidationResult {
  readonly valid: boolean
  readonly issues: readonly OutputModeValidationIssue[]
}

const MODE_SET: ReadonlySet<string> = new Set(OUTPUT_MODES)
const INTERFACE_SET: ReadonlySet<string> = new Set(COMMAND_INTERFACES)
const HAZARD_SET: ReadonlySet<string> = new Set(HAZARD_BANDS)
const RECORD_ID = /^output-mode:[a-z0-9]+(?:-[a-z0-9]+)*$/
const RESOURCE_REF = /^resource:[a-z0-9]+(?:-[a-z0-9]+)*$/
const OCCURRENCE_ID = /^occurrence:[a-z0-9]+(?:-[a-z0-9]+)*$/

function token(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function issuesResult(issues: OutputModeValidationIssue[]): OutputModeValidationResult {
  return Object.freeze({
    valid: issues.length === 0,
    issues: Object.freeze(issues.map((i) => Object.freeze({ ...i }))),
  })
}

export function validateAnomalousResourceOutputMode(
  input: unknown,
): OutputModeValidationResult {
  const issues: OutputModeValidationIssue[] = []
  if (!isPlainRecord(input)) {
    return issuesResult([{ code: 'invalid_record', field: 'record' }])
  }
  const id = token(input.id)
  if (!RECORD_ID.test(id)) issues.push({ code: 'invalid_id', field: 'id' })
  const outputMode = token(input.outputMode)
  if (!MODE_SET.has(outputMode)) issues.push({ code: 'unknown_output_mode', field: 'outputMode' })
  const flowRate = input.flowRate
  if (typeof flowRate !== 'number' || !Number.isFinite(flowRate) || flowRate < 0) {
    issues.push({ code: 'invalid_flow_rate', field: 'flowRate' })
  }
  const commandInterface = token(input.commandInterface)
  if (!INTERFACE_SET.has(commandInterface)) {
    issues.push({ code: 'unknown_command_interface', field: 'commandInterface' })
  }
  const hazardBand = token(input.hazardBand)
  if (!HAZARD_SET.has(hazardBand)) issues.push({ code: 'unknown_hazard_band', field: 'hazardBand' })
  const canonicalOutputResourceRef = token(input.canonicalOutputResourceRef)
  if (!RESOURCE_REF.test(canonicalOutputResourceRef)) {
    issues.push({ code: 'invalid_resource_ref', field: 'canonicalOutputResourceRef' })
  }
  const occurrenceIdentity = token(input.occurrenceIdentity)
  if (!OCCURRENCE_ID.test(occurrenceIdentity)) {
    issues.push({ code: 'invalid_occurrence_identity', field: 'occurrenceIdentity' })
  }
  return issuesResult(issues)
}

export function normalizeAnomalousResourceOutputMode(
  input: unknown,
): AnomalousResourceOutputModeRecord | null {
  const validation = validateAnomalousResourceOutputMode(input)
  if (!validation.valid || !isPlainRecord(input)) return null
  return Object.freeze({
    id: token(input.id),
    outputMode: token(input.outputMode) as OutputMode,
    flowRate: input.flowRate as number,
    commandInterface: token(input.commandInterface) as CommandInterface,
    hazardBand: token(input.hazardBand) as HazardBand,
    canonicalOutputResourceRef: token(input.canonicalOutputResourceRef),
    occurrenceIdentity: token(input.occurrenceIdentity),
  })
}
