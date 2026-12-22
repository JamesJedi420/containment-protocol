/**
 * SPE-3520 — Triggered-effect recursion guard and execution-chain budget.
 *
 * Pure decision contract: given one chain's recorded lineage and a proposed step, say whether
 * the owning runtime may execute it. It applies no effects, dispatches no events, and holds no
 * GameState. The caller must commit an executed effect and store the returned chain state
 * together, so that a retry of that delivery is recognized as a duplicate.
 *
 * A step caused by a chain step must stay in that chain. Starting a new chain for it would reset
 * the budget and drop its ancestry, which this module cannot detect.
 */

/** Why a chain stopped expanding. Recorded once; it never changes afterwards. */
export const CHAIN_TERMINATION_REASONS = [
  'self_trigger_cycle',
  'mutual_cycle',
  'multi_node_cycle',
  'step_budget_exceeded',
] as const
export type ChainTerminationReason = (typeof CHAIN_TERMINATION_REASONS)[number]

/** Why a call was refused without affecting the chain. */
export type ChainRejectionReason =
  | 'missing_chain_identity'
  | 'invalid_step_budget'
  | 'malformed_chain_state'
  | 'malformed_step'
  | 'chain_mismatch'
  | 'missing_parent'
  | 'unknown_parent'
  | 'delivery_conflict'
  | 'repeat_limit_conflict'

/** One step the guard allowed to execute. */
export interface TriggeredEffectStep {
  /** Unique per attempted trigger occurrence, and identical when that occurrence is redelivered. */
  readonly deliveryId: string
  /** Delivery that caused this one. Null only for the first step of the chain. */
  readonly parentDeliveryId: string | null
  /**
   * `effectId`, `sourceId` and `targetId` are stable references that together identify what
   * repeats in a cycle. Passing per-delivery values here would leave only the step budget.
   */
  readonly effectId: string
  readonly sourceId: string
  readonly targetId: string
  /** Authored number of times this effect/source/target may recur among its own ancestors. */
  readonly repeatLimit: number
}

export interface ProposedTriggeredEffectStep extends Omit<TriggeredEffectStep, 'repeatLimit'> {
  readonly chainId: string
  /** Defaults to 0: any recurrence is a cycle. */
  readonly repeatLimit?: number
}

export interface ChainTermination {
  readonly reason: ChainTerminationReason
  /** The delivery that was refused, and the delivery that tried to trigger it. */
  readonly deliveryId: string
  readonly parentDeliveryId: string | null
  /** Deliveries from the repeated ancestor through the refused one. Empty for budget stops. */
  readonly cyclePath: readonly string[]
}

/** JSON-safe chain record. Steps are in execution order, so parents always precede children. */
export interface TriggeredEffectChainState {
  readonly chainId: string
  /** Number of steps this chain may execute, fixed when the chain starts. */
  readonly stepBudget: number
  readonly steps: readonly TriggeredEffectStep[]
  readonly termination: ChainTermination | null
}

export type ChainStartResult =
  | { readonly ok: true; readonly state: TriggeredEffectChainState }
  | {
      readonly ok: false
      readonly reason: Extract<
        ChainRejectionReason,
        'missing_chain_identity' | 'invalid_step_budget'
      >
    }

/**
 * Only `execute` permits applying the effect. Only results carrying `state` change the record.
 * `rejected` is a refused call, not a chain halt: a stray or malformed step cannot stop a chain.
 */
export type ChainStepResult =
  | {
      readonly kind: 'execute'
      readonly state: TriggeredEffectChainState
      /** Deliveries from the chain root through this step. */
      readonly lineage: readonly string[]
    }
  | { readonly kind: 'duplicate' }
  | {
      readonly kind: 'terminated'
      readonly state: TriggeredEffectChainState
      readonly termination: ChainTermination
    }
  | { readonly kind: 'rejected'; readonly reason: ChainRejectionReason }

export type StaticTriggerCycleResult =
  | { readonly kind: 'acyclic' }
  /** Node path whose last entry repeats the first. */
  | { readonly kind: 'cycle'; readonly path: readonly string[] }
  | { readonly kind: 'malformed'; readonly edgeIndex: number | null }

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value === value.trim()
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

/** Locale-independent, so results match on every machine. */
function compareCodeUnit(left: string, right: string): number {
  if (left < right) return -1
  return left > right ? 1 : 0
}

function parseStep(value: unknown): TriggeredEffectStep | null {
  if (!isRecord(value)) return null
  const { deliveryId, parentDeliveryId, effectId, sourceId, targetId, repeatLimit } = value
  if (!isId(deliveryId) || !isId(effectId) || !isId(sourceId) || !isId(targetId)) return null
  if (parentDeliveryId !== null && !isId(parentDeliveryId)) return null
  if (!isCount(repeatLimit)) return null
  return Object.freeze({ deliveryId, parentDeliveryId, effectId, sourceId, targetId, repeatLimit })
}

function parseTermination(
  value: unknown,
  steps: ReadonlyMap<string, TriggeredEffectStep>
): ChainTermination | null {
  if (!isRecord(value)) return null
  const { deliveryId, parentDeliveryId, cyclePath } = value
  const reason = CHAIN_TERMINATION_REASONS.find((entry) => entry === value.reason)
  if (!reason || !isId(deliveryId) || steps.has(deliveryId)) return null
  // The first step always executes, so a refused step always has an executed parent.
  if (!isId(parentDeliveryId) || !steps.has(parentDeliveryId)) return null
  if (!Array.isArray(cyclePath) || !cyclePath.every(isId)) return null
  if (reason === 'step_budget_exceeded') {
    if (cyclePath.length !== 0) return null
  } else if (
    cyclePath.length < 2 ||
    cyclePath.at(-1) !== deliveryId ||
    !cyclePath.slice(0, -1).every((id) => steps.has(id))
  ) {
    return null
  }
  return Object.freeze({
    reason,
    deliveryId,
    parentDeliveryId,
    cyclePath: Object.freeze([...cyclePath]),
  })
}

/**
 * Validate a chain record of unknown origin, such as one restored from JSON. Returns null rather
 * than repairing it, because a repaired lineage could hide a cycle or restore spent budget.
 * This checks structure only; it does not re-derive whether each past decision was correct.
 */
export function parseTriggeredEffectChainState(value: unknown): TriggeredEffectChainState | null {
  if (!isRecord(value) || !isId(value.chainId) || !Array.isArray(value.steps)) return null
  if (!isCount(value.stepBudget) || value.stepBudget === 0) return null
  if (value.steps.length > value.stepBudget) return null

  const stepsById = new Map<string, TriggeredEffectStep>()
  for (const entry of value.steps) {
    const step = parseStep(entry)
    if (!step || stepsById.has(step.deliveryId)) return null
    const isRoot = stepsById.size === 0
    if (isRoot !== (step.parentDeliveryId === null)) return null
    if (step.parentDeliveryId !== null && !stepsById.has(step.parentDeliveryId)) return null
    stepsById.set(step.deliveryId, step)
  }

  const termination =
    value.termination === null ? null : parseTermination(value.termination, stepsById)
  if (value.termination !== null && termination === null) return null

  return Object.freeze({
    chainId: value.chainId,
    stepBudget: value.stepBudget,
    steps: Object.freeze([...stepsById.values()]),
    termination,
  })
}

/** Open a chain. The budget is required: there is no default that could silently cap content. */
export function startTriggeredEffectChain(input: {
  readonly chainId: string
  readonly stepBudget: number
}): ChainStartResult {
  if (!isRecord(input) || !isId(input.chainId)) {
    return { ok: false, reason: 'missing_chain_identity' }
  }
  if (!isCount(input.stepBudget) || input.stepBudget === 0) {
    return { ok: false, reason: 'invalid_step_budget' }
  }
  return {
    ok: true,
    state: Object.freeze({
      chainId: input.chainId,
      stepBudget: input.stepBudget,
      steps: Object.freeze([]),
      termination: null,
    }),
  }
}

function repeats(left: TriggeredEffectStep, right: TriggeredEffectStep): boolean {
  return (
    left.effectId === right.effectId &&
    left.sourceId === right.sourceId &&
    left.targetId === right.targetId
  )
}

function rejected(reason: ChainRejectionReason): Extract<ChainStepResult, { kind: 'rejected' }> {
  return { kind: 'rejected', reason }
}

function cycleReason(cycleLength: number): ChainTerminationReason {
  if (cycleLength === 1) return 'self_trigger_cycle'
  if (cycleLength === 2) return 'mutual_cycle'
  return 'multi_node_cycle'
}

interface StepAncestry {
  /** Deliveries from the chain root through the step. */
  readonly lineage: readonly string[]
  /** Ancestors that repeat the step, and the distance to the nearest one. */
  readonly occurrences: number
  readonly cycleLength: number
}

/** Walks ancestors only, so sibling branches that reach the same effect are not cycles. */
function traceAncestry(
  step: TriggeredEffectStep,
  stepsById: ReadonlyMap<string, TriggeredEffectStep>
): StepAncestry | Extract<ChainStepResult, { kind: 'rejected' }> {
  const lineage = [step.deliveryId]
  let occurrences = 0
  let cycleLength = 0
  let ancestorId = step.parentDeliveryId
  while (ancestorId !== null) {
    const ancestor = stepsById.get(ancestorId)
    if (!ancestor) return rejected('unknown_parent')
    if (repeats(ancestor, step)) {
      if (ancestor.repeatLimit !== step.repeatLimit) return rejected('repeat_limit_conflict')
      occurrences += 1
      if (occurrences === 1) cycleLength = lineage.length
    }
    lineage.push(ancestorId)
    ancestorId = ancestor.parentDeliveryId
  }
  return { lineage: Object.freeze(lineage.reverse()), occurrences, cycleLength }
}

/**
 * Decide one proposed step. Checks run in a fixed order, which also decides the reported reason:
 * invalid input, duplicate delivery, existing termination, lineage, cycle, then budget.
 */
export function evaluateTriggeredEffectStep(
  currentState: TriggeredEffectChainState,
  proposed: ProposedTriggeredEffectStep
): ChainStepResult {
  const state = parseTriggeredEffectChainState(currentState)
  if (!state) return rejected('malformed_chain_state')
  if (!isRecord(proposed)) return rejected('malformed_step')
  if (!isId(proposed.chainId)) return rejected('missing_chain_identity')
  if (proposed.chainId !== state.chainId) return rejected('chain_mismatch')
  if (proposed.parentDeliveryId === undefined) return rejected('missing_parent')
  const step = parseStep({ ...proposed, repeatLimit: proposed.repeatLimit ?? 0 })
  if (!step) return rejected('malformed_step')

  const stepsById = new Map(state.steps.map((entry) => [entry.deliveryId, entry]))
  const delivered = stepsById.get(step.deliveryId)
  if (delivered) {
    const sameContent =
      repeats(delivered, step) &&
      delivered.parentDeliveryId === step.parentDeliveryId &&
      delivered.repeatLimit === step.repeatLimit
    return sameContent ? { kind: 'duplicate' } : rejected('delivery_conflict')
  }

  if (state.termination) return { kind: 'terminated', state, termination: state.termination }

  if (step.parentDeliveryId === null && state.steps.length > 0) return rejected('missing_parent')
  const ancestry = traceAncestry(step, stepsById)
  if ('kind' in ancestry) return ancestry
  const { lineage, occurrences, cycleLength } = ancestry

  const terminate = (
    reason: ChainTerminationReason,
    cyclePath: readonly string[]
  ): ChainStepResult => {
    const termination = Object.freeze({
      reason,
      deliveryId: step.deliveryId,
      parentDeliveryId: step.parentDeliveryId,
      cyclePath: Object.freeze([...cyclePath]),
    })
    return { kind: 'terminated', state: Object.freeze({ ...state, termination }), termination }
  }

  if (occurrences > step.repeatLimit) {
    return terminate(cycleReason(cycleLength), lineage.slice(-(cycleLength + 1)))
  }
  if (state.steps.length >= state.stepBudget) return terminate('step_budget_exceeded', [])

  return {
    kind: 'execute',
    state: Object.freeze({ ...state, steps: Object.freeze([...state.steps, step]) }),
    lineage,
  }
}

/**
 * Authoring-time check for trigger cycles that are provable without running anything.
 *
 * Nodes are opaque: use one node per effect *and* fixed source/target binding, and leave out edges
 * whose target is chosen at runtime, because those may never repeat. Whether a reported cycle is
 * acceptable because it has an authored repeat limit is the authoring owner's decision.
 * The result does not depend on edge order. Only one cycle is returned, even if there are more.
 */
export function findStaticTriggerCycle(
  edges: readonly { readonly from: string; readonly to: string }[]
): StaticTriggerCycleResult {
  if (!Array.isArray(edges)) return { kind: 'malformed', edgeIndex: null }
  const outgoing = new Map<string, Set<string>>()
  for (const [edgeIndex, edge] of edges.entries()) {
    if (!isRecord(edge) || !isId(edge.from) || !isId(edge.to)) {
      return { kind: 'malformed', edgeIndex }
    }
    const targets = outgoing.get(edge.from) ?? new Set<string>()
    targets.add(edge.to)
    outgoing.set(edge.from, targets)
  }

  const sortedTargets = (node: string) => [...(outgoing.get(node) ?? [])].sort(compareCodeUnit)
  const finished = new Set<string>()
  for (const start of [...outgoing.keys()].sort(compareCodeUnit)) {
    if (finished.has(start)) continue
    const path = [start]
    const onPath = new Set(path)
    const pending = [sortedTargets(start)]
    while (path.length > 0) {
      const next = pending.at(-1)?.shift()
      if (next === undefined) {
        pending.pop()
        const done = path.pop() as string
        onPath.delete(done)
        finished.add(done)
      } else if (onPath.has(next)) {
        return { kind: 'cycle', path: Object.freeze([...path.slice(path.indexOf(next)), next]) }
      } else if (!finished.has(next)) {
        path.push(next)
        onPath.add(next)
        pending.push(sortedTargets(next))
      }
    }
  }
  return { kind: 'acyclic' }
}
