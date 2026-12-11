import { assert, afterEach, describe, expect, it } from 'vitest'

import { useGameStore } from '../app/store/gameStore'
import { hydrateGame, parseRunExport, serializeRunExport } from '../app/store/runTransfer'
import { projectDepartmentWorkshopActivationCandidates } from '../domain/departmentWorkshopActivationProjection'
import { CASE_WORKSHOP_ORDER_ID } from '../domain/caseWorkshopCommand'
import { lookupDepartmentWorkshopCaseWork } from '../domain/departmentWorkshopCaseWork'
import { createStartingState } from '../data/startingState'
import {
  DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY,
  resolveDepartments,
  type DepartmentCapabilityRegistry,
  type DepartmentCasePacket,
} from '../domain/departmentCapabilities'
import type {
  DepartmentWorkshopSnapshot,
  DepartmentWorkshopWorkOrder,
} from '../domain/departmentWorkshopQueue'
import { routeAndEnqueueDepartmentWorkshopWorkOrder } from '../domain/departmentWorkshopRouting'

function packet(overrides: Partial<DepartmentCasePacket> = {}): DepartmentCasePacket {
  return {
    caseId: 'case:routing',
    missionCategory: 'investigation_lead',
    caseTags: ['analysis'],
    ...overrides,
  }
}

function assignedDepartmentIds(casePacket: DepartmentCasePacket) {
  const resolution = resolveDepartments(casePacket, DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY)
  return [
    resolution.primaryDepartment?.departmentId,
    ...resolution.supportingDepartments.map((department) => department.departmentId),
  ].filter((departmentId): departmentId is string => Boolean(departmentId))
}

function snapshot(
  departmentId: string,
  slotCapacity = 1,
  overrides: Partial<DepartmentWorkshopSnapshot> = {}
): DepartmentWorkshopSnapshot {
  return {
    departmentId,
    slotCapacity,
    queued: [],
    active: [],
    paused: [],
    ...overrides,
  }
}

function sourceFor(
  casePacket: DepartmentCasePacket,
  overrides: {
    workOrders?: Record<string, DepartmentWorkshopWorkOrder>
    snapshots?: Record<string, DepartmentWorkshopSnapshot>
  } = {}
) {
  const snapshots = Object.fromEntries(
    assignedDepartmentIds(casePacket).map((departmentId) => [departmentId, snapshot(departmentId)])
  )
  return {
    departmentWorkshopWorkOrders: overrides.workOrders ?? {},
    departmentWorkshopSnapshots: { ...snapshots, ...overrides.snapshots },
  }
}

function request(casePacket: DepartmentCasePacket = packet()) {
  return { workOrderId: 'work:routing', casePacket, requiredWork: 3 }
}

afterEach(() => {
  useGameStore.getState().reset()
})

describe('ordinary department workshop effort (SPE-1028)', () => {
  it('derives the two-unit research order from case-001 and preserves its total on reload', () => {
    const game = createStartingState()
    const work = lookupDepartmentWorkshopCaseWork(game, 'case-001')
    assert.isNotNull(work)
    expect(work).toMatchObject({
      templateId: 'combat_vampire_nest',
      departmentId: 'department:records-analysis',
      taskType: 'research_case',
      requiredWork: 2,
      casePacket: { caseId: 'case-001' },
    })
    const result = routeAndEnqueueDepartmentWorkshopWorkOrder(sourceFor(work.casePacket), {
      workOrderId: 'work:case-001',
      casePacket: work.casePacket,
      requiredWork: work.requiredWork,
    })
    expect(result.state).toBe('enqueued')
    assert.exists(result.writeResult?.workshopState)
    const saved = parseRunExport(
      serializeRunExport({
        ...game,
        departmentWorkshopWorkOrders: result.writeResult.workshopState.workOrders,
        departmentWorkshopSnapshots: result.writeResult.workshopState.snapshots,
      })
    )
    expect(saved.departmentWorkshopWorkOrders?.['work:case-001']).toMatchObject({
      caseId: 'case-001',
      requiredWork: 2,
      taskType: 'research_case',
    })
  })

  it('requires a live unassigned case and the authored template and route together', () => {
    const game = createStartingState()
    expect(lookupDepartmentWorkshopCaseWork(game, 'missing')).toBeNull()
    expect(lookupDepartmentWorkshopCaseWork(game, 'case-002')).toBeNull()
    const original = game.cases['case-001']
    const sibling = { ...original, id: 'case:another-nest' }
    expect(
      lookupDepartmentWorkshopCaseWork({ ...game, cases: { [sibling.id]: sibling } }, sibling.id)
    ).toMatchObject({ requiredWork: 2, casePacket: { caseId: sibling.id } })
    for (const currentCase of [
      { ...original, status: 'resolved' as const },
      { ...original, assignedTeamIds: ['team-a'] },
      { ...original, tags: ['breach'] },
    ]) {
      expect(
        lookupDepartmentWorkshopCaseWork(
          { ...game, cases: { [original.id]: currentCase } },
          original.id
        )
      ).toBeNull()
    }
  })
})

describe('specialized department workshop routing (SPE-2787)', () => {
  it('derives specialized primary departments and task types before enqueuing', () => {
    const analysis = packet()
    const biohazard = packet({
      caseId: 'case:biohazard',
      missionCategory: 'containment_breach',
      caseTags: ['biohazard'],
    })

    const analysisResult = routeAndEnqueueDepartmentWorkshopWorkOrder(
      sourceFor(analysis),
      request(analysis)
    )
    const biohazardResult = routeAndEnqueueDepartmentWorkshopWorkOrder(sourceFor(biohazard), {
      ...request(biohazard),
      workOrderId: 'work:biohazard',
    })

    expect(analysisResult.state).toBe('enqueued')
    expect(analysisResult.coordination?.state).toBe('aligned')
    expect(analysisResult.workloadProjections).toHaveLength(assignedDepartmentIds(analysis).length)
    expect(analysisResult.routingResolution.primaryDepartment?.departmentId).toBe(
      'department:records-analysis'
    )
    expect(analysisResult.writeResult?.workshopState.workOrders['work:routing']).toMatchObject({
      departmentId: 'department:records-analysis',
      caseId: analysis.caseId,
      taskType: 'research_case',
    })
    expect(Object.keys(analysisResult.writeResult?.workshopState.workOrders ?? {})).toEqual([
      'work:routing',
    ])
    expect(biohazardResult.routingResolution.primaryDepartment?.departmentId).toBe(
      'department:biohazard-response'
    )
    expect(biohazardResult.writeResult?.workshopState.workOrders['work:biohazard']).toMatchObject({
      departmentId: 'department:biohazard-response',
      taskType: 'containment_response',
    })
  })

  it('uses canonical occupancy for delay while enqueuing only the primary order', () => {
    const casePacket = packet()
    const resolution = resolveDepartments(casePacket, DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY)
    const primaryId = resolution.primaryDepartment!.departmentId
    const existing: DepartmentWorkshopWorkOrder = {
      id: 'work:existing',
      departmentId: primaryId,
      caseId: 'case:existing',
      taskType: resolution.requirements.primaryTaskType,
      requiredWork: 2,
    }
    const source = sourceFor(casePacket, {
      workOrders: { [existing.id]: existing },
      snapshots: {
        [primaryId]: snapshot(primaryId, 1, {
          active: [{ workOrderId: existing.id, completedWork: 0 }],
        }),
      },
    })
    const before = structuredClone(source)

    const result = routeAndEnqueueDepartmentWorkshopWorkOrder(source, request(casePacket))

    expect(result.state).toBe('enqueued')
    expect(result.coordination?.state).not.toBe('blocked')
    expect(result.coordination?.delayWeeks).toBeGreaterThanOrEqual(1)
    expect(result.coordination?.reasons.map((reason) => reason.code)).toContain(
      'queue-capacity-delay'
    )
    expect(
      result.writeResult?.workshopState.snapshots[primaryId].queued.map((item) => item.workOrderId)
    ).toEqual(['work:routing'])
    expect(Object.keys(result.writeResult?.workshopState.workOrders ?? {})).toEqual([
      'work:existing',
      'work:routing',
    ])
    expect(source).toEqual(before)
    expect(Object.isFrozen(result)).toBe(true)
    expect(Object.isFrozen(result.workloadProjections)).toBe(true)
  })

  it('replays independently of registry and persisted-map insertion order', () => {
    const casePacket = packet()
    const source = sourceFor(casePacket)
    const reversedSource = {
      departmentWorkshopWorkOrders: Object.fromEntries(
        Object.entries(source.departmentWorkshopWorkOrders as Record<string, unknown>).reverse()
      ),
      departmentWorkshopSnapshots: Object.fromEntries(
        Object.entries(source.departmentWorkshopSnapshots as Record<string, unknown>).reverse()
      ),
    }
    const reversedRegistry: DepartmentCapabilityRegistry = {
      departments: [...DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY.departments].reverse(),
      fallbackDepartmentRefs: [
        ...DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY.fallbackDepartmentRefs,
      ].reverse(),
    }

    const first = routeAndEnqueueDepartmentWorkshopWorkOrder(source, request(casePacket))
    const replay = routeAndEnqueueDepartmentWorkshopWorkOrder(
      reversedSource,
      request(casePacket),
      reversedRegistry
    )

    expect(replay).toEqual(first)
  })

  it('blocks zero capacity and missing assigned snapshots before enqueue', () => {
    const casePacket = packet()
    const primaryId = resolveDepartments(casePacket, DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY)
      .primaryDepartment!.departmentId
    const zeroCapacity = sourceFor(casePacket, {
      snapshots: { [primaryId]: snapshot(primaryId, 0) },
    })
    const missingSnapshot = sourceFor(casePacket)
    delete (missingSnapshot.departmentWorkshopSnapshots as Record<string, unknown>)[primaryId]

    const zeroResult = routeAndEnqueueDepartmentWorkshopWorkOrder(zeroCapacity, request(casePacket))
    const missingResult = routeAndEnqueueDepartmentWorkshopWorkOrder(
      missingSnapshot,
      request(casePacket)
    )

    expect(zeroResult).toMatchObject({ state: 'blocked', blockStage: 'coordination' })
    expect(zeroResult.coordination?.reasons[0].code).toBe('zero-department-capacity')
    expect(zeroResult.writeResult).toBeNull()
    expect(missingResult).toMatchObject({ state: 'blocked', blockStage: 'coordination' })
    expect(missingResult.coordination?.reasons[0].code).toBe('missing-workload-snapshot')
  })

  it('blocks fallback routing and malformed projected case occupancy', () => {
    const fallback = DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY.departments.find(
      (department) => department.id === 'department:general-intake'
    )!
    const fallbackRegistry: DepartmentCapabilityRegistry = {
      departments: [fallback],
      fallbackDepartmentRefs: [fallback.id],
    }
    const fallbackResult = routeAndEnqueueDepartmentWorkshopWorkOrder(
      {},
      request(packet()),
      fallbackRegistry
    )

    const casePacket = packet()
    const resolution = resolveDepartments(casePacket, DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY)
    const primaryId = resolution.primaryDepartment!.departmentId
    const duplicateCaseOrders: Record<string, DepartmentWorkshopWorkOrder> = {
      'work:first': {
        id: 'work:first',
        departmentId: primaryId,
        caseId: 'case:duplicate',
        taskType: resolution.requirements.primaryTaskType,
        requiredWork: 2,
      },
      'work:second': {
        id: 'work:second',
        departmentId: primaryId,
        caseId: 'case:duplicate',
        taskType: resolution.requirements.primaryTaskType,
        requiredWork: 2,
      },
    }
    const malformed = sourceFor(casePacket, {
      workOrders: duplicateCaseOrders,
      snapshots: {
        [primaryId]: snapshot(primaryId, 1, {
          active: [{ workOrderId: 'work:first', completedWork: 0 }],
          queued: [{ workOrderId: 'work:second', completedWork: 0 }],
        }),
      },
    })
    const malformedResult = routeAndEnqueueDepartmentWorkshopWorkOrder(
      malformed,
      request(casePacket)
    )

    expect(fallbackResult).toMatchObject({ state: 'blocked', blockStage: 'routing' })
    expect(fallbackResult.routingResolution.routeKind).toBe('fallback')
    expect(malformedResult).toMatchObject({
      state: 'blocked',
      blockStage: 'workload-projection',
    })
    expect(malformedResult.workloadProjections.at(-1)?.reasons[0].code).toBe(
      'duplicate-case-workload'
    )
  })

  it('delegates invalid and duplicate request writes to the canonical enqueue reasons', () => {
    const casePacket = packet()
    const resolution = resolveDepartments(casePacket, DEFAULT_DEPARTMENT_CAPABILITY_REGISTRY)
    const primaryId = resolution.primaryDepartment!.departmentId
    const duplicate: DepartmentWorkshopWorkOrder = {
      id: 'work:routing',
      departmentId: primaryId,
      caseId: 'case:other',
      taskType: resolution.requirements.primaryTaskType,
      requiredWork: 2,
    }
    const duplicateSource = sourceFor(casePacket, {
      workOrders: { [duplicate.id]: duplicate },
      snapshots: {
        [primaryId]: snapshot(primaryId, 1, {
          queued: [{ workOrderId: duplicate.id, completedWork: 0 }],
        }),
      },
    })

    const invalid = routeAndEnqueueDepartmentWorkshopWorkOrder(sourceFor(casePacket), {
      ...request(casePacket),
      requiredWork: 0,
    })
    const invalidCase = routeAndEnqueueDepartmentWorkshopWorkOrder(
      sourceFor(casePacket),
      request({ ...casePacket, caseId: '' })
    )
    const duplicateResult = routeAndEnqueueDepartmentWorkshopWorkOrder(
      duplicateSource,
      request(casePacket)
    )

    expect(invalid).toMatchObject({ state: 'blocked', blockStage: 'enqueue' })
    expect(invalid.writeResult?.reasons[0].code).toBe('invalid-work-orders')
    expect(invalidCase).toMatchObject({ state: 'blocked', blockStage: 'routing' })
    expect(invalidCase.routingResolution.blockerCodes).toEqual(['invalid-case-packet'])
    expect(duplicateResult).toMatchObject({ state: 'blocked', blockStage: 'enqueue' })
    expect(duplicateResult.writeResult?.reasons[0].code).toBe('duplicate-work-order')
  })

  function readyCampaign() {
    const store = useGameStore.getState()
    store.reset()
    store.advanceWeek()
    store.assign('case-001', 't_greentape')
    store.advanceWeek()
    store.unassign('case-001', 't_greentape')
    const game = useGameStore.getState().game
    expect(game.week).toBe(3)
    const work = lookupDepartmentWorkshopCaseWork(game, 'case-001')
    assert.isNotNull(work)
    const departments = projectDepartmentWorkshopActivationCandidates(game).departments
    for (const departmentId of assignedDepartmentIds(work.casePacket)) {
      const candidate = departments.find((row) => row.department.id === departmentId)?.candidates[0]
      assert.exists(candidate)
      expect(
        store.activateDepartmentWorkshopFromConstruction({ ...candidate, slotCapacity: 1 }).state
      ).toBe('activated')
    }
    return useGameStore.getState().game
  }

  it('enqueues the issued case-001 mandate exactly once through the store, including replay after load', () => {
    const start = readyCampaign()
    useGameStore.setState({ game: start })
    const dispatch = () => useGameStore.getState().submitCaseWorkshopOrder('case-001')
    expect(dispatch().state).toBe('enqueued')
    const stored = useGameStore.getState().game
    expect(Object.keys(stored.departmentWorkshopWorkOrders ?? {})).toEqual([CASE_WORKSHOP_ORDER_ID])
    expect(stored.departmentWorkshopWorkOrders?.[CASE_WORKSHOP_ORDER_ID]).toMatchObject({
      caseId: 'case-001',
      departmentId: 'department:records-analysis',
      requiredWork: 2,
      taskType: 'research_case',
    })
    expect(stored.departmentWorkshopSnapshots?.['department:records-analysis'].queued).toEqual([
      { workOrderId: CASE_WORKSHOP_ORDER_ID, completedWork: 0 },
    ])
    expect(dispatch().state).toBe('blocked')
    expect(useGameStore.getState().game).toBe(stored)
    const loaded = parseRunExport(serializeRunExport(stored))
    expect(loaded.caseWorkshopCommand).toEqual(start.caseWorkshopCommand)
    useGameStore.setState({ game: loaded })
    expect(dispatch().state).toBe('blocked')
    expect(useGameStore.getState().game).toBe(loaded)
  })

  it('rejects the first submission for the same issuer, case and capacity without changing any state', () => {
    const start = readyCampaign()
    const command = start.caseWorkshopCommand!
    const denied = {
      ...start,
      caseWorkshopCommand: {
        ...command,
        mandate: { ...command.mandate, status: 'revoked' as const },
      },
    }
    useGameStore.setState({ game: denied })
    const root = useGameStore.getState()
    const snapshot = structuredClone(denied)
    let notifications = 0
    const unsubscribe = useGameStore.subscribe(() => {
      notifications++
    })
    try {
      expect(root.submitCaseWorkshopOrder('case-001')).toEqual({
        state: 'blocked',
        reason: 'workshop-mandate-denied',
      })
      expect(useGameStore.getState()).toBe(root)
      expect(root.game).toEqual(snapshot)
      expect(notifications).toBe(0)
    } finally {
      unsubscribe()
    }
  })

  it('denies a present grantee who is recovering without notifying store consumers', () => {
    const ready = readyCampaign()
    const game = {
      ...ready,
      agents: {
        ...ready.agents,
        a_mina: { ...ready.agents.a_mina, status: 'recovering' as const },
      },
    }
    useGameStore.setState({ game })
    const root = useGameStore.getState()
    const before = structuredClone(game)
    let notifications = 0
    const unsubscribe = useGameStore.subscribe(() => {
      notifications++
    })
    try {
      expect(root.submitCaseWorkshopOrder('case-001')).toEqual({
        state: 'blocked',
        reason: 'workshop-issuer-unavailable',
      })
      expect(useGameStore.getState()).toBe(root)
      expect(root.game).toEqual(before)
      expect(notifications).toBe(0)
    } finally {
      unsubscribe()
    }
  })

  function competingQueue() {
    const game = readyCampaign()
    const departmentId = 'department:records-analysis'
    const orders = ['first', 'second', 'active', 'paused'].map((id) => ({
      id,
      departmentId,
      caseId: 'case:' + id,
      requiredWork: 4,
      taskType: 'records_review' as const,
    }))
    const item = (workOrderId: string) => ({ workOrderId, completedWork: 0 })
    useGameStore.setState({
      game: {
        ...game,
        departmentWorkshopWorkOrders: Object.fromEntries(orders.map((o) => [o.id, o])),
        departmentWorkshopSnapshots: {
          ...game.departmentWorkshopSnapshots,
          [departmentId]: {
            departmentId,
            slotCapacity: 3,
            queued: [item('first'), item('second')],
            active: [item('active')],
            paused: [item('paused')],
          },
        },
      },
    })
    expect(useGameStore.getState().submitCaseWorkshopOrder('case-001').state).toBe('enqueued')
    return useGameStore.getState().game
  }

  it('moves only the mandated queued order and preserves the other lanes, receipts and replay order', () => {
    const original = competingQueue()
    const departmentId = 'department:records-analysis'
    const command = () => useGameStore.getState().commandCaseWorkshop('case-001', 'prioritize')
    expect(command().state).toBe('prioritized')
    const stored = useGameStore.getState().game
    const snapshot = stored.departmentWorkshopSnapshots![departmentId]
    expect(snapshot.queued.map((item) => item.workOrderId)).toEqual([
      CASE_WORKSHOP_ORDER_ID,
      'first',
      'second',
    ])
    expect(snapshot.active).toEqual(original.departmentWorkshopSnapshots![departmentId].active)
    expect(snapshot.paused).toEqual(original.departmentWorkshopSnapshots![departmentId].paused)
    expect(stored.departmentWorkshopCompletionOutcomes).toBe(
      original.departmentWorkshopCompletionOutcomes
    )
    expect(stored.departmentWorkshopWorkOrders).toEqual(original.departmentWorkshopWorkOrders)
    const loaded = parseRunExport(serializeRunExport(stored))
    useGameStore.setState({ game: loaded })
    expect(command()).toMatchObject({ state: 'blocked', reason: 'already-first' })
    expect(useGameStore.getState().game).toBe(loaded)
    expect(loaded.departmentWorkshopSnapshots).toEqual(stored.departmentWorkshopSnapshots)
    useGameStore.setState({ game: original })
    expect(command().state).toBe('prioritized')
    expect(useGameStore.getState().game.departmentWorkshopSnapshots).toEqual(
      stored.departmentWorkshopSnapshots
    )
  })

  it('protects a blocked head, expired or narrower authority, and non-queued or mismatched orders', () => {
    const original = competingQueue()
    const id = 'department:records-analysis'
    const snapshot = original.departmentWorkshopSnapshots![id]
    const grant = original.caseWorkshopCommand!
    const order = original.departmentWorkshopWorkOrders![CASE_WORKSHOP_ORDER_ID]
    for (const [game, reason] of [
      [{ ...original, specialistOperatorSlots: [] }, 'workshop-specialist-required'],
      [
        {
          ...original,
          departmentWorkshopSnapshots: {
            ...original.departmentWorkshopSnapshots,
            [id]: { ...snapshot, slotCapacity: 1 },
          },
        },
        'queue-head-blocked',
      ],
      [
        { ...original, facilityMaintenanceState: { maintenanceDebt: 100, lastProcessedWeek: 2 } },
        'queue-head-blocked',
      ],
      [{ ...original, week: 4 }, 'workshop-mandate-expired'],
      [
        {
          ...original,
          caseWorkshopCommand: { ...grant, mandate: { ...grant.mandate, prioritize: false } },
        },
        'workshop-mandate-denied',
      ],
      [
        {
          ...original,
          departmentWorkshopWorkOrders: {
            ...original.departmentWorkshopWorkOrders,
            [order.id]: { ...order, caseId: 'case-002' },
          },
        },
        'missing-work-order',
      ],
      ...(['active', 'paused'] as const).map(
        (lane) =>
          [
            {
              ...original,
              departmentWorkshopSnapshots: {
                ...original.departmentWorkshopSnapshots,
                [id]: {
                  ...snapshot,
                  queued: snapshot.queued.slice(0, 2),
                  [lane]: [...snapshot[lane], snapshot.queued[2]],
                },
              },
            },
            'work-order-not-queued',
          ] as const
      ),
    ] as const) {
      useGameStore.setState({ game })
      const root = useGameStore.getState()
      expect(root.commandCaseWorkshop('case-001', 'prioritize')).toMatchObject({
        state: 'blocked',
        reason,
      })
      expect(useGameStore.getState()).toBe(root)
    }
  })

  it('rejects malformed, stale, unsupported and uncoordinated submissions without replacing registries', () => {
    const game = readyCampaign()
    const currentCase = game.cases['case-001']
    for (const state of [
      { ...game, cases: {} },
      {
        ...game,
        departmentWorkshopSnapshots: {
          ...game.departmentWorkshopSnapshots,
          'department:records-analysis': snapshot('department:records-analysis', 0),
        },
      },
      {
        ...game,
        cases: { ...game.cases, 'case-001': { ...currentCase, assignedTeamIds: ['t_greentape'] } },
      },
      {
        ...game,
        cases: {
          ...game.cases,
          'case-001': { ...currentCase, templateId: 'puzzle_whispering_archive' },
        },
      },
      {
        ...game,
        cases: { ...game.cases, 'case-001': { ...currentCase, tags: [null as unknown as string] } },
      },
      { ...game, departmentWorkshopSnapshots: {} },
      {
        ...game,
        departmentWorkshopSnapshots: {
          ...game.departmentWorkshopSnapshots,
          corrupt: snapshot('department:unknown'),
        },
      },
    ]) {
      useGameStore.setState({ game: state })
      const root = useGameStore.getState()
      expect(root.commandCaseWorkshop('case-001', 'submit').state).toBe('blocked')
      expect(useGameStore.getState()).toBe(root)
    }
    useGameStore.setState({ game })
    const root = useGameStore.getState()
    expect(root.commandCaseWorkshop('case-002', 'submit').state).toBe('blocked')
    expect(root.commandCaseWorkshop('case-001', 'other' as 'submit').state).toBe('blocked')
    expect(useGameStore.getState()).toBe(root)
  })

  it('withholds the mandate on legacy or malformed import, expiration, absent issuer and scope mismatch', () => {
    const start = readyCampaign()
    const command = start.caseWorkshopCommand!
    const legacy = { ...start }
    delete legacy.caseWorkshopCommand
    const loaded = parseRunExport(serializeRunExport(legacy))
    expect(loaded.caseWorkshopCommand).toBeUndefined()
    expect(hydrateGame(null, start).caseWorkshopCommand).toBeUndefined()
    const malformed = hydrateGame({
      ...start,
      caseWorkshopCommand: {
        ...command,
        mandate: { ...command.mandate, departmentId: 'department:other' },
      },
    })
    expect(malformed.caseWorkshopCommand).toBeUndefined()
    expect(
      hydrateGame({
        ...start,
        caseWorkshopCommand: {
          ...command,
          mandate: { ...command.mandate, caseId: undefined },
        },
      }).caseWorkshopCommand
    ).toBeUndefined()
    for (const game of [
      loaded,
      { ...start, week: command.mandate.expiresAfterWeek + 1 },
      { ...start, caseWorkshopCommand: { ...command, actingIssuerId: 'a_rook' } },
      {
        ...start,
        caseWorkshopCommand: { ...command, mandate: { ...command.mandate, submit: false } },
      },
      { ...start, agents: {} },
      { ...start, gameOver: true },
    ]) {
      useGameStore.setState({ game })
      expect(useGameStore.getState().submitCaseWorkshopOrder('case-001').state).toBe('blocked')
      expect(useGameStore.getState().game).toBe(game)
    }
  })
})
