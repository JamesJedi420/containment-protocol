/**
 * SPE-3807 — durable operational-plan execution records.
 *
 * One authored clinical-observation sequence connected to SPE-2995. Completed
 * receipts and partial history persist; replay never reapplies a committed step.
 */

import type { GameState } from './models'
import {
  compareCodeUnitOrder,
  freezeCoordinationRecord,
  hasOwnEnumerableKey,
  isNonEmptyTrimmedString,
  isPlainRecord,
  parseFacilityRecordMap,
  sortUniqueCodes,
  withSortedAppliedKey,
  writeOptionalFacilityMapField,
} from './facilityCoordinationHydrate'
import {
  CONTAINMENT_LAB_OBSERVATION_PROCEDURE,
  buildProtectedLabFacts,
  parseProtectedRemoteWorkStation,
} from './protectedRemoteWorkLab'
import { listProtectedRemoteWorkGateBlockers } from './protectedRemoteWorkCell'
import {
  PROCEDURE_DEFINITION_SCHEMA_VERSION,
  type ProcedureDefinition,
} from './procedureDefinition'
import {
  executeCanonicalProcedureThroughCrossRoleAction,
  type CanonicalProcedureExecutionResult,
  type ProcedureExecutionPrerequisiteDecision,
  type ProcedureExecutionReceipt,
  type ProcedureToActionAdapterInput,
} from './procedureToActionAdapter'
import {
  revalidateOperationalPlanStep,
  type CompletedPlanStepEvidence,
  type OperationalPlanStep,
  type RevalidationOutcome,
} from './operationalPlanStepRevalidation'

export const OPERATIONAL_PLAN_EXECUTION_OWNER = 'SPE-3807' as const
export const CLINICAL_OBSERVATION_SEQUENCE_PLAN_ID = 'clinical_observation_sequence' as const

export const CLINICAL_OBSERVATION_ATTEST_PROCEDURE: ProcedureDefinition = {
  ...CONTAINMENT_LAB_OBSERVATION_PROCEDURE,
  schemaVersion: PROCEDURE_DEFINITION_SCHEMA_VERSION,
  procedureId: 'containment_lab_observation_attestation',
  canonicalName: 'Sealed reference sample observation attestation',
}

export const CLINICAL_OBSERVATION_SEQUENCE_STEPS: readonly OperationalPlanStep[] = Object.freeze([
  Object.freeze({
    stepId: 'observe',
    procedureId: CONTAINMENT_LAB_OBSERVATION_PROCEDURE.procedureId,
    requiredPriorStepIds: Object.freeze([]),
  }),
  Object.freeze({
    stepId: 'attest',
    procedureId: CLINICAL_OBSERVATION_ATTEST_PROCEDURE.procedureId,
    requiredPriorStepIds: Object.freeze(['observe']),
    fallbackStepId: 'hold_attest',
  }),
])

export const OPERATIONAL_PLAN_STAGES = [
  'ready',
  'awaiting_next',
  'completed',
  'blocked',
  'interrupted',
  'fallback_held',
  'aborted',
] as const
export type OperationalPlanStage = (typeof OPERATIONAL_PLAN_STAGES)[number]

export const OPERATIONAL_PLAN_REASON_CODES = [
  'malformed_input',
  'unknown_plan',
  'unknown_step',
  'missing_prior',
  'stale_conditions',
  'already_applied',
  'no_fallback',
  'procedure_execution_blocked',
  'illegal_transition',
  'stale_operation',
  'interrupted',
  'refused',
  'fallback_held',
  // Current station and operator blockers, shared with SPE-3501 except target_absent.
  'station_not_ready',
  'station_disconnected',
  'target_absent',
  'capability_unsupported',
  'operator_unavailable',
  'operator_unqualified',
  'zone_access_denied',
  'room_config_unsafe',
  'integrity_degraded',
] as const
export type OperationalPlanReasonCode = (typeof OPERATIONAL_PLAN_REASON_CODES)[number]

export type CompletedOperationalPlanStep = Readonly<{
  stepId: string
  executionKey: string
  receipt: ProcedureExecutionReceipt
  prerequisiteDecisionsAtCompletion: readonly ProcedureExecutionPrerequisiteDecision[]
}>

export type OperationalPlanExecutionRecord = Readonly<{
  executionId: string
  planId: typeof CLINICAL_OBSERVATION_SEQUENCE_PLAN_ID
  operatorRef: string
  stage: OperationalPlanStage
  completedSteps: readonly CompletedOperationalPlanStep[]
  reasonCodes: readonly OperationalPlanReasonCode[]
  appliedOperationKeys: readonly string[]
  lastOutcome?: string
}>

export type FacilityOperationalPlanExecutions = Readonly<
  Record<string, OperationalPlanExecutionRecord>
>

export type OperationalPlanResult = Readonly<{
  ok: boolean
  execution?: OperationalPlanExecutionRecord
  state?: GameState
  code?: OperationalPlanReasonCode
  reasonCodes: readonly OperationalPlanReasonCode[]
  revalidation?: RevalidationOutcome
  procedureExecution?: CanonicalProcedureExecutionResult
}>

const PROCEDURE_BY_STEP: Readonly<Record<string, ProcedureDefinition>> = Object.freeze({
  observe: CONTAINMENT_LAB_OBSERVATION_PROCEDURE,
  attest: CLINICAL_OBSERVATION_ATTEST_PROCEDURE,
})

function freezeExecution(record: OperationalPlanExecutionRecord): OperationalPlanExecutionRecord {
  return freezeCoordinationRecord({
    ...record,
    completedSteps: Object.freeze(
      record.completedSteps.map((step) =>
        Object.freeze({
          ...step,
          receipt: Object.freeze({ ...step.receipt }),
          prerequisiteDecisionsAtCompletion: Object.freeze(
            step.prerequisiteDecisionsAtCompletion.map((decision) => Object.freeze({ ...decision }))
          ),
        })
      )
    ),
  })
}

function parseReceipt(value: unknown): ProcedureExecutionReceipt | undefined {
  if (!isPlainRecord(value)) return undefined
  if (!isNonEmptyTrimmedString(value.executionKey)) return undefined
  if (!isNonEmptyTrimmedString(value.evaluationFingerprint)) return undefined
  if (typeof value.consequenceApplied !== 'boolean') return undefined
  return Object.freeze({
    executionKey: value.executionKey.trim(),
    evaluationFingerprint: value.evaluationFingerprint.trim(),
    consequenceApplied: value.consequenceApplied,
  })
}

function parseDecision(value: unknown): ProcedureExecutionPrerequisiteDecision | undefined {
  if (!isPlainRecord(value)) return undefined
  if (!isNonEmptyTrimmedString(value.ownerRef)) return undefined
  if (!isNonEmptyTrimmedString(value.prerequisiteClass)) return undefined
  if (value.state !== 'satisfied' && value.state !== 'degraded' && value.state !== 'blocked') {
    return undefined
  }
  if (!isNonEmptyTrimmedString(value.reason)) return undefined
  return Object.freeze({
    ownerRef: value.ownerRef.trim(),
    prerequisiteClass:
      value.prerequisiteClass.trim() as ProcedureExecutionPrerequisiteDecision['prerequisiteClass'],
    state: value.state,
    reason: value.reason.trim(),
  })
}

function parseCompletedStep(value: unknown): CompletedOperationalPlanStep | undefined {
  if (!isPlainRecord(value)) return undefined
  if (!isNonEmptyTrimmedString(value.stepId) || !isNonEmptyTrimmedString(value.executionKey)) {
    return undefined
  }
  const receipt = parseReceipt(value.receipt)
  if (!receipt || !Array.isArray(value.prerequisiteDecisionsAtCompletion)) return undefined
  const decisions = value.prerequisiteDecisionsAtCompletion
    .map(parseDecision)
    .filter(
      (decision): decision is ProcedureExecutionPrerequisiteDecision => decision !== undefined
    )
  if (decisions.length !== value.prerequisiteDecisionsAtCompletion.length) return undefined
  return Object.freeze({
    stepId: value.stepId.trim(),
    executionKey: value.executionKey.trim(),
    receipt,
    prerequisiteDecisionsAtCompletion: Object.freeze(decisions),
  })
}

const ACTIVE_STAGES: readonly OperationalPlanStage[] = ['ready', 'awaiting_next', 'blocked']

function planStepExecutionKey(executionId: string, stepId: string): string {
  return `plan:${executionId}:${stepId}`
}

/** Completed steps must be the authored prefix, each with its own applied receipt. */
function isConsistentHistory(
  executionId: string,
  stage: OperationalPlanStage,
  completedSteps: readonly CompletedOperationalPlanStep[]
): boolean {
  const total = CLINICAL_OBSERVATION_SEQUENCE_STEPS.length
  const completed = completedSteps.length
  const authored = completedSteps.every((step, index) => {
    const key = planStepExecutionKey(executionId, step.stepId)
    return (
      step.stepId === CLINICAL_OBSERVATION_SEQUENCE_STEPS[index]?.stepId &&
      step.executionKey === key &&
      step.receipt.executionKey === key &&
      step.receipt.consequenceApplied
    )
  })
  if (!authored) return false
  switch (stage) {
    case 'ready':
    case 'blocked':
      return completed === 0
    case 'awaiting_next':
    case 'fallback_held':
      return completed > 0 && completed < total
    case 'completed':
      return completed === total
    case 'interrupted':
    case 'aborted':
      return completed < total
  }
}

function parseExecutionRecord(
  raw: unknown,
  id: string
): OperationalPlanExecutionRecord | undefined {
  if (!isPlainRecord(raw)) return undefined
  if (!isNonEmptyTrimmedString(raw.executionId) || raw.executionId.trim() !== id) return undefined
  if (raw.planId !== CLINICAL_OBSERVATION_SEQUENCE_PLAN_ID) return undefined
  if (!isNonEmptyTrimmedString(raw.operatorRef)) return undefined
  if (!OPERATIONAL_PLAN_STAGES.includes(raw.stage as OperationalPlanStage)) return undefined
  if (!Array.isArray(raw.completedSteps) || !Array.isArray(raw.reasonCodes)) return undefined
  if (!Array.isArray(raw.appliedOperationKeys)) return undefined
  const completedSteps = raw.completedSteps
    .map(parseCompletedStep)
    .filter((step): step is CompletedOperationalPlanStep => step !== undefined)
  if (completedSteps.length !== raw.completedSteps.length) return undefined
  if (!isConsistentHistory(id, raw.stage as OperationalPlanStage, completedSteps)) return undefined
  const reasonCodes = raw.reasonCodes.filter((code): code is OperationalPlanReasonCode =>
    OPERATIONAL_PLAN_REASON_CODES.includes(code as OperationalPlanReasonCode)
  )
  if (reasonCodes.length !== raw.reasonCodes.length) return undefined
  const appliedOperationKeys = raw.appliedOperationKeys.filter(isNonEmptyTrimmedString)
  if (appliedOperationKeys.length !== raw.appliedOperationKeys.length) return undefined
  return freezeExecution({
    executionId: id,
    planId: CLINICAL_OBSERVATION_SEQUENCE_PLAN_ID,
    operatorRef: raw.operatorRef.trim(),
    stage: raw.stage as OperationalPlanStage,
    completedSteps: Object.freeze(completedSteps),
    reasonCodes: sortUniqueCodes(reasonCodes),
    appliedOperationKeys: Object.freeze([...appliedOperationKeys].sort(compareCodeUnitOrder)),
    ...(isNonEmptyTrimmedString(raw.lastOutcome) ? { lastOutcome: raw.lastOutcome.trim() } : {}),
  })
}

export function parseFacilityOperationalPlanExecutions(
  value: unknown
): FacilityOperationalPlanExecutions | undefined {
  return parseFacilityRecordMap(value, parseExecutionRecord)
}

function readExecutions(state: GameState): FacilityOperationalPlanExecutions {
  return (
    parseFacilityOperationalPlanExecutions(state.facilityOperationalPlanExecutions) ??
    Object.freeze({})
  )
}

function upsertExecution(state: GameState, execution: OperationalPlanExecutionRecord): GameState {
  return writeOptionalFacilityMapField(
    state,
    'facilityOperationalPlanExecutions',
    Object.freeze({ ...readExecutions(state), [execution.executionId]: execution })
  )
}

function evidenceFrom(
  record: OperationalPlanExecutionRecord
): readonly CompletedPlanStepEvidence[] {
  return record.completedSteps.map((step) => ({
    stepId: step.stepId,
    receipt: step.receipt,
    prerequisiteDecisionsAtCompletion: step.prerequisiteDecisionsAtCompletion,
  }))
}

export function buildOperationalPlanStepAdapter(
  state: GameState,
  operatorRef: string,
  executionId: string,
  stepId: string
): ProcedureToActionAdapterInput | undefined {
  const definition = PROCEDURE_BY_STEP[stepId]
  if (!definition) return undefined
  const facts = buildProtectedLabFacts(state, operatorRef, `${executionId}:${stepId}`)
  return {
    ...facts.procedureAdapter,
    definition,
    executionKey: planStepExecutionKey(executionId, stepId),
    priorReceipts: [],
  }
}

/** Name the current station and operator facts that stop the next step. */
function listCurrentBlockers(
  state: GameState,
  record: OperationalPlanExecutionRecord
): readonly OperationalPlanReasonCode[] {
  const { station, gates } = buildProtectedLabFacts(state, record.operatorRef, record.executionId)
  const targetAbsent = station?.connected === true && !station.targetPresent
  return listProtectedRemoteWorkGateBlockers(gates).map((code) =>
    code === 'station_disconnected' && targetAbsent ? 'target_absent' : code
  )
}

function reject(
  state: GameState,
  code: OperationalPlanReasonCode,
  execution?: OperationalPlanExecutionRecord
): OperationalPlanResult {
  return { ok: false, code, reasonCodes: [code], state, execution }
}

export function createOperationalPlanExecution(
  state: GameState,
  input: {
    readonly executionId: string
    readonly operatorRef: string
    readonly operationKey: string
  }
): OperationalPlanResult {
  const executionId = input.executionId.trim()
  const operatorRef = input.operatorRef.trim()
  const operationKey = input.operationKey.trim()
  if (!executionId || !operatorRef || !operationKey) return reject(state, 'malformed_input')
  if (!Object.hasOwn(state.agents, operatorRef)) return reject(state, 'malformed_input')
  if (!parseProtectedRemoteWorkStation(state.facilityProtectedRemoteWorkStation)) {
    return reject(state, 'procedure_execution_blocked')
  }
  const existing = readExecutions(state)[executionId]
  if (existing) {
    return existing.appliedOperationKeys.includes(operationKey)
      ? { ok: true, execution: existing, state, reasonCodes: existing.reasonCodes }
      : reject(state, 'stale_operation', existing)
  }
  const execution = freezeExecution({
    executionId,
    planId: CLINICAL_OBSERVATION_SEQUENCE_PLAN_ID,
    operatorRef,
    stage: 'ready',
    completedSteps: Object.freeze([]),
    reasonCodes: Object.freeze([]),
    appliedOperationKeys: withSortedAppliedKey([], operationKey),
    lastOutcome: 'plan_ready',
  })
  // Starting is the player's explicit briefing decision; executing a step never briefs.
  const briefed = briefOperator(state, operatorRef)
  return { ok: true, execution, state: upsertExecution(briefed, execution), reasonCodes: [] }
}

function currentRecord(
  state: GameState,
  executionId: string
): OperationalPlanExecutionRecord | undefined {
  const map = readExecutions(state)
  return hasOwnEnumerableKey(map, executionId) ? map[executionId] : undefined
}

function briefOperator(state: GameState, operatorRef: string): GameState {
  const station = parseProtectedRemoteWorkStation(state.facilityProtectedRemoteWorkStation)
  if (!station || station.briefedOperatorRefs.includes(operatorRef)) return state
  return {
    ...state,
    facilityProtectedRemoteWorkStation: {
      ...station,
      briefedOperatorRefs: [...new Set([...station.briefedOperatorRefs, operatorRef])],
    },
  }
}

export function executeOperationalPlanStep(
  state: GameState,
  input: {
    readonly executionId: string
    readonly stepId: string
    readonly operationKey: string
  }
): OperationalPlanResult {
  const operationKey = input.operationKey.trim()
  const executionId = input.executionId.trim()
  const stepId = input.stepId.trim()
  if (!operationKey || !executionId || !stepId) return reject(state, 'malformed_input')
  const record = currentRecord(state, executionId)
  if (!record) return reject(state, 'stale_operation')
  if (record.appliedOperationKeys.includes(operationKey)) {
    return { ok: true, execution: record, state, reasonCodes: record.reasonCodes }
  }
  if (['completed', 'interrupted', 'fallback_held', 'aborted'].includes(record.stage)) {
    return reject(state, 'illegal_transition', record)
  }

  const adapter = buildOperationalPlanStepAdapter(state, record.operatorRef, executionId, stepId)
  if (!adapter) return reject(state, 'unknown_step', record)

  const revalidation = revalidateOperationalPlanStep({
    planSteps: CLINICAL_OBSERVATION_SEQUENCE_STEPS,
    completedEvidence: evidenceFrom(record),
    currentAdapter: adapter,
    targetStepId: stepId,
  })
  // Rejected attempts leave operationKey unrecorded, so the same command can be retried.
  if (!revalidation.ok) {
    // no_fallback means readiness failed on a step without a fallback; name the actual cause.
    const blockers = revalidation.reason === 'no_fallback' ? listCurrentBlockers(state, record) : []
    const blocked = freezeExecution({
      ...record,
      stage: record.completedSteps.length > 0 ? 'awaiting_next' : 'blocked',
      reasonCodes: sortUniqueCodes(blockers.length > 0 ? blockers : [revalidation.reason]),
      lastOutcome: blockers.length > 0 ? 'step_blocked' : revalidation.reason,
    })
    return {
      ok: false,
      execution: blocked,
      state: upsertExecution(state, blocked),
      code: revalidation.reason,
      reasonCodes: blocked.reasonCodes,
      revalidation,
    }
  }
  if (revalidation.outcome === 'fallback') {
    const stale = freezeExecution({
      ...record,
      reasonCodes: sortUniqueCodes(['stale_conditions', ...listCurrentBlockers(state, record)]),
      lastOutcome: 'stale_conditions',
    })
    return {
      ok: false,
      execution: stale,
      state: upsertExecution(state, stale),
      code: 'stale_conditions',
      reasonCodes: stale.reasonCodes,
      revalidation,
    }
  }

  const procedureExecution = executeCanonicalProcedureThroughCrossRoleAction({
    ...adapter,
    priorReceipts: record.completedSteps.map((step) => step.receipt),
  })
  if (!procedureExecution.ok || procedureExecution.outcome !== 'executed') {
    const already =
      procedureExecution.ok && procedureExecution.outcome === 'already_applied'
        ? 'already_applied'
        : 'procedure_execution_blocked'
    const blocked = freezeExecution({
      ...record,
      stage: record.completedSteps.length > 0 ? 'awaiting_next' : 'blocked',
      reasonCodes: sortUniqueCodes([already]),
      lastOutcome: already,
    })
    return {
      ok: false,
      execution: blocked,
      state: upsertExecution(state, blocked),
      code: already,
      reasonCodes: blocked.reasonCodes,
      revalidation,
      procedureExecution,
    }
  }

  const completedStep: CompletedOperationalPlanStep = Object.freeze({
    stepId,
    executionKey: adapter.executionKey,
    receipt: Object.freeze({
      executionKey: adapter.executionKey,
      evaluationFingerprint: procedureExecution.readiness.evaluationFingerprint,
      consequenceApplied: true,
    }),
    prerequisiteDecisionsAtCompletion: Object.freeze(
      adapter.prerequisiteDecisions.map((decision) => Object.freeze({ ...decision }))
    ),
  })
  const completedSteps = Object.freeze([...record.completedSteps, completedStep])
  const finished = completedSteps.some((step) => step.stepId === 'attest')
  const next = freezeExecution({
    ...record,
    stage: finished ? 'completed' : 'awaiting_next',
    completedSteps,
    reasonCodes: Object.freeze([]),
    appliedOperationKeys: withSortedAppliedKey(record.appliedOperationKeys, operationKey),
    lastOutcome: finished ? 'plan_completed' : `${stepId}_completed`,
  })
  return {
    ok: true,
    execution: next,
    state: upsertExecution(state, next),
    reasonCodes: [],
    revalidation,
    procedureExecution,
  }
}

function revalidateAttest(
  state: GameState,
  record: OperationalPlanExecutionRecord
): RevalidationOutcome | undefined {
  const adapter = buildOperationalPlanStepAdapter(
    state,
    record.operatorRef,
    record.executionId,
    'attest'
  )
  return (
    adapter &&
    revalidateOperationalPlanStep({
      planSteps: CLINICAL_OBSERVATION_SEQUENCE_STEPS,
      completedEvidence: evidenceFrom(record),
      currentAdapter: adapter,
      targetStepId: 'attest',
    })
  )
}

export function applyOperationalPlanFallback(
  state: GameState,
  input: { readonly executionId: string; readonly operationKey: string }
): OperationalPlanResult {
  const operationKey = input.operationKey.trim()
  const record = currentRecord(state, input.executionId.trim())
  if (!operationKey) return reject(state, 'malformed_input')
  if (!record) return reject(state, 'stale_operation')
  if (record.appliedOperationKeys.includes(operationKey)) {
    return { ok: true, execution: record, state, reasonCodes: record.reasonCodes }
  }
  if (record.stage !== 'awaiting_next' && record.stage !== 'blocked') {
    return reject(state, 'illegal_transition', record)
  }
  const revalidation = revalidateAttest(state, record)
  if (!revalidation) return reject(state, 'unknown_step', record)
  if (revalidation.ok && revalidation.outcome === 'fallback') {
    const held = freezeExecution({
      ...record,
      stage: 'fallback_held',
      reasonCodes: sortUniqueCodes([
        'fallback_held',
        'stale_conditions',
        ...listCurrentBlockers(state, record),
      ]),
      appliedOperationKeys: withSortedAppliedKey(record.appliedOperationKeys, operationKey),
      lastOutcome: 'hold_attest',
    })
    return {
      ok: true,
      execution: held,
      state: upsertExecution(state, held),
      reasonCodes: held.reasonCodes,
      revalidation,
    }
  }
  return reject(state, revalidation.ok ? 'illegal_transition' : revalidation.reason, record)
}

export function interruptOperationalPlan(
  state: GameState,
  input: {
    readonly executionId: string
    readonly operationKey: string
    readonly reason: 'interrupted' | 'refused'
  }
): OperationalPlanResult {
  const operationKey = input.operationKey.trim()
  const record = currentRecord(state, input.executionId.trim())
  if (!operationKey) return reject(state, 'malformed_input')
  if (!record) return reject(state, 'stale_operation')
  if (record.appliedOperationKeys.includes(operationKey)) {
    return { ok: true, execution: record, state, reasonCodes: record.reasonCodes }
  }
  if (['completed', 'interrupted', 'fallback_held', 'aborted'].includes(record.stage)) {
    return reject(state, 'illegal_transition', record)
  }
  const next = freezeExecution({
    ...record,
    stage: input.reason === 'refused' ? 'aborted' : 'interrupted',
    reasonCodes: sortUniqueCodes([input.reason]),
    appliedOperationKeys: withSortedAppliedKey(record.appliedOperationKeys, operationKey),
    lastOutcome: input.reason,
  })
  return {
    ok: true,
    execution: next,
    state: upsertExecution(state, next),
    reasonCodes: next.reasonCodes,
  }
}

export function projectOperationalPlanExplainability(
  state: GameState,
  record: OperationalPlanExecutionRecord
): Readonly<{
  executionId: string
  stage: OperationalPlanStage
  completedStepIds: readonly string[]
  nextStepId: string | null
  fallbackAvailable: boolean
  /** Derived from current state, so a cleared condition disappears. */
  currentBlockers: readonly OperationalPlanReasonCode[]
  acknowledgement: string
  reasonCodes: readonly OperationalPlanReasonCode[]
}> {
  const completedStepIds = record.completedSteps.map((step) => step.stepId)
  const active = ACTIVE_STAGES.includes(record.stage)
  const nextStep = active
    ? (CLINICAL_OBSERVATION_SEQUENCE_STEPS.find((step) => !completedStepIds.includes(step.stepId))
        ?.stepId ?? null)
    : null
  return Object.freeze({
    executionId: record.executionId,
    stage: record.stage,
    completedStepIds: Object.freeze(completedStepIds),
    nextStepId: nextStep,
    fallbackAvailable: active && revalidateAttest(state, record)?.outcome === 'fallback',
    currentBlockers: Object.freeze(active ? [...listCurrentBlockers(state, record)] : []),
    acknowledgement: record.lastOutcome ?? record.stage,
    reasonCodes: record.reasonCodes,
  })
}
