import { describe, expect, it } from 'vitest'
import {
  evaluateTriggeredEffectStep,
  findStaticTriggerCycle,
  parseTriggeredEffectChainState,
  startTriggeredEffectChain,
  type ChainStepResult,
  type ProposedTriggeredEffectStep,
  type TriggeredEffectChainState,
} from './triggeredEffectRecursionGuard'

function start(stepBudget = 10, chainId = 'chain-1'): TriggeredEffectChainState {
  const result = startTriggeredEffectChain({ chainId, stepBudget })
  if (!result.ok) throw new Error(result.reason)
  return result.state
}

function step(
  deliveryId: string,
  parentDeliveryId: string | null,
  effectId: string,
  overrides: Partial<ProposedTriggeredEffectStep> = {}
): ProposedTriggeredEffectStep {
  return {
    chainId: 'chain-1',
    deliveryId,
    parentDeliveryId,
    effectId,
    sourceId: 'source',
    targetId: 'target',
    ...overrides,
  }
}

function execute(
  state: TriggeredEffectChainState,
  ...steps: ProposedTriggeredEffectStep[]
): TriggeredEffectChainState {
  return steps.reduce((current, next) => {
    const result = evaluateTriggeredEffectStep(current, next)
    if (result.kind !== 'execute') throw new Error(`${next.deliveryId}: ${JSON.stringify(result)}`)
    return result.state
  }, state)
}

function expectTerminated(result: ChainStepResult) {
  if (result.kind !== 'terminated') throw new Error(JSON.stringify(result))
  return result
}

/** Synthetic stand-in for an owning runtime: a queue that commits only `execute` results. */
function runChain(
  stepBudget: number,
  root: string,
  nextEffects: (effectId: string, committed: readonly string[]) => readonly string[],
  duplicateEveryDelivery = false
) {
  let state = start(stepBudget)
  const committed: string[] = []
  const queue = [step('d1', null, root)]
  let deliveries = 1
  while (queue.length > 0) {
    const proposed = queue.shift() as ProposedTriggeredEffectStep
    const attempts = duplicateEveryDelivery ? 2 : 1
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const result = evaluateTriggeredEffectStep(state, proposed)
      if (result.kind === 'terminated') return { state: result.state, committed }
      if (result.kind !== 'execute') continue
      state = result.state
      committed.push(proposed.effectId)
      for (const effectId of nextEffects(proposed.effectId, committed)) {
        deliveries += 1
        queue.push(step(`d${deliveries}`, proposed.deliveryId, effectId))
      }
    }
  }
  return { state, committed }
}

describe('cycle termination', () => {
  it('stops a direct self-trigger that arrives as a new delivery', () => {
    const state = execute(start(), step('d1', null, 'a'))
    const result = expectTerminated(evaluateTriggeredEffectStep(state, step('d2', 'd1', 'a')))
    expect(result.termination).toEqual({
      reason: 'self_trigger_cycle',
      deliveryId: 'd2',
      parentDeliveryId: 'd1',
      cyclePath: ['d1', 'd2'],
    })
    expect(result.state.steps).toEqual(state.steps)
  })

  it('stops a two-effect mutual cycle', () => {
    const state = execute(start(), step('d1', null, 'a'), step('d2', 'd1', 'b'))
    const { termination } = expectTerminated(
      evaluateTriggeredEffectStep(state, step('d3', 'd2', 'a'))
    )
    expect(termination.reason).toBe('mutual_cycle')
    expect(termination.cyclePath).toEqual(['d1', 'd2', 'd3'])
  })

  it('stops a multi-node cycle entered after a non-repeating prefix', () => {
    const state = execute(
      start(),
      step('d0', null, 'entry'),
      step('d1', 'd0', 'a'),
      step('d2', 'd1', 'b'),
      step('d3', 'd2', 'c')
    )
    const { termination } = expectTerminated(
      evaluateTriggeredEffectStep(state, step('d4', 'd3', 'a'))
    )
    expect(termination.reason).toBe('multi_node_cycle')
    expect(termination.cyclePath).toEqual(['d1', 'd2', 'd3', 'd4'])
  })

  it('keeps the first termination and refuses every later new step', () => {
    const state = execute(start(), step('d1', null, 'a'))
    const halted = expectTerminated(evaluateTriggeredEffectStep(state, step('d2', 'd1', 'a')))
    const later = expectTerminated(
      evaluateTriggeredEffectStep(halted.state, step('d3', 'd1', 'unrelated'))
    )
    expect(later.termination).toEqual(halted.termination)
    expect(later.state).toEqual(halted.state)
  })

  it('answers a redelivery of the refused step with the same termination', () => {
    const refused = step('d2', 'd1', 'a')
    const state = execute(start(), step('d1', null, 'a'))
    const halted = expectTerminated(evaluateTriggeredEffectStep(state, refused))
    expect(evaluateTriggeredEffectStep(halted.state, refused)).toEqual(halted)
  })
})

describe('lineage', () => {
  it('returns the path from the root through the executed step, without siblings', () => {
    const state = execute(
      start(),
      step('d1', null, 'a'),
      step('d2', 'd1', 'b'),
      step('d3', 'd1', 'sibling')
    )
    expect(evaluateTriggeredEffectStep(state, step('d4', 'd2', 'c'))).toMatchObject({
      kind: 'execute',
      lineage: ['d1', 'd2', 'd4'],
    })
  })
})

describe('valid repetition', () => {
  it('allows branches that rejoin on the same effect', () => {
    const state = execute(
      start(),
      step('d1', null, 'a'),
      step('d2', 'd1', 'b'),
      step('d3', 'd1', 'c'),
      step('d4', 'd2', 'joined'),
      step('d5', 'd3', 'joined')
    )
    expect(state.steps).toHaveLength(5)
    expect(state.termination).toBeNull()
  })

  it('allows one effect to pass across different targets or sources', () => {
    const state = execute(
      start(),
      step('d1', null, 'arc', { targetId: 't1' }),
      step('d2', 'd1', 'arc', { targetId: 't2' }),
      step('d3', 'd2', 'arc', { targetId: 't2', sourceId: 'other' })
    )
    expect(state.steps).toHaveLength(3)
    const back = evaluateTriggeredEffectStep(state, step('d4', 'd3', 'arc', { targetId: 't1' }))
    expect(expectTerminated(back).termination.reason).toBe('multi_node_cycle')
  })

  it('completes an authored bounded repeat and stops one step past it', () => {
    const limit = { repeatLimit: 2 }
    const state = execute(
      start(),
      step('d1', null, 'countdown', limit),
      step('d2', 'd1', 'countdown', limit),
      step('d3', 'd2', 'countdown', limit)
    )
    const over = evaluateTriggeredEffectStep(state, step('d4', 'd3', 'countdown', limit))
    expect(expectTerminated(over).termination).toMatchObject({
      reason: 'self_trigger_cycle',
      cyclePath: ['d3', 'd4'],
    })
  })

  it('does not let a later step raise the authored repeat limit', () => {
    const state = execute(start(), step('d1', null, 'a'))
    expect(evaluateTriggeredEffectStep(state, step('d2', 'd1', 'a', { repeatLimit: 5 }))).toEqual({
      kind: 'rejected',
      reason: 'repeat_limit_conflict',
    })
  })
})

describe('step budget', () => {
  it('executes exactly the declared number of steps, then stops', () => {
    const state = execute(
      start(3),
      step('d1', null, 'a'),
      step('d2', 'd1', 'b'),
      step('d3', 'd2', 'c')
    )
    expect(state.termination).toBeNull()
    const over = expectTerminated(evaluateTriggeredEffectStep(state, step('d4', 'd3', 'd')))
    expect(over.termination).toMatchObject({ reason: 'step_budget_exceeded', cyclePath: [] })
    expect(over.state.steps).toEqual(state.steps)
  })

  it('completes a long finite chain below its budget', () => {
    const { state, committed } = runChain(501, 'e1', (effectId) => {
      const index = Number(effectId.slice(1))
      return index < 500 ? [`e${index + 1}`] : []
    })
    expect(committed).toHaveLength(500)
    expect(state.termination).toBeNull()
  })

  it('reports the cycle when a step is both a cycle and over budget', () => {
    const state = execute(start(2), step('d1', null, 'a'), step('d2', 'd1', 'b'))
    const result = evaluateTriggeredEffectStep(state, step('d3', 'd2', 'a'))
    expect(expectTerminated(result).termination.reason).toBe('mutual_cycle')
  })

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    'refuses to start with budget %s',
    (stepBudget) => {
      expect(startTriggeredEffectChain({ chainId: 'chain-1', stepBudget })).toEqual({
        ok: false,
        reason: 'invalid_step_budget',
      })
    }
  )

  it('refuses to start without a chain identity', () => {
    for (const chainId of ['', '  ', ' padded', undefined as unknown as string]) {
      expect(startTriggeredEffectChain({ chainId, stepBudget: 1 })).toEqual({
        ok: false,
        reason: 'missing_chain_identity',
      })
    }
  })

  it('counts each chain separately', () => {
    const first = execute(start(1), step('d1', null, 'a'))
    expect(evaluateTriggeredEffectStep(first, step('d2', 'd1', 'b')).kind).toBe('terminated')
    const second = start(1, 'chain-2')
    const other = step('d1', null, 'a', { chainId: 'chain-2' })
    expect(evaluateTriggeredEffectStep(second, other).kind).toBe('execute')
  })
})

describe('duplicate delivery', () => {
  it('distinguishes a redelivery from a new step', () => {
    const state = execute(start(), step('d1', null, 'a'))
    expect(evaluateTriggeredEffectStep(state, step('d1', null, 'a'))).toEqual({ kind: 'duplicate' })
  })

  it('still recognizes duplicates at the budget limit and after termination', () => {
    const full = execute(start(1), step('d1', null, 'a'))
    expect(evaluateTriggeredEffectStep(full, step('d1', null, 'a')).kind).toBe('duplicate')
    const halted = expectTerminated(evaluateTriggeredEffectStep(full, step('d2', 'd1', 'b')))
    expect(evaluateTriggeredEffectStep(halted.state, step('d1', null, 'a')).kind).toBe('duplicate')
  })

  it('rejects a reused delivery id that carries different content', () => {
    const state = execute(start(), step('d1', null, 'a'), step('d2', 'd1', 'b'))
    for (const changed of [
      step('d2', 'd1', 'c'),
      step('d2', null, 'b'),
      step('d2', 'd1', 'b', { targetId: 'elsewhere' }),
      step('d2', 'd1', 'b', { repeatLimit: 1 }),
    ]) {
      expect(evaluateTriggeredEffectStep(state, changed)).toEqual({
        kind: 'rejected',
        reason: 'delivery_conflict',
      })
    }
  })
})

describe('fail-closed input', () => {
  const state = execute(start(), step('d1', null, 'a'))

  it.each<[string, unknown, string]>([
    ['non-record step', null, 'malformed_step'],
    [
      'missing chain id',
      { ...step('d2', 'd1', 'b'), chainId: undefined },
      'missing_chain_identity',
    ],
    ['another chain', step('d2', 'd1', 'b', { chainId: 'chain-2' }), 'chain_mismatch'],
    ['omitted parent', { ...step('d2', 'd1', 'b'), parentDeliveryId: undefined }, 'missing_parent'],
    ['second root', step('d2', null, 'b'), 'missing_parent'],
    ['unknown parent', step('d2', 'ghost', 'b'), 'unknown_parent'],
    ['own parent', step('d2', 'd2', 'b'), 'unknown_parent'],
    ['blank effect', step('d2', 'd1', ' '), 'malformed_step'],
    ['invalid repeat limit', step('d2', 'd1', 'b', { repeatLimit: -1 }), 'malformed_step'],
  ])('rejects %s without halting the chain', (_label, proposed, reason) => {
    const before = JSON.stringify(state)
    expect(evaluateTriggeredEffectStep(state, proposed as ProposedTriggeredEffectStep)).toEqual({
      kind: 'rejected',
      reason,
    })
    expect(JSON.stringify(state)).toBe(before)
    expect(evaluateTriggeredEffectStep(state, step('d2', 'd1', 'b')).kind).toBe('execute')
  })

  it('does not confuse ids that contain separators', () => {
    const joined = execute(start(), step('d:1', null, 'a:b', { sourceId: 'c' }))
    const result = evaluateTriggeredEffectStep(joined, step('d:2', 'd:1', 'a', { sourceId: 'b:c' }))
    expect(result.kind).toBe('execute')
  })

  it('rejects damaged chain records instead of repairing them', () => {
    const chain = execute(state, step('d2', 'd1', 'b'))
    const [root, child] = chain.steps
    const halt = {
      reason: 'self_trigger_cycle',
      deliveryId: 'd3',
      parentDeliveryId: 'd2',
      cyclePath: ['d2', 'd3'],
    }
    expect(parseTriggeredEffectChainState({ ...chain, termination: halt })).not.toBeNull()
    for (const damaged of [
      null,
      { ...chain, chainId: '' },
      { ...chain, stepBudget: 1 },
      { ...chain, stepBudget: Number.POSITIVE_INFINITY },
      { ...chain, steps: {} },
      { ...chain, steps: [child, root] },
      { ...chain, steps: [root, root] },
      { ...chain, steps: [root, { ...child, parentDeliveryId: null }] },
      { ...chain, steps: [root, { ...child, targetId: undefined }] },
      { ...chain, termination: undefined },
      { ...chain, termination: { ...halt, reason: 'other' } },
      { ...chain, termination: { ...halt, deliveryId: 'd2' } },
      { ...chain, termination: { ...halt, parentDeliveryId: 'ghost' } },
      { ...chain, termination: { ...halt, cyclePath: [] } },
      { ...chain, termination: { ...halt, cyclePath: ['ghost', 'd3'] } },
      { ...chain, termination: { ...halt, reason: 'step_budget_exceeded' } },
    ]) {
      expect(parseTriggeredEffectChainState(damaged)).toBeNull()
      expect(
        evaluateTriggeredEffectStep(damaged as TriggeredEffectChainState, step('d9', 'd1', 'z'))
      ).toEqual({ kind: 'rejected', reason: 'malformed_chain_state' })
    }
  })
})

describe('replay through a synthetic runtime', () => {
  // Which effect follows depends on what has already committed, so no static graph proves this.
  const dynamicCycle = (_effectId: string, committed: readonly string[]) => [
    committed.length < 4 ? `warmup-${committed.length}` : 'loop',
  ]

  it('stops a dynamic cycle at the same point every time and keeps committed effects', () => {
    const first = runChain(50, 'seed', dynamicCycle)
    expect(first.committed).toEqual(['seed', 'warmup-1', 'warmup-2', 'warmup-3', 'loop'])
    expect(first.state.termination?.reason).toBe('self_trigger_cycle')
    expect(runChain(50, 'seed', dynamicCycle)).toEqual(first)
  })

  it('commits each effect once when every delivery arrives twice', () => {
    expect(runChain(50, 'seed', dynamicCycle, true)).toEqual(runChain(50, 'seed', dynamicCycle))
  })

  it('continues identically after a JSON round trip', () => {
    const live = execute(start(3), step('d1', null, 'a'), step('d2', 'd1', 'b'))
    const restored = parseTriggeredEffectChainState(JSON.parse(JSON.stringify(live)))
    expect(restored).toEqual(live)
    for (const next of [
      step('d1', null, 'a'),
      step('d3', 'd2', 'c'),
      step('d3', 'd2', 'a'),
      step('d3', 'ghost', 'c'),
    ]) {
      expect(evaluateTriggeredEffectStep(restored as TriggeredEffectChainState, next)).toEqual(
        evaluateTriggeredEffectStep(live, next)
      )
    }
    const halted = expectTerminated(evaluateTriggeredEffectStep(live, step('d3', 'd2', 'a'))).state
    expect(parseTriggeredEffectChainState(JSON.parse(JSON.stringify(halted)))).toEqual(halted)
  })
})

describe('findStaticTriggerCycle', () => {
  it('returns the path of self, mutual and longer cycles', () => {
    expect(findStaticTriggerCycle([{ from: 'a', to: 'a' }])).toEqual({
      kind: 'cycle',
      path: ['a', 'a'],
    })
    const edges = [
      { from: 'entry', to: 'c' },
      { from: 'b', to: 'c' },
      { from: 'c', to: 'a' },
      { from: 'a', to: 'b' },
    ]
    const expected = { kind: 'cycle', path: ['a', 'b', 'c', 'a'] }
    expect(findStaticTriggerCycle(edges)).toEqual(expected)
    expect(findStaticTriggerCycle([...edges].reverse())).toEqual(expected)
  })

  it('picks the same one of several cycles for any edge order', () => {
    const edges = [
      { from: 'a', to: 'c' },
      { from: 'c', to: 'a' },
      { from: 'a', to: 'b' },
      { from: 'b', to: 'a' },
    ]
    const expected = { kind: 'cycle', path: ['a', 'b', 'a'] }
    expect(findStaticTriggerCycle(edges)).toEqual(expected)
    expect(findStaticTriggerCycle([...edges].reverse())).toEqual(expected)
  })

  it('accepts branches that rejoin', () => {
    expect(
      findStaticTriggerCycle([
        { from: 'a', to: 'b' },
        { from: 'a', to: 'c' },
        { from: 'b', to: 'd' },
        { from: 'c', to: 'd' },
        { from: 'c', to: 'd' },
      ])
    ).toEqual({ kind: 'acyclic' })
    expect(findStaticTriggerCycle([])).toEqual({ kind: 'acyclic' })
  })

  it('reports malformed edges instead of skipping them', () => {
    expect(
      findStaticTriggerCycle([
        { from: 'a', to: 'b' },
        { from: 'b', to: ' ' },
      ])
    ).toEqual({ kind: 'malformed', edgeIndex: 1 })
    expect(findStaticTriggerCycle(null as never)).toEqual({ kind: 'malformed', edgeIndex: null })
  })

  it('handles a chain deeper than the host call stack', () => {
    const edges = Array.from({ length: 20_000 }, (_, i) => ({ from: `n${i}`, to: `n${i + 1}` }))
    expect(findStaticTriggerCycle(edges)).toEqual({ kind: 'acyclic' })
  })
})
