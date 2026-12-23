/**
 * SPE-299 slice 1: pure unstable salvage decay and stabilization registry.
 *
 * Unstable recovered materials lose apparent value on a deterministic post-recovery
 * timer unless stabilized or processed. Distinct from ordinary stable recovered material.
 * No GameState, no procedural prose, no market or chemistry models.
 */

export const SALVAGE_STABILITY = ['unstable', 'stable'] as const
export type SalvageStability = (typeof SALVAGE_STABILITY)[number]

export const SALVAGE_HANDLING = ['none', 'stabilize', 'process', 'abandon'] as const
export type SalvageHandling = (typeof SALVAGE_HANDLING)[number]

export interface UnstableSalvageRecord {
  readonly id: string
  readonly resourceId: string
  readonly recoveredAtTick: number
  readonly decayTicks: number
  readonly initialValue: number
  readonly stability: SalvageStability
}

export interface SalvageDecayValidationIssue {
  readonly code: string
  readonly field: string
}

export interface SalvageDecayValidationResult {
  readonly valid: boolean
  readonly issues: readonly SalvageDecayValidationIssue[]
}

const STABILITY_SET: ReadonlySet<string> = new Set(SALVAGE_STABILITY)
const HANDLING_SET: ReadonlySet<string> = new Set(SALVAGE_HANDLING)
const RECORD_ID = /^salvage-decay:[a-z0-9]+(?:-[a-z0-9]+)*$/
const RESOURCE_ID = /^resource:[a-z0-9]+(?:-[a-z0-9]+)*$/

function token(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function issuesResult(issues: SalvageDecayValidationIssue[]): SalvageDecayValidationResult {
  return Object.freeze({
    valid: issues.length === 0,
    issues: Object.freeze(issues.map((i) => Object.freeze({ ...i }))),
  })
}

export function validateUnstableSalvageRecord(input: unknown): SalvageDecayValidationResult {
  const issues: SalvageDecayValidationIssue[] = []
  if (!isPlainRecord(input)) {
    return issuesResult([{ code: 'invalid_record', field: 'record' }])
  }
  const id = token(input.id)
  if (!RECORD_ID.test(id)) issues.push({ code: 'invalid_record_id', field: 'id' })
  const resourceId = token(input.resourceId)
  if (!RESOURCE_ID.test(resourceId)) issues.push({ code: 'invalid_resource_id', field: 'resourceId' })
  if (
    typeof input.recoveredAtTick !== 'number' ||
    !Number.isInteger(input.recoveredAtTick) ||
    input.recoveredAtTick < 0
  ) {
    issues.push({ code: 'invalid_recovered_at_tick', field: 'recoveredAtTick' })
  }
  if (
    typeof input.decayTicks !== 'number' ||
    !Number.isInteger(input.decayTicks) ||
    input.decayTicks < 1
  ) {
    issues.push({ code: 'invalid_decay_ticks', field: 'decayTicks' })
  }
  if (
    typeof input.initialValue !== 'number' ||
    !Number.isFinite(input.initialValue) ||
    input.initialValue < 0
  ) {
    issues.push({ code: 'invalid_initial_value', field: 'initialValue' })
  }
  const stability = token(input.stability)
  if (!STABILITY_SET.has(stability)) issues.push({ code: 'unknown_stability', field: 'stability' })
  return issuesResult(issues)
}

/** Deterministic remaining value after elapsed ticks and handling. */
export function remainingValue(
  record: UnstableSalvageRecord,
  currentTick: number,
  handling: SalvageHandling,
): number {
  if (record.stability === 'stable') return record.initialValue
  if (handling === 'stabilize' || handling === 'process') return record.initialValue
  if (handling === 'abandon') return 0
  const elapsed = Math.max(0, currentTick - record.recoveredAtTick)
  if (elapsed >= record.decayTicks) return 0
  const fraction = 1 - elapsed / record.decayTicks
  return Math.max(0, Math.round(record.initialValue * fraction))
}

export const UNSTABLE_SALVAGE_FIXTURE: readonly UnstableSalvageRecord[] = Object.freeze([
  Object.freeze({
    id: 'salvage-decay:unstable-crystal',
    resourceId: 'resource:crystal-shard',
    recoveredAtTick: 10,
    decayTicks: 5,
    initialValue: 100,
    stability: 'unstable',
  }),
  Object.freeze({
    id: 'salvage-decay:stable-ore',
    resourceId: 'resource:iron-ore',
    recoveredAtTick: 10,
    decayTicks: 5,
    initialValue: 50,
    stability: 'stable',
  }),
])
