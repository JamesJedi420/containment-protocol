import '../../test/setup'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useGameStore } from '../../app/store/gameStore'
import {
  hydrateGame,
  parseRunExport,
  serializeRunExport,
  stripGameTemplates,
} from '../../app/store/runTransfer'
import { getRecruitmentCandidateViews } from '../recruitment/recruitmentView'
import { dispatchInputAction } from '../../app/inputRuntime'
import { buildAgentCandidate } from '../../test/recruitment/fixtures'
import { createStartingState } from '../../data/startingState'
import { activateCombatStim, equipStoredCombatStimInstance } from '../../domain/combatStim'
import { equipAgentItem, unequipAgentItem } from '../../domain/sim/equipment'
import {
  getEquipmentInstanceAtAgentSlot,
  instantiateEquipmentInstance,
} from '../../domain/equipmentInstance'
import { appendOperationEventDrafts, createOperationEvent } from '../../domain/events/eventBus'
import { validateOperationEventPayload } from '../../domain/events/eventValidation'
import { applyBetrayalConsequences } from '../../domain/sim/betrayal'
import { previewCandidate } from '../../domain/recruitment'
import * as hubState from '../../domain/hub/hubState'
import { getCanonicalFundingState, placeProcurementOrder } from '../../domain/funding'
import { getProcurementListings } from '../../domain/market'
import { getXpThresholdForLevel } from '../../domain/progression'
import { openCourierShellFront } from '../../domain/sim/frontBusiness'
import { normalizeGameState } from '../../domain/teamSimulation'
import { advanceWeek } from '../../domain/sim/advanceWeek'
import { previewCaseOutcome } from '../../domain/sim/resolve'
import { cancelTraining, queueTeamTraining, queueTraining } from '../../domain/sim/training'
import { applyIntelSurgeToCandidates } from '../../domain/directives'
import {
  buildRecruitmentGenerationState,
  generateCandidates,
} from '../../domain/sim/candidateGenerator'
import { assessCandidateScouting, scoutCandidate } from '../../domain/sim/recruitmentScouting'
import { queueFabrication } from '../../domain/sim/production'
import { assignTeam, unassignTeam } from '../../domain/sim/assign'
import { selectAgencyEstablishmentFirstDossier } from '../../domain/agencyEstablishmentProjection'
import { createStarterCase } from '../../domain/templates/startingCases'
import { MISSION_TRIAGE_DISPOSITION_LABELS } from '../../data/copy'
import AgentDetailPage from '../agents/AgentDetailPage'
import CasesPage from '../cases/CasesPage'
import FrontDeskPage from './FrontDeskPage'
import {
  getFrontDeskBriefingView,
  getFrontDeskHubView,
  buildStrategicActionBudgetOpportunityCard,
  buildTagConflictValueStreamOpportunityCard,
} from './frontDeskView'
import { withPaidCourierAndFunding } from '../../test/fixtures/withPaidCourierAndFunding'
import type { CaseInstance, GameState, OperationEvent } from '../../domain/models'

function completeAnalysisLabAtThreshold() {
  const game = createStartingState()
  // Leave enough funding for a second course through ordinary week closes.
  game.cases = {
    'case-quiet-relay': createStarterCase({ id: 'case-quiet-relay', templateId: 'ops-001' }),
  }
  const progression = game.agents.a_ava!.progression!
  expect(progression.level).toBe(1)
  expect(progression.skillTree?.skillPoints).toBe(0)
  progression.xp = getXpThresholdForLevel(2) - 1
  useGameStore.setState({ game })
  const { queueTraining, advanceWeek } = useGameStore.getState()
  queueTraining('a_ava', 'analysis-lab')
  advanceWeek()
  advanceWeek()
  return useGameStore.getState().game
}

function closeSupportHiringWeek(count = 1) {
  const { advanceWeek, hireCandidate } = useGameStore.getState()
  advanceWeek()
  const game = useGameStore.getState().game
  // Control the supply of candidates only. Recruitment produces every hire and staff record.
  const candidates: GameState['candidates'] = Array.from({ length: count }, (_, index) => ({
    id: `support-${index}`,
    name: `Analyst ${index}`,
    category: 'staff',
    age: 38,
    hireStatus: 'candidate',
    weeklyCost: 5,
    weeklyWage: 5,
    revealLevel: 2,
    expiryWeek: 5,
    evaluation: { overallVisible: true, potentialVisible: true, rumorTags: [] },
    staffData: { specialty: 'analysis' },
  }))
  useGameStore.setState({ game: { ...game, candidates } })
  for (const candidate of candidates) hireCandidate(candidate.id)
  advanceWeek()
  const closed = useGameStore.getState().game
  const hires = closed.events.filter((event) => event.type === 'agent.hired')
  expect(hires).toHaveLength(count)
  return { closed, hire: hires[0] }
}

function closeTrustFailureWeek() {
  const game = createStartingState()
  const mission = game.cases['case-001']
  mission.mode = 'threshold'
  mission.weights = { combat: 1, investigation: 0, utility: 0, social: 0 }
  mission.difficulty = { combat: 100, investigation: 0, utility: 0, social: 0 }
  mission.durationWeeks = 1
  mission.weeksRemaining = 1
  mission.stage = 3
  game.cases = { [mission.id]: mission }
  game.agents.a_ava.relationships.a_kellan = -1.9
  game.agents.a_kellan.relationships.a_ava = -1.9
  game.agents.a_ava.trustDamageByAgent = { a_kellan: 1.9 }
  game.agents.a_kellan.trustDamageByAgent = { a_ava: 1.9 }
  useGameStore.setState({ game })
  const { assign, advanceWeek } = useGameStore.getState()
  assign(mission.id, 't_nightwatch')
  advanceWeek()
  const closed = useGameStore.getState().game
  const resignation = closed.events.find((event) => event.type === 'agent.resigned')
  if (!resignation) throw new Error('Expected a resignation after mission failure.')
  return { closed, resignation }
}

function hireInstructors(count: number, first = 0) {
  const { hireCandidate } = useGameStore.getState()
  const game = useGameStore.getState().game
  const candidates: GameState['candidates'] = Array.from({ length: count }, (_, index) => ({
    id: `coach-${first + index}`,
    name: `Instructor ${first + index}`,
    category: 'instructor',
    age: 42,
    hireStatus: 'candidate',
    weeklyCost: 5,
    weeklyWage: 5,
    revealLevel: 2,
    expiryWeek: 5,
    evaluation: { overallVisible: true, potentialVisible: true, rumorTags: [] },
    instructorData: { instructorSpecialty: 'investigation', efficiency: 80 },
  }))
  useGameStore.setState({ game: { ...game, candidates } })
  for (const candidate of candidates) {
    expect(useGameStore.getState().game.staff[candidate.id]).toBeUndefined()
    hireCandidate(candidate.id)
    expect(useGameStore.getState().game.staff[candidate.id]).toMatchObject({
      name: candidate.name,
      role: 'instructor',
    })
  }
}

function closeInstructorHiringWeek(count = 1) {
  const { advanceWeek } = useGameStore.getState()
  advanceWeek()
  hireInstructors(count)
  advanceWeek()
  const closed = useGameStore.getState().game
  const hire = closed.events.find((event) => event.type === 'agent.hired')
  if (hire?.type !== 'agent.hired') throw new Error('Expected the instructor hire event.')
  expect(hire.payload).toMatchObject({
    agentId: 'coach-0',
    candidateId: 'coach-0',
    recruitCategory: 'instructor',
    week: 2,
  })
  return { closed, hire }
}

function renderFrontDesk() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<FrontDeskPage />} />
        <Route path="/report" element={<p>Reports home</p>} />
        <Route path="/recruitment" element={<p>Recruitment home</p>} />
        <Route path="/teams" element={<p>Teams home</p>} />
        <Route path="/markets-suppliers" element={<p>Markets home</p>} />
        <Route path="/fabrication" element={<p>Fabrication home</p>} />
        <Route path="/agency" element={<p>Agency home</p>} />
        <Route path="/factions" element={<p>Factions home</p>} />
        <Route path="/cases" element={<CasesPage />} />
      </Routes>
    </MemoryRouter>
  )
}

function withProcurementBacklog(game: GameState, requestedWeek: number): GameState {
  const listing = getProcurementListings(game).find((candidate) => candidate.accessAvailable)
  if (!listing) {
    throw new Error('Expected at least one accessible procurement listing.')
  }

  const fundingState = placeProcurementOrder(getCanonicalFundingState(game), {
    requestId: `test-procurement-${requestedWeek}`,
    itemId: listing.itemId,
    quantity: listing.bundleQuantity,
    requestedWeek,
    cost: 1,
  })

  return normalizeGameState({
    ...game,
    agency: {
      ...game.agency!,
      fundingState,
    },
  })
}

function withLostAgents(game: GameState, count: number): GameState {
  const agents = { ...game.agents }
  for (const agentId of Object.keys(agents).slice(0, count)) {
    agents[agentId] = {
      ...agents[agentId]!,
      attritionState: {
        attritionStatus: 'lost',
        lossReasonCodes: ['test-loss'],
        replacementPriority: 1,
        retentionPressure: 0,
      },
    }
  }

  return normalizeGameState({
    ...game,
    agents,
  })
}

function withTagConflictRegionCases(game: GameState): GameState {
  const normalized = normalizeGameState({ ...game })
  const caseIds = Object.keys(normalized.cases).slice(0, 2)
  if (caseIds.length < 2) {
    throw new Error('Expected at least two cases in starting state for tag conflict fixture.')
  }
  const first = caseIds[0]!
  const second = caseIds[1]!
  return normalizeGameState({
    ...normalized,
    cases: {
      ...normalized.cases,
      [first]: {
        ...normalized.cases[first]!,
        status: 'open',
        regionTag: 'district:river-ward',
        tags: [...new Set([...(normalized.cases[first]!.tags ?? []), 'authority', 'public'])],
      },
      [second]: {
        ...normalized.cases[second]!,
        status: 'in_progress',
        regionTag: 'district:river-ward',
        tags: [...new Set([...(normalized.cases[second]!.tags ?? []), 'criminal', 'smuggling'])],
      },
    },
  })
}

function cloneCaseForRegion(
  template: CaseInstance,
  id: string,
  regionTag: string,
  tags: string[],
  status: CaseInstance['status'] = 'open'
): CaseInstance {
  return {
    ...template,
    id,
    status,
    regionTag,
    tags: [...new Set([...template.tags, ...tags])],
  }
}

function withRankedMultiRegionTagConflictCases(game: GameState): GameState {
  const normalized = normalizeGameState({ ...game })
  const template = normalized.cases['case-001']
  if (!template) {
    throw new Error('Expected case-001 in starting state for multi-region tag conflict fixture.')
  }

  return normalizeGameState({
    ...normalized,
    cases: {
      ...normalized.cases,
      'case-rank-alpha-a': cloneCaseForRegion(template, 'case-rank-alpha-a', 'district:alpha-ward', [
        'authority',
        'public',
      ]),
      'case-rank-alpha-b': cloneCaseForRegion(
        template,
        'case-rank-alpha-b',
        'district:alpha-ward',
        ['criminal', 'smuggling'],
        'in_progress'
      ),
      'case-rank-beta-a': cloneCaseForRegion(template, 'case-rank-beta-a', 'district:beta-ward', [
        'authority',
        'public',
      ]),
      'case-rank-beta-b': cloneCaseForRegion(
        template,
        'case-rank-beta-b',
        'district:beta-ward',
        ['criminal', 'smuggling', 'occult', 'ritual'],
        'in_progress'
      ),
      'case-rank-gamma-a': cloneCaseForRegion(template, 'case-rank-gamma-a', 'district:gamma-ward', [
        'authority',
        'public',
      ]),
      'case-rank-gamma-b': cloneCaseForRegion(
        template,
        'case-rank-gamma-b',
        'district:gamma-ward',
        ['criminal', 'smuggling'],
        'in_progress'
      ),
      'case-rank-gamma-c': cloneCaseForRegion(
        template,
        'case-rank-gamma-c',
        'district:gamma-ward',
        ['civilian', 'witness'],
        'open'
      ),
    },
  })
}

function withTiedTagConflictRegionCases(game: GameState): GameState {
  const normalized = normalizeGameState({ ...game })
  const template = normalized.cases['case-001']
  if (!template) {
    throw new Error('Expected case-001 in starting state for tied tag conflict fixture.')
  }

  return normalizeGameState({
    ...normalized,
    cases: {
      ...normalized.cases,
      'case-tie-alpha-a': cloneCaseForRegion(template, 'case-tie-alpha-a', 'district:alpha-ward', [
        'authority',
        'public',
      ]),
      'case-tie-alpha-b': cloneCaseForRegion(
        template,
        'case-tie-alpha-b',
        'district:alpha-ward',
        ['criminal', 'smuggling'],
        'in_progress'
      ),
      'case-tie-beta-a': cloneCaseForRegion(template, 'case-tie-beta-a', 'district:beta-ward', [
        'authority',
        'public',
      ]),
      'case-tie-beta-b': cloneCaseForRegion(
        template,
        'case-tie-beta-b',
        'district:beta-ward',
        ['criminal', 'smuggling'],
        'in_progress'
      ),
    },
  })
}

function makeStandingEvent(
  sequence: number,
  factionId: 'oversight' | 'black_budget',
  delta: number
): OperationEvent {
  const factionName = factionId === 'oversight' ? 'Oversight Bureau' : 'Black Budget Programs'

  return createOperationEvent(sequence, {
    type: 'faction.standing_changed',
    sourceSystem: 'faction',
    payload: {
      week: 1,
      factionId,
      factionName,
      delta,
      standingBefore: 0,
      standingAfter: delta,
      reason: 'case.resolved',
    },
  })
}

function withConstrainedActionBudget(game: GameState): GameState {
  let state = normalizeGameState({
    ...game,
    agency: {
      ...game.agency!,
      supportAvailable: 1,
    },
  })

  for (const caseId of ['case-001', 'case-002'] as const) {
    const teamId = caseId === 'case-001' ? 't_nightwatch' : 't_greentape'
    state = assignTeam(state, caseId, teamId)
    state = normalizeGameState({
      ...state,
      cases: {
        ...state.cases,
        [caseId]: {
          ...state.cases[caseId]!,
          status: 'in_progress',
          weeksRemaining: 1,
          tags:
            caseId === 'case-001'
              ? [...state.cases[caseId]!.tags, 'intel', 'evidence']
              : [...state.cases[caseId]!.tags, 'recon', 'survey'],
        },
      },
    })
  }

  return state
}

function withRankedHubFactionSignals(game: GameState): GameState {
  return normalizeGameState({
    ...game,
    events: [makeStandingEvent(1, 'oversight', 10), makeStandingEvent(2, 'black_budget', 8)],
  })
}

describe('FrontDeskPage', () => {
  describe('faction response context', () => {
    const title = 'Black Budget Programs pressure rising'
    const action = 'Set Counter-Intelligence Posture'
    const context =
      'Week 1 report · Standing fell from 0 to -3 after The Whispering Archive escalated.'
    const advice =
      'Pressure here increases covert competition around intel and technical incidents.'

    function alertFor(game: GameState) {
      return getFrontDeskBriefingView(game).notices.find((notice) => notice.title === title)
    }

    function reload(game: GameState) {
      return hydrateGame(JSON.parse(JSON.stringify(stripGameTemplates(game))))
    }

    it('connects the completed case loss to the offered response and retires it on keyboard commitment', async () => {
      const user = userEvent.setup()
      const closed = advanceWeek(createStartingState())
      for (const game of [closed, reload(closed)]) {
        expect(game.reports[0].caseSnapshots!['case-002'].status).toBe('open')
        expect(alertFor(game)?.body).toBe(`${context} ${advice}`)
      }

      useGameStore.setState({ game: reload(closed) })
      render(
        <MemoryRouter>
          <FrontDeskPage />
        </MemoryRouter>
      )
      const campaign = within(screen.getByRole('region', { name: 'Current campaign state' }))
      const row = within(campaign.getByText(title).closest('li')!)
      expect(row.getByText(`${context} ${advice}`)).toBeVisible()
      const button = row.getByRole('button', { name: action })
      button.focus()
      expect(button).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(campaign.getByText('Black Budget Programs response posture set')).toBeVisible()
      expect(campaign.queryByRole('button', { name: action })).not.toBeInTheDocument()
      const restored = reload(useGameStore.getState().game)
      expect(alertFor(restored)).toBeUndefined()
      expect(getFrontDeskBriefingView(restored).notices).toContainEqual(
        expect.objectContaining({ id: 'hostile-faction-response' })
      )
    })

    it('withholds the loss for a resolved snapshot despite retained unresolved evidence', () => {
      const game = advanceWeek(createStartingState())
      game.reports[0].caseSnapshots!['case-002'].status = 'resolved'
      for (const state of [game, reload(game)]) {
        const snapshot = state.reports[0].caseSnapshots!['case-002']
        expect(snapshot.status).toBe('resolved')
        expect(snapshot.missionResult?.outcome).toBe('unresolved')
        expect(snapshot.missionResult?.rewards.factionStanding).toContainEqual(
          expect.objectContaining({ factionId: 'black_budget', delta: -3 })
        )
        const alert = alertFor(state)
        expect(alert?.body).toBe(advice)
        expect(alert?.choices?.[0].label).toBe(action)
      }
    })

    it('keeps the loss for a retained in-progress snapshot before and after reload', () => {
      const game = advanceWeek(createStartingState())
      // The ordinary deadline close is open. Exercise the other nonterminal report status.
      game.reports[0].caseSnapshots!['case-002'].status = 'in_progress'
      for (const state of [game, reload(game)]) {
        expect(state.reports[0].caseSnapshots!['case-002'].status).toBe('in_progress')
        const alert = alertFor(state)
        expect(alert?.body).toBe(`${context} ${advice}`)
        expect(alert?.choices?.[0].label).toBe(action)
      }
    })

    it.each([undefined, 'unknown'])('rejects a raw snapshot status of %s', (status) => {
      const game = advanceWeek(createStartingState())
      // Import can replace malformed statuses. Only the raw snapshot retains this evidence.
      Object.assign(game.reports[0].caseSnapshots!['case-002'], { status })
      const alert = alertFor(game)
      expect(alert?.body).toBe(advice)
      expect(alert?.choices?.[0].label).toBe(action)
    })

    it('does not invent a loss before close or when Night Watch handles the case', () => {
      const initial = createStartingState()
      const assigned = assignTeam(initial, 'case-002', 't_nightwatch')
      expect(assigned.cases['case-002'].assignedTeamIds).toContain('t_nightwatch')
      const closed = advanceWeek(assigned)
      for (const game of [initial, closed, reload(closed)]) {
        expect(alertFor(game)).toBeUndefined()
        expect(
          game.events.some(
            (event) =>
              event.type === 'faction.standing_changed' &&
              event.payload.factionId === 'black_budget' &&
              event.payload.delta < 0
          )
        ).toBe(false)
      }
    })

    // Add a schema-valid but conflicting outcome to the ordinary week, without ID collisions.
    function withExtraOutcome(
      type: 'case.resolved' | 'case.failed' | 'case.partially_resolved',
      caseId = 'case-002',
      afterClose = false
    ) {
      const initial = createStartingState()
      const { title, mode, kind, stage } = initial.cases[caseId]
      const game = advanceWeek(initial)
      const close = game.events.findIndex((event) => event.type === 'intel.report_generated')
      expect(close).toBeGreaterThan(0)
      const position = afterClose ? close + 1 : close
      const shared = { week: 1, caseId, caseTitle: title, mode, kind, teamIds: ['t_nightwatch'] }
      const extra =
        type === 'case.resolved'
          ? createOperationEvent(position + 1, {
              type,
              sourceSystem: 'incident',
              payload: { ...shared, stage },
            })
          : createOperationEvent(position + 1, {
              type,
              sourceSystem: 'incident',
              payload: { ...shared, fromStage: stage, toStage: stage + 1 },
            })
      game.events.splice(position, 0, extra)
      game.events = game.events.map((event, index) => createOperationEvent(index + 1, event))
      return game
    }

    it.each(['case.resolved', 'case.failed', 'case.partially_resolved'] as const)(
      'withholds attribution for a conflicting %s before and after reload',
      (type) => {
        const game = withExtraOutcome(type)
        for (const state of [game, reload(game)]) {
          const conflict = state.events.find((event) => event.type === type)
          expect(conflict?.payload).toMatchObject({ week: 1, caseId: 'case-002' })
          expect(validateOperationEventPayload(type, conflict?.payload).success).toBe(true)
          expect(
            state.events.every((event, index) => Number(event.id.slice(4)) === index + 1)
          ).toBe(true)
          expect(state.reports[0].unresolvedTriggers).toContain('case-002')
          const alert = alertFor(state)
          expect(alert?.body).toBe(advice)
          expect(alert?.choices?.[0].label).toBe(action)
        }
      }
    )

    it('rejects a same-week resolution outside the close marker', () => {
      const game = withExtraOutcome('case.resolved', 'case-002', true)
      for (const state of [game, reload(game)]) {
        expect(alertFor(state)?.body).toBe(advice)
        expect(alertFor(state)?.choices?.[0].label).toBe(action)
      }
    })

    it('keeps the corroborated loss when another case resolves', () => {
      const game = withExtraOutcome('case.resolved', 'case-001')
      game.reports[0].resolvedCases.push('case-001')
      for (const state of [game, reload(game)]) {
        expect(state.events.find((event) => event.type === 'case.resolved')?.payload.caseId).toBe(
          'case-001'
        )
        expect(alertFor(state)?.body).toBe(`${context} ${advice}`)
        expect(alertFor(state)?.choices?.[0].label).toBe(action)
      }
    })

    it.each(['resolvedCases', 'failedCases', 'partialCases', 'unresolvedTriggers'] as const)(
      'rejects extra retained membership in %s',
      (bucket) => {
        const game = advanceWeek(createStartingState())
        const report = game.reports[0]
        report[bucket].push('case-002')
        // Import removes duplicates inside one bucket. Check those while still retained.
        const states = bucket === 'unresolvedTriggers' ? [game] : [game, reload(game)]
        for (const state of states) {
          expect(alertFor(state)?.body).toBe(advice)
          expect(alertFor(state)?.choices?.[0].label).toBe(action)
        }
      }
    )

    it('requires the unresolved membership even with matching events', () => {
      const game = advanceWeek(createStartingState())
      game.reports[0].unresolvedTriggers = []
      for (const state of [game, reload(game)]) {
        expect(alertFor(state)?.body).toBe(advice)
        expect(alertFor(state)?.choices?.[0].label).toBe(action)
      }
    })

    it('rejects two retained reports for the completed week', () => {
      const game = advanceWeek(createStartingState())
      game.reports.push({ ...game.reports[0] })
      expect(alertFor(game)?.body).toBe(advice)
    })

    it.each([
      'absent note',
      'contradictory standing',
      'duplicate note',
      'renamed note collision',
      'wrong case',
      'missing escalation',
      'duplicate incident',
      'reversed events',
      'missing marker',
      'foreign marker',
      'duplicate marker',
      'missing change',
    ])('keeps the choice and plain advice with %s before and after reload', (fault) => {
      const game = advanceWeek(createStartingState())
      const report = game.reports[0]
      const note = report.notes.find(
        (entry) =>
          entry.type === 'faction.standing_changed' && entry.metadata?.factionId === 'black_budget'
      )!
      const incident = game.events.find((event) => event.type === 'case.escalated')!
      const marker = game.events.find((event) => event.type === 'intel.report_generated')!
      const change = game.events.find(
        (event) =>
          event.type === 'faction.standing_changed' && event.payload.factionId === 'black_budget'
      )!
      switch (fault) {
        case 'absent note':
          report.notes = report.notes.filter((entry) => entry !== note)
          break
        case 'contradictory standing':
          note.metadata = { ...note.metadata, standingBefore: 4 }
          break
        case 'duplicate note':
          report.notes.push({ ...note, id: 'other-standing-note' })
          break
        case 'renamed note collision':
          report.notes.push({ ...report.notes[0], id: note.id })
          break
        case 'wrong case':
          note.metadata = { ...note.metadata, caseId: 'case-001' }
          break
        case 'missing escalation':
          game.events = game.events.filter((event) => event !== incident)
          break
        case 'duplicate incident':
          game.events.push({ ...incident })
          break
        case 'reversed events':
          game.events.splice(game.events.indexOf(change), 1)
          game.events.unshift(change)
          break
        case 'missing marker':
          game.events = game.events.filter((event) => event !== marker)
          break
        case 'foreign marker':
          game.events.unshift({
            ...marker,
            id: 'evt-000999',
            payload: { ...marker.payload, week: 8 },
          })
          break
        case 'duplicate marker':
          game.events.push({ ...marker, id: 'evt-000999' })
          break
        case 'missing change':
          game.events = game.events.filter((event) => event !== change)
          break
      }
      for (const state of [game, reload(game)]) {
        const alert = alertFor(state)
        expect(alert?.body).toBe(advice)
        expect(alert?.choices?.[0].label).toBe(action)
      }
    })
  })

  it('shows distinct directed changes and skips hidden, passive, stale and no-op records', () => {
    useGameStore.setState({ game: createStartingState() })
    useGameStore.getState().advanceWeek()
    const game = useGameStore.getState().game
    const [left, right, third] = Object.values(game.agents)
    const week = game.reports[0]!.week
    const change = (
      sequence: number,
      patch: Partial<
        Extract<
          OperationEvent,
          {
            type: 'agent.relationship_changed'
          }
        >['payload']
      > = {}
    ) =>
      createOperationEvent(sequence, {
        type: 'agent.relationship_changed',
        sourceSystem: 'agent',
        payload: {
          week,
          agentId: left!.id,
          agentName: 'Historical name',
          counterpartId: right!.id,
          counterpartName: 'Historical counterpart',
          previousValue: -0.6,
          nextValue: -0.4,
          delta: 0.2,
          reason: 'reconciliation',
          ...patch,
        },
      })
    const close = game.events.find(
      (event) => event.type === 'intel.report_generated' && event.payload.week === week
    )!
    const forward = change(902)
    const reverse = change(903, {
      agentId: right!.id,
      counterpartId: left!.id,
      previousValue: 0.1,
      nextValue: 0.2,
      delta: 0.1,
    })
    const namesake = change(904, { counterpartId: third!.id })
    useGameStore.setState({
      game: {
        ...game,
        agents: { ...game.agents, [third!.id]: { ...third!, name: right!.name } },
        events: [
          change(900, { week: week - 1 }),
          change(901, { previousValue: -0.8, nextValue: -0.6 }),
          forward,
          reverse,
          namesake,
          change(905, { counterpartId: 'unknown', counterpartName: 'Hidden actor' }),
          change(906, { reason: 'passive_drift' }),
          change(907, { nextValue: -0.6, delta: 0 }),
          close,
          change(908, { week: week + 1 }),
          change(909, { previousValue: 1.7, nextValue: 1.9 }),
        ],
      },
    })

    renderFrontDesk()
    const digest = within(screen.getByRole('list', { name: 'Relationship changes' }))
    expect(digest.getAllByText(`${left!.name} toward ${right!.name}`)).toHaveLength(2)
    expect(digest.getByText(`${right!.name} toward ${left!.name}`)).toBeVisible()
    expect(digest.getByText(`-0.60 → -0.40 · reconciliation · Record ${forward.id}`)).toBeVisible()
    expect(digest.getByText(`0.10 → 0.20 · reconciliation · Record ${reverse.id}`)).toBeVisible()
    expect(digest.getAllByRole('listitem')).toHaveLength(3)
    expect(digest.queryByText(/Historical|Hidden|passive drift|-0.80/)).toBeNull()
  })

  function combatStimDecision(shared = false) {
    const game = createStartingState()
    game.inventory.combat_stims = 1
    const mission = game.cases['case-003']
    mission.stage = 4
    game.agents.a_ava.energyBudget = {
      currentReserve: 5,
      reserveBand: 'depleted',
      exertionDebt: 0,
      estimateConfidence: 'high',
    }
    if (shared) game.agents.a_kellan.energyBudget = { ...game.agents.a_ava.energyBudget }
    const equipped = equipAgentItem(game, 'a_ava', 'utility1', 'combat_stims')
    const instance = getEquipmentInstanceAtAgentSlot(equipped, 'a_ava', 'utility1')!
    const assigned = assignTeam(equipped, mission.id, 't_nightwatch')
    const activated = activateCombatStim(assigned, instance.instanceId)
    if (!activated.ok) throw new Error(activated.code)
    return { assigned, active: activated.state, closed: advanceWeek(activated.state) }
  }

  function renderStimReport() {
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<FrontDeskPage />} />
          <Route path="/agents/:agentId" element={<AgentDetailPage />} />
        </Routes>
      </MemoryRouter>
    )
  }

  function sharedCombatStimClose() {
    const { active } = combatStimDecision(true)
    const instance = getEquipmentInstanceAtAgentSlot(active, 'a_ava', 'utility1')!
    expect(instance.payload?.remaining).toBe(1)
    const released = unassignTeam(active, 'case-003', 't_nightwatch')
    const stored = unequipAgentItem(released, 'a_ava', 'utility1')
    expect(stored.equipmentInstances?.[instance.instanceId].location.state).toBe('stored')
    const moved = equipStoredCombatStimInstance(stored, instance.instanceId, 'a_kellan', 'utility1')
    const assigned = assignTeam(moved, 'case-003', 't_nightwatch')
    const second = activateCombatStim(assigned, instance.instanceId)
    if (!second.ok) throw new Error(second.code)
    expect(second.state.equipmentInstances?.[instance.instanceId].payload?.remaining).toBe(0)
    return advanceWeek(second.state)
  }

  it('keeps both responders in Combat Stim recovery when one copy changes hands before close', async () => {
    const user = userEvent.setup()
    const closed = sharedCombatStimClose()
    const hydrated = hydrateGame(stripGameTemplates(closed))
    for (const game of [closed, hydrated]) {
      const doses = game.events.filter((event) => event.type === 'equipment.combat_stim_activated')
      const expiries = game.events.filter(
        (event) => event.type === 'equipment.combat_stim_overdrive_expired'
      )
      const copy = doses[0].payload.instanceId
      expect(doses.map((event) => event.payload)).toMatchObject([
        {
          agentId: 'a_ava',
          instanceId: copy,
          activationId: `combat-stim-${copy}-dose-1`,
          dosesBefore: 2,
          dosesAfter: 1,
        },
        {
          agentId: 'a_kellan',
          instanceId: copy,
          activationId: `combat-stim-${copy}-dose-2`,
          dosesBefore: 1,
          dosesAfter: 0,
        },
      ])
      expect(expiries).toHaveLength(2)
      expect(getFrontDeskHubView(game).latestReport!.stimRecovery).toEqual([
        {
          eventId: expiries[1].id,
          agentName: 'Father Kellan',
          agentHref: '/agents/a_kellan',
          ticks: 2,
        },
        { eventId: expiries[0].id, agentName: 'Ava Brooks', agentHref: '/agents/a_ava', ticks: 2 },
      ])
    }
    useGameStore.setState({ game: closed })
    renderStimReport()
    const links = () => {
      const cue = within(screen.getByRole('region', { name: 'Combat Stim recovery' }))
      expect(cue.getByRole('link', { name: 'Review readiness for Ava Brooks' })).toHaveAttribute(
        'href',
        '/agents/a_ava'
      )
      const kellan = cue.getByRole('link', { name: 'Review readiness for Father Kellan' })
      expect(kellan).toHaveAttribute('href', '/agents/a_kellan')
      return kellan
    }
    links()
    act(() => useGameStore.setState({ game: hydrated }))
    links().focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: 'Operational snapshot' })).toHaveFocus()
  })

  it.each([
    'repeated ordinal',
    'reversed activations',
    'reversed IDs',
    'duplicate activation identity',
    'early expiry',
    'foreign close',
    'mismatched expiry',
  ] as const)('checks shared Combat Stim recovery with %s before and after reload', (problem) => {
    const closed = sharedCombatStimClose()
    const events = closed.events
    const [first, second] = events.filter(
      (event) => event.type === 'equipment.combat_stim_activated'
    )
    const [ava, kellan] = events.filter(
      (event) => event.type === 'equipment.combat_stim_overdrive_expired'
    )
    const a = events.indexOf(first)
    const b = events.indexOf(second)
    switch (problem) {
      case 'repeated ordinal':
        events[b] = { ...second, payload: { ...second.payload, dosesBefore: 2, dosesAfter: 1 } }
        break
      case 'reversed activations':
        events[a] = second
        events[b] = first
        break
      case 'reversed IDs':
        events[a] = { ...first, id: second.id }
        events[b] = { ...second, id: first.id }
        break
      case 'duplicate activation identity':
        events[b] = {
          ...second,
          payload: { ...second.payload, activationId: first.payload.activationId },
        }
        break
      case 'early expiry':
        events.splice(events.indexOf(ava), 1)
        events.splice(b, 0, ava)
        break
      case 'foreign close': {
        const close = events.find((event) => event.type === 'intel.report_generated')!
        events.splice(b, 0, { ...close, id: 'evt-098766', payload: { ...close.payload, week: 2 } })
        break
      }
      case 'mismatched expiry':
        events[events.indexOf(kellan)] = {
          ...kellan,
          payload: { ...kellan.payload, caseId: 'case-002' },
        }
        break
    }
    for (const game of [closed, hydrateGame(stripGameTemplates(closed))]) {
      const records = getFrontDeskHubView(game).latestReport!.stimRecovery
      expect(records.map((row) => row.eventId)).toEqual(
        problem === 'mismatched expiry' ? [ava.id] : []
      )
    }
  })

  it('links Combat Stim recovery at close to current readiness after reload and keyboard activation', async () => {
    const user = userEvent.setup()
    const { assigned, active, closed } = combatStimDecision()
    const expiry = closed.events.find(
      (event) => event.type === 'equipment.combat_stim_overdrive_expired'
    )!
    expect(active.agents.a_ava.overdrive).toMatchObject({ active: true, recoveryDebt: 2 })
    expect(closed.agents.a_ava.overdrive).toMatchObject({ active: false, recoveryDebt: 2 })
    const deferred = advanceWeek(assigned)
    expect(deferred.agents.a_ava.overdrive).toBeUndefined()
    for (const game of [
      active,
      deferred,
      hydrateGame(stripGameTemplates(deferred)),
      advanceWeek(closed),
    ]) {
      expect(getFrontDeskHubView(game).latestReport?.stimRecovery ?? []).toEqual([])
    }
    for (const game of [closed, hydrateGame(stripGameTemplates(closed))]) {
      expect(getFrontDeskHubView(game).latestReport!.stimRecovery).toEqual([
        { eventId: expiry.id, agentName: 'Ava Brooks', agentHref: '/agents/a_ava', ticks: 2 },
      ])
    }
    useGameStore.setState({ game: hydrateGame(stripGameTemplates(closed)) })
    renderStimReport()
    const cue = within(screen.getByRole('region', { name: 'Combat Stim recovery' }))
    expect(
      cue.getByText(`Ava Brooks · 2 recovery ticks recorded · Record ${expiry.id}`)
    ).toBeVisible()
    expect(cue.getByText(/blocks another dose until cleared/)).toBeVisible()
    cue.getByRole('link', { name: 'Review readiness for Ava Brooks' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('heading', { name: 'Operational snapshot' })).toHaveFocus()
  })

  function reloadStimReport(game: GameState) {
    return hydrateGame(JSON.parse(JSON.stringify(stripGameTemplates(game))))
  }

  for (const type of [
    'equipment.combat_stim_activated',
    'equipment.combat_stim_overdrive_expired',
  ] as const) {
    it.each([
      { label: 'missing', value: undefined },
      { label: 'null', value: null },
      { label: 'string', value: '1' },
      { label: 'zero', value: 0 },
      { label: 'negative', value: -1 },
      { label: 'fractional', value: 1.5 },
      { label: 'beyond the campaign', value: 3 },
    ])(
      `withholds Combat Stim recovery for ${type} with a $label week across reloads`,
      ({ value }) => {
        const { closed } = combatStimDecision()
        expect(closed.week).toBe(2)
        const event = closed.events.find((entry) => entry.type === type)!
        expect(event.payload.week).toBe(1)
        const raw: { week?: unknown } = event.payload
        if (value === undefined) delete raw.week
        else raw.week = value

        expect(getFrontDeskHubView(closed).latestReport!.stimRecovery).toEqual([])
        const loaded = reloadStimReport(closed)
        for (const game of [loaded, reloadStimReport(loaded)]) {
          expect(game.events.some((entry) => entry.id === event.id)).toBe(false)
          expect(getFrontDeskHubView(game).latestReport!.stimRecovery).toEqual([])
          expect(game.agents.a_ava.overdrive).toEqual(closed.agents.a_ava.overdrive)
        }
      }
    )

    it(`retains an in-range ${type} from another week without claiming Combat Stim recovery`, () => {
      const { closed } = combatStimDecision()
      const event = closed.events.find((entry) => entry.type === type)!
      const raw: { week?: unknown } = event.payload
      raw.week = closed.week
      const loaded = reloadStimReport(closed)
      expect(loaded.events.find((entry) => entry.id === event.id)?.payload).toEqual(event.payload)
      expect(getFrontDeskHubView(loaded).latestReport!.stimRecovery).toEqual([])
    })

    it(`keeps independent Combat Stim recovery when Ava's ${type} week is absent`, () => {
      const closed = sharedCombatStimClose()
      const event = closed.events.find(
        (entry) => entry.type === type && entry.payload.agentId === 'a_ava'
      )!
      const raw: { week?: unknown } = event.payload
      delete raw.week
      const loaded = reloadStimReport(closed)
      const links = (game: GameState) =>
        getFrontDeskHubView(game).latestReport!.stimRecovery.map((row) => row.agentHref)
      // Before admission, a malformed activation disputes the shared copy's sequence.
      expect(links(closed)).toEqual(
        type === 'equipment.combat_stim_activated' ? [] : ['/agents/a_kellan']
      )
      expect(links(loaded)).toEqual(['/agents/a_kellan'])
      expect(links(reloadStimReport(loaded))).toEqual(['/agents/a_kellan'])
    })
  }

  it('preserves valid Week 1 Combat Stim recovery and the unrelated assignment week fallback', () => {
    const { closed } = combatStimDecision()
    const assignment = closed.events.find((event) => event.type === 'assignment.team_assigned')!
    const raw: { week?: unknown } = assignment.payload
    delete raw.week
    const audit = (game: GameState) =>
      game.events.filter(
        (event) =>
          event.type === 'equipment.combat_stim_activated' ||
          event.type === 'equipment.combat_stim_overdrive_expired'
      )
    expect(audit(closed).map((event) => event.payload.week)).toEqual([1, 1])
    const loaded = reloadStimReport(closed)
    for (const game of [loaded, reloadStimReport(loaded)]) {
      expect(game.events.find((event) => event.id === assignment.id)?.payload.week).toBe(1)
      expect(audit(game).map((event) => event.payload)).toEqual(
        audit(closed).map((event) => event.payload)
      )
      expect(getFrontDeskHubView(game).latestReport!.stimRecovery).toMatchObject([
        { agentName: 'Ava Brooks', ticks: 2 },
      ])
    }
  })

  it.each([
    'missing dose',
    'missing expiry',
    'missing close',
    'duplicate dose',
    'duplicate expiry',
    'reversed order',
    'outside window',
    'mismatched case',
    'wrong debt',
    'wrong responder',
    'missing source',
    'duplicate identity',
    'wrong dose ordinal',
    'late ID',
    'duplicate close',
  ] as const)('withholds Combat Stim recovery for %s before and after reload', (problem) => {
    const { closed } = combatStimDecision()
    const events = closed.events
    const dose = events.find((event) => event.type === 'equipment.combat_stim_activated')!
    const expiry = events.find((event) => event.type === 'equipment.combat_stim_overdrive_expired')!
    const d = events.indexOf(dose)
    const e = events.indexOf(expiry)
    const close = events.findIndex((event) => event.type === 'intel.report_generated')
    expect(d).toBeGreaterThanOrEqual(0)
    expect(e).toBeGreaterThan(d)
    expect(close).toBeGreaterThan(e)
    switch (problem) {
      case 'missing dose':
        events.splice(d, 1)
        break
      case 'missing expiry':
        events.splice(e, 1)
        break
      case 'missing close':
        events.splice(close, 1)
        break
      case 'duplicate dose':
        events.push({ ...dose })
        break
      case 'duplicate expiry':
        events.push({ ...expiry, id: 'evt-098765' })
        break
      case 'reversed order':
        events[d] = expiry
        events[e] = dose
        break
      case 'outside window':
        events.splice(e, 1)
        events.push(expiry)
        break
      case 'mismatched case':
        events[e] = { ...expiry, payload: { ...expiry.payload, caseId: 'case-002' } }
        break
      case 'wrong debt':
        events[e] = { ...expiry, payload: { ...expiry.payload, recoveryDebt: 3 } }
        break
      case 'wrong responder':
        events[e] = { ...expiry, payload: { ...expiry.payload, agentName: 'Other responder' } }
        break
      case 'late ID':
        events[e] = { ...expiry, id: 'evt-098765' }
        break
      case 'duplicate close':
        events.push({ ...events[close] })
        break
      case 'missing source':
        delete closed.agents.a_ava.overdrive
        break
      case 'duplicate identity':
        events.push({ ...events[0], id: expiry.id })
        break
      case 'wrong dose ordinal':
        events[d] = { ...dose, payload: { ...dose.payload, dosesBefore: 1, dosesAfter: 0 } }
        break
    }
    for (const game of [closed, hydrateGame(stripGameTemplates(closed))]) {
      expect(getFrontDeskHubView(game).latestReport!.stimRecovery).toEqual([])
    }
  })

  it.each(['pressure', 'steady', 'empty', 'current week'] as const)(
    'shows week-close team fatigue with %s records',
    (scenario) => {
      useGameStore.setState({ game: createStartingState() })
      useGameStore.getState().advanceWeek()
      useGameStore.getState().advanceWeek()
      const game = useGameStore.getState().game
      const [previous, closed] = game.reports
      const team = { teamId: 't_nightwatch', teamName: 'Recorded Night Watch' }
      useGameStore.setState({
        game: {
          ...game,
          reports: [
            {
              ...previous!,
              teamStatus: [
                scenario === 'steady'
                  ? { ...team, avgFatigue: 19, fatigueBand: 'steady' }
                  : { ...team, avgFatigue: 27, fatigueBand: 'strained' },
              ],
            },
            {
              ...closed!,
              week: scenario === 'current week' ? game.week : closed!.week,
              teamStatus:
                scenario === 'empty'
                  ? []
                  : [
                      {
                        ...team,
                        avgFatigue: scenario === 'steady' ? 19 : 50,
                        fatigueBand: scenario === 'steady' ? 'steady' : 'critical',
                      },
                      ...(scenario === 'pressure'
                        ? [
                            {
                              teamId: 'z-overflow',
                              teamName: 'Fourth squad',
                              avgFatigue: 35,
                              fatigueBand: 'strained' as const,
                            },
                            {
                              teamId: 'a-third',
                              teamName: 'Third squad',
                              avgFatigue: 35,
                              fatigueBand: 'strained' as const,
                            },
                            {
                              teamId: 'removed',
                              teamName: 'Former squad',
                              avgFatigue: 41,
                              fatigueBand: 'strained' as const,
                            },
                          ]
                        : []),
                    ],
            },
          ],
        },
      })

      renderFrontDesk()
      const cue = within(screen.getByRole('region', { name: 'Week-close team fatigue' }))
      if (scenario === 'pressure') {
        expect(cue.getByText('Week 1: 27 → Week 2: 50 average fatigue · critical')).toBeVisible()
        expect(cue.getByText('Week 2: 41 average fatigue · strained')).toBeVisible()
        expect(cue.getByRole('link', { name: 'Review current teams' })).toHaveAttribute(
          'href',
          '/teams'
        )
        expect(
          cue.getByRole('link', { name: 'Check current roster for Recorded Night Watch' })
        ).toHaveAttribute('href', '/teams/t_nightwatch')
        expect(
          cue.getAllByRole('listitem').map((row) => row.querySelector('p')?.textContent)
        ).toEqual(['Recorded Night Watch', 'Former squad', 'Third squad'])
        expect(cue.queryByText('Fourth squad')).toBeNull()
        expect(
          cue.getByRole('link', { name: 'See all 4 affected teams in the report' })
        ).toHaveAttribute('href', '/report/2')
      } else {
        expect(cue.queryByRole('list')).toBeNull()
        expect(
          cue.getByText(
            scenario === 'steady'
              ? 'No strained or critical teams were recorded at week close.'
              : 'Week-close team fatigue is unavailable for this report.'
          )
        ).toBeVisible()
      }
    }
  )

  it.each([
    'return',
    'no live roster',
    'overflow',
    'gap',
    'same week',
    'missing team',
    'missing band',
    'invalid average',
    'inconsistent band',
    'reused ID',
  ] as const)('checks the evidence for a return to steady with %s', (scenario) => {
    useGameStore.setState({ game: createStartingState() })
    const { advanceWeek } = useGameStore.getState()
    advanceWeek()
    advanceWeek()
    advanceWeek()
    const game = useGameStore.getState().game
    const [, previous, closed] = game.reports
    const weeks: Partial<Record<typeof scenario, number>> = { gap: 1, 'same week': 3 }
    const teamId = scenario === 'reused ID' ? 't_squad_1' : 't_nightwatch'
    const team = { teamId, teamName: 'Recorded squad' }
    const teams = { ...game.teams }
    if (scenario === 'no live roster') delete teams[teamId]
    const before = {
      ...team,
      avgFatigue: scenario === 'invalid average' ? NaN : 27,
      fatigueBand: 'strained' as const,
    }
    const pressure = ['Alpha', 'Beta', 'Gamma'].slice(0, scenario === 'overflow' ? 3 : 1)
    useGameStore.setState({
      game: {
        ...game,
        teams,
        reports: [
          {
            ...previous!,
            week: weeks[scenario] ?? previous!.week,
            teamStatus: scenario === 'missing team' ? [] : [before],
          },
          {
            ...closed!,
            teamStatus: [
              {
                ...team,
                avgFatigue: scenario === 'inconsistent band' ? 40 : 19,
                fatigueBand: scenario === 'missing band' ? undefined : 'steady',
              },
              ...pressure.map((name) => ({
                teamId: name,
                teamName: name,
                avgFatigue: 45,
                fatigueBand: 'critical' as const,
              })),
            ],
          },
        ],
      },
    })

    renderFrontDesk()
    const cue = within(screen.getByRole('region', { name: 'Week-close team fatigue' }))
    const rows = cue.getAllByRole('listitem')
    const shown = scenario === 'return' || scenario === 'no live roster'
    expect(rows.map((row) => row.querySelector('p')?.textContent)).toEqual(
      shown ? [...pressure, team.teamName] : pressure
    )
    if (shown) {
      expect(
        cue.getByText('Week 2: 27 → Week 3: 19 average fatigue · returned to steady')
      ).toBeVisible()
    } else {
      expect(cue.queryByText(/returned to steady/)).toBeNull()
    }
    const roster = cue.queryByRole('link', { name: 'Check current roster for Recorded squad' })
    if (scenario === 'return') expect(roster).toHaveAttribute('href', '/teams/t_nightwatch')
    else expect(roster).toBeNull()
    if (scenario === 'overflow') {
      expect(
        cue.getByRole('link', { name: 'See all 4 affected teams in the report' })
      ).toHaveAttribute('href', '/report/3')
    }
  })

  it.each([
    ['missing', {}],
    ['null', { avgFatigue: null }],
    ['non-numeric', { avgFatigue: 'unknown' }],
    ['negative', { avgFatigue: -1 }],
    ['recorded zero', { avgFatigue: 0 }],
  ] as const)('preserves history on reload with %s fatigue', (_, value) => {
    useGameStore.setState({ game: createStartingState() })
    const { advanceWeek } = useGameStore.getState()
    advanceWeek()
    advanceWeek()
    advanceWeek()
    const game = useGameStore.getState().game
    const [, previous, closed] = game.reports
    const team = { teamId: 't_nightwatch', teamName: 'Recorded squad' }
    const assigned = Object.values(game.cases)[0]!
    const history = {
      ...team,
      assignedCaseId: assigned.id,
      assignedCaseTitle: assigned.title,
      deployedRecoveryMode: 'sanctuary_recovery',
      recoveryLegibility: 'Staging at sanctuary',
    }
    const hydrated = hydrateGame({
      ...stripGameTemplates(game),
      reports: [
        {
          ...previous!,
          teamStatus: [{ ...team, avgFatigue: 27, fatigueBand: 'strained' }],
        },
        {
          ...closed!,
          teamStatus: [
            { ...history, ...value, fatigueBand: 'steady' },
            ...('avgFatigue' in value
              ? [{ teamId: 'Alpha', teamName: 'Alpha', avgFatigue: 45, fatigueBand: 'critical' }]
              : []),
          ],
        },
      ],
    })
    expect(hydrated.reports.at(-1)?.teamStatus).toContainEqual(
      expect.objectContaining({ ...history, avgFatigue: 0, fatigueBand: 'steady' })
    )
    useGameStore.setState({ game: hydrated })

    renderFrontDesk()
    const cue = within(screen.getByRole('region', { name: 'Week-close team fatigue' }))
    if ('avgFatigue' in value) {
      expect(cue.getByText('Week 3: 45 average fatigue · critical')).toBeVisible()
    } else {
      expect(cue.queryByRole('list')).toBeNull()
      expect(cue.queryByText(/No strained or critical/)).toBeNull()
    }
    expect(cue.queryByText('Recorded squad')).toBeNull()
    expect(cue.queryByText(/returned to steady/)).toBeNull()
    expect(cue.getByText(/Fatigue comparison unavailable for Recorded squad/)).toBeVisible()
  })

  it('keeps report history separate when a new squad reuses an old ID and name', () => {
    const initial = createStartingState()
    initial.agents.a_juno!.fatigue = 100
    initial.agents.a_eli!.fatigue = 100
    useGameStore.setState({ game: initial })
    const { createTeam, advanceWeek, moveAgentBetweenTeams, deleteEmptyTeam } =
      useGameStore.getState()
    createTeam('Echo', 'a_juno')
    const teamId = Object.values(useGameStore.getState().game.teams).find(
      (team) => team.name === 'Echo'
    )!.id
    advanceWeek()
    moveAgentBetweenTeams('a_juno', null)
    deleteEmptyTeam(teamId)
    createTeam('Echo', 'a_eli')
    expect(useGameStore.getState().game.teams[teamId]?.agentIds).toEqual(['a_eli'])

    renderFrontDesk()
    const cue = within(screen.getByRole('region', { name: 'Week-close team fatigue' }))
    expect(cue.getByText('Echo')).toBeVisible()
    expect(cue.queryByRole('link', { name: 'Check current roster for Echo' })).toBeNull()
    expect(cue.getByRole('link', { name: 'Review current teams' })).toHaveAttribute(
      'href',
      '/teams'
    )

    act(() => advanceWeek())
    const record = useGameStore
      .getState()
      .game.reports.at(-1)
      ?.teamStatus.find((entry) => entry.teamId === teamId)
    expect(record?.fatigueBand).toBe('critical')
    expect(
      cue.getByText(`Week 2: ${record?.avgFatigue} average fatigue · critical`, { exact: true })
    ).toBeVisible()
  })

  it.each(['agency first', 'agency last', 'unrelated'] as const)(
    'checks the clearance witness across hydration with a duplicate note ID (%s)',
    (order) => {
      const game = createStartingState()
      const open = game.cases['case-001']!
      game.cases = {
        'case-002': createStarterCase({ id: 'case-002', templateId: 'ops-001' }),
        'case-003': createStarterCase({ id: 'case-003', templateId: 'ops-001' }),
      }
      const first = advanceWeek(advanceWeek(assignTeam(game, 'case-002', 't_nightwatch')))
      const pending = advanceWeek(assignTeam(first, 'case-003', 't_nightwatch'))
      const closed = advanceWeek({
        ...pending,
        cases: { ...pending.cases, 'case-001': open },
      })
      expect(pending.clearanceLevel).toBe(1)
      expect(closed.clearanceLevel).toBe(2)
      const report = closed.reports.at(-1)!
      const agency = report.notes.find((entry) => entry.type === 'agency.containment_updated')!
      const [other, independent] = report.notes.filter((entry) => entry !== agency)
      if (!agency || !other || !independent) throw new Error('Expected distinct Week 4 notes')

      // Change only the identity and position of a different note, never the recorded levels.
      const witness = order === 'unrelated' ? independent : agency
      const sibling = { ...other, id: witness.id }
      report.notes = report.notes.filter((entry) => entry !== other)
      const index = report.notes.indexOf(witness) + (order === 'agency last' ? 0 : 1)
      report.notes.splice(index, 0, sibling)
      const later = report.notes.indexOf(order === 'agency last' ? witness : sibling)
      const restored = hydrateGame(stripGameTemplates(closed))
      expect(restored.reports.at(-1)!.notes[later]!.id).toBe(`${witness.id}-dup-${later + 1}`)

      useGameStore.setState({ game: closed })
      renderFrontDesk()
      const checkClearance = () => {
        const cue = within(screen.getByRole('region', { name: 'Agency clearance' }))
        if (order === 'unrelated') {
          expect(cue.getByText('Clearance level 1 → 2')).toBeVisible()
          expect(
            cue.getByRole('link', { name: 'Review procurement restrictions' })
          ).toHaveAttribute('href', '/markets-suppliers')
        } else {
          expect(cue.getByText('Clearance comparison unavailable for this report.')).toBeVisible()
          expect(cue.queryByRole('link')).toBeNull()
        }
      }
      checkClearance()
      act(() => useGameStore.setState({ game: restored }))
      checkClearance()
    }
  )

  it('distinguishes the first clearance record from consecutive steady reports', () => {
    useGameStore.setState({ game: createStartingState() })
    useGameStore.getState().advanceWeek()
    renderFrontDesk()
    const clearance = () => within(screen.getByRole('region', { name: 'Agency clearance' }))
    expect(clearance().getByText('First recorded clearance level: 1.')).toBeVisible()
    act(() => {
      useGameStore.getState().advanceWeek()
    })
    const game = useGameStore.getState().game
    const steady = 'Clearance held at level 1 across both reports.'
    expect(clearance().getByText(steady)).toBeVisible()
    act(() => useGameStore.setState({ game: hydrateGame(stripGameTemplates(game)) }))
    expect(clearance().getByText(steady)).toBeVisible()
    expect(clearance().queryByRole('link')).toBeNull()
  })

  it.each([
    'missing close',
    'duplicate close',
    'missing prior update',
    'duplicate update',
    'outside window',
    'disputed previous level',
    'disputed closing level',
    'missing note',
    'duplicate note',
  ] as const)('withholds a clearance comparison with %s before and after reload', (scenario) => {
    useGameStore.setState({ game: createStartingState() })
    useGameStore.getState().advanceWeek()
    useGameStore.getState().advanceWeek()
    const game = structuredClone(useGameStore.getState().game)
    const previous = game.events.find(
      (event) => event.type === 'intel.report_generated' && event.payload.week === 1
    )
    const update = game.events.find(
      (event) => event.type === 'agency.containment_updated' && event.payload.week === 2
    )
    const report = game.reports.at(-1)
    const note = report?.notes.find((entry) => entry.type === 'agency.containment_updated')
    if (!previous || update?.type !== 'agency.containment_updated' || !report || !note) {
      throw new Error('Expected two ordinary closes with clearance evidence.')
    }
    if (scenario === 'missing close') game.events = game.events.filter((item) => item !== previous)
    if (scenario === 'duplicate close') game.events.push({ ...previous })
    if (scenario === 'missing prior update') {
      game.events = game.events.filter(
        (item) => item.type !== 'agency.containment_updated' || item.payload.week !== 1
      )
    }
    if (scenario === 'duplicate update') game.events.push({ ...update })
    if (scenario === 'outside window') {
      game.events = [...game.events.filter((item) => item !== update), update]
    }
    if (scenario === 'disputed previous level' || scenario === 'disputed closing level') {
      const key =
        scenario === 'disputed previous level' ? 'clearanceLevelBefore' : 'clearanceLevelAfter'
      game.events[game.events.indexOf(update)] = {
        ...update,
        payload: { ...update.payload, [key]: 2 },
      }
    }
    if (scenario === 'missing note') report.notes = report.notes.filter((item) => item !== note)
    if (scenario === 'duplicate note') report.notes.push({ ...note, id: 'second-record' })

    useGameStore.setState({ game })
    renderFrontDesk()
    const expectUnavailable = () => {
      const clearance = within(screen.getByRole('region', { name: 'Agency clearance' }))
      expect(clearance.getByText('Clearance comparison unavailable for this report.')).toBeVisible()
      expect(clearance.queryByRole('link')).toBeNull()
    }
    expectUnavailable()
    act(() => useGameStore.setState({ game: hydrateGame(stripGameTemplates(game)) }))
    expectUnavailable()
  })

  it.each(['movement', 'capped', 'funding only', 'missing previous', 'missing current'] as const)(
    'shows the realized containment result with %s evidence',
    (scenario) => {
      useGameStore.setState({ game: createStartingState() })
      useGameStore.getState().advanceWeek()
      useGameStore.getState().advanceWeek()
      const closed = useGameStore.getState().game
      const previousClose = closed.events.findIndex(
        (event) => event.type === 'intel.report_generated' && event.payload.week === 1
      )
      const currentClose = closed.events.findIndex(
        (event) => event.type === 'intel.report_generated' && event.payload.week === 2
      )
      const update = closed.events.find(
        (event) => event.type === 'agency.containment_updated' && event.payload.week === 2
      )
      if (update?.type !== 'agency.containment_updated') throw new Error('Expected Week 2 update.')
      const { containmentRatingBefore: before, containmentRatingAfter: after } = update.payload
      expect(previousClose).toBeGreaterThanOrEqual(0)
      expect(closed.events.indexOf(update)).toBeGreaterThan(previousClose)
      expect(closed.events.indexOf(update)).toBeLessThan(currentClose)
      expect(after).not.toBe(before)
      const events = closed.events
        .filter(
          (_, index) =>
            !(scenario === 'missing previous' && index === previousClose) &&
            !(scenario === 'missing current' && index === currentClose)
        )
        .map((event) => {
          if (event !== update || (scenario !== 'capped' && scenario !== 'funding only')) {
            return event
          }
          return {
            ...update,
            payload: {
              ...update.payload,
              containmentRatingBefore: 100,
              containmentRatingAfter: 100,
              containmentDelta: scenario === 'capped' ? 5 : 0,
            },
          }
        })
      const outsideReport = (sequence: number) =>
        createOperationEvent(sequence, {
          type: 'agency.containment_updated',
          sourceSystem: 'system',
          payload: { ...update.payload, containmentRatingBefore: 11, containmentRatingAfter: 99 },
        })
      events.splice(previousClose, 0, outsideReport(closed.events.length + 99))
      events.push(outsideReport(closed.events.length + 100))
      useGameStore.setState({ game: { ...closed, events } })
      renderFrontDesk()

      const digest = within(screen.getByRole('region', { name: 'Containment rating' }))
      expect(digest.queryByText('11% → 99%')).toBeNull()
      if (scenario === 'movement') {
        expect(digest.getByText(`${before}% → ${after}%`)).toBeVisible()
        expect(digest.getByText(`Week-close agency update · Record ${update.id}`)).toBeVisible()
        expect(digest.getByText(/standing when generating future candidate pools/)).toBeVisible()
        expect(digest.getByRole('link', { name: 'Review recruitment options' })).toHaveAttribute(
          'href',
          '/recruitment'
        )
      } else {
        expect(
          digest.getByText(
            scenario === 'capped' || scenario === 'funding only'
              ? 'No containment rating change recorded for this week.'
              : 'Containment rating history is incomplete for this week.'
          )
        ).toBeVisible()
        expect(digest.queryByRole('link')).toBeNull()
      }

      if (scenario === 'capped') {
        const reloaded = hydrateGame(stripGameTemplates(useGameStore.getState().game))
        act(() => useGameStore.setState({ game: reloaded }))
        expect(digest.getByText('No containment rating change recorded for this week.')).toBeVisible()
        expect(digest.queryByRole('link')).toBeNull()
      }
    }
  )

  it.each([
    'changed',
    'unchanged',
    'missing previous marker',
    'missing current marker',
    'missing snapshot',
    'invalid endpoint',
  ] as const)('shows week-close funding with %s evidence', (scenario) => {
    useGameStore.setState({ game: createStartingState() })
    useGameStore.getState().advanceWeek()
    useGameStore.getState().advanceWeek()
    const closed = useGameStore.getState().game
    const update = closed.events.find(
      (event) => event.type === 'agency.containment_updated' && event.payload.week === 2
    )
    if (update?.type !== 'agency.containment_updated') throw new Error('Expected Week 2 update.')
    const { fundingBefore: before, fundingAfter: after } = update.payload
    expect(before).not.toBe(after)
    const events = closed.events
      .filter((event) => {
        if (event === update && scenario === 'missing snapshot') return false
        if (event.type !== 'intel.report_generated') return true
        return !(
          (scenario === 'missing previous marker' && event.payload.week === 1) ||
          (scenario === 'missing current marker' && event.payload.week === 2)
        )
      })
      .map((event) => {
        if (event !== update) return event
        if (scenario === 'unchanged') {
          return { ...update, payload: { ...update.payload, fundingBefore: 0, fundingAfter: 0 } }
        }
        if (scenario === 'invalid endpoint') {
          return { ...update, payload: { ...update.payload, fundingAfter: NaN } }
        }
        return event
      })
    events.push(
      createOperationEvent(closed.events.length + 100, {
        type: 'agency.containment_updated',
        sourceSystem: 'system',
        payload: { ...update.payload, fundingBefore: 990, fundingAfter: 991 },
      })
    )
    useGameStore.setState({ game: { ...closed, events } })
    renderFrontDesk()

    const report = within(screen.getByRole('region', { name: 'Latest report' }))
    const digest = within(report.getByRole('region', { name: 'Week-close funding' }))
    expect(digest.queryByText(/990|991/)).toBeNull()
    if (scenario === 'changed') {
      expect(digest.getByText(`${before} → ${after} funding`)).toBeVisible()
      expect(digest.getByText(`Funding source · Record ${update.id}`)).toBeVisible()
      expect(digest.getByRole('link', { name: 'Check procurement affordability' })).toHaveAttribute(
        'href',
        '/markets-suppliers'
      )
    } else {
      expect(
        digest.getByText(
          scenario === 'unchanged'
            ? 'Funding held steady in the recorded closing update.'
            : 'The funding comparison is unavailable for this report.'
        )
      ).toBeVisible()
      expect(digest.queryByRole('link')).toBeNull()
    }
  })

  it('labels funding history that may contain reconstructed imported balances', () => {
    useGameStore.setState({ game: createStartingState() })
    useGameStore.getState().advanceWeek()
    const closed = useGameStore.getState().game
    const imported = hydrateGame({
      ...stripGameTemplates(closed),
      events: closed.events.map((event) =>
        event.type === 'agency.containment_updated'
          ? { ...event, payload: { ...event.payload, fundingAfter: undefined } }
          : event
      ),
    })
    useGameStore.setState({ game: imported })
    renderFrontDesk()

    const digest = within(screen.getByRole('region', { name: 'Week-close funding' }))
    expect(digest.getByText('110 → 93 funding', { exact: true })).toBeVisible()
    expect(digest.getByText('Imported history can include reconstructed balances.')).toBeVisible()
  })

  it.each(['verified', 'quiet', 'missing previous', 'missing current', 'legacy', 'mixed'] as const)(
    'shows field-agent hiring with %s evidence',
    (scenario) => {
      useGameStore.setState({ game: createStartingState() })
      useGameStore.getState().advanceWeek()
      const open = useGameStore.getState().game
      const candidate = open.candidates.find(
        (entry) => entry.category === 'agent' && previewCandidate(entry, open).canHire
      )
      if (!candidate) throw new Error('Expected a hireable field agent in Week 2.')
      useGameStore.getState().hireCandidate(candidate.id)
      useGameStore.getState().advanceWeek()
      const closed = useGameStore.getState().game
      const hire = closed.events.find((event) => event.type === 'agent.hired')
      if (hire?.type !== 'agent.hired') throw new Error('Expected a field-agent hire record.')
      const isMarker = (event: (typeof closed.events)[number], week: number) =>
        event.type === 'intel.report_generated' && event.payload.week === week
      const start = closed.events.findIndex((event) => isMarker(event, 1))
      const end = closed.events.findIndex((event) => isMarker(event, 2))
      expect(closed.events.indexOf(hire)).toBeGreaterThan(start)
      expect(closed.events.indexOf(hire)).toBeLessThan(end)
      const nonFieldHire = (sequence: number, recruitCategory: 'staff' | 'instructor') =>
        createOperationEvent(sequence, {
          type: 'agent.hired',
          sourceSystem: 'agent',
          payload: { ...hire.payload, recruitCategory },
        })
      const events = [
        ...closed.events.slice(0, start),
        ...(scenario === 'quiet' ? [hire] : []),
        ...closed.events
          .slice(start, end)
          .filter(
            (event) =>
              !(scenario === 'missing previous' && isMarker(event, 1)) &&
              !(event === hire && (scenario === 'quiet' || scenario === 'legacy'))
          ),
        nonFieldHire(closed.events.length + 99, 'staff'),
        nonFieldHire(closed.events.length + 100, 'instructor'),
        ...(scenario === 'missing current' ? [] : closed.events.slice(end)),
        ...(scenario === 'quiet' ? [hire] : []),
      ]
      let game = { ...closed, events }
      if (scenario === 'legacy' || scenario === 'mixed') {
        const legacyHire = {
          ...hire,
          id: 'evt-unverified-legacy-hire',
          payload: {
            week: 2,
            candidateId: candidate.id,
            agentId: candidate.id,
            agentName: candidate.name,
          },
        }
        const currentMarker = events.findIndex((event) => isMarker(event, 2))
        expect(currentMarker).toBeGreaterThan(0)
        game = hydrateGame(
          {
            ...stripGameTemplates(closed),
            events: [...events.slice(0, currentMarker), legacyHire, ...events.slice(currentMarker)],
          },
          createStartingState(),
          { allowLegacySyntheticRepair: true }
        )
        expect(game.events).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              id: legacyHire.id,
              payload: expect.objectContaining({ recruitCategory: 'agent' }),
            }),
          ])
        )
      }
      useGameStore.setState({ game })
      renderFrontDesk()

      const digest = within(screen.getByRole('region', { name: 'Field-agent hiring' }))
      if (scenario === 'verified' || scenario === 'mixed') {
        expect(digest.getAllByRole('listitem')).toHaveLength(1)
        expect(digest.getByText(`${candidate.name} joined the field roster`)).toBeVisible()
        expect(digest.getByText(`Hire record ${hire.id}`)).toBeVisible()
        expect(digest.getByText(/review their readiness before assigning duties/i)).toBeVisible()
        expect(
          digest.getByRole('link', { name: `Review ${candidate.name} in Roster` })
        ).toHaveAttribute('href', `/agents/${encodeURIComponent(candidate.id)}`)
        if (scenario === 'mixed') {
          expect(
            digest.getByText('Field-agent hire history is incomplete for this week.')
          ).toBeVisible()
        } else {
          expect(digest.queryByText(/history is incomplete/)).toBeNull()
        }
      } else {
        expect(digest.queryByRole('link')).toBeNull()
        expect(
          digest.getByText(
            scenario === 'quiet'
              ? 'No field-agent hires recorded for this week.'
              : 'Field-agent hire history is incomplete for this week.'
          )
        ).toBeVisible()
      }
    }
  )

  it('attributes a support hire to its record after reload without implying a current post', () => {
    const { closed, hire } = closeSupportHiringWeek()
    expect(hire.payload).toMatchObject({
      week: 2,
      agentId: 'support-0',
      candidateId: 'support-0',
      recruitCategory: 'staff',
    })
    expect(closed.staff['support-0']).not.toHaveProperty('name')
    const assigned = useGameStore.getState().assignOperationalStaffPost({
      staffId: 'support-0',
      postId: 'staff-post:analysis:1',
      expectedPreviousPostId: null,
    }).game
    const restored = hydrateGame(stripGameTemplates(assigned))
    expect(restored.staff['support-0']).toMatchObject({
      operationalPostId: 'staff-post:analysis:1',
    })
    useGameStore.setState({ game: restored })
    renderFrontDesk()
    const intake = () => within(screen.getByRole('region', { name: 'Support staff hiring' }))
    expect(intake().getByText('Support hire recorded as Analyst 0.')).toBeVisible()
    expect(intake().getByText(`Hiring record ${hire.id}`)).toBeVisible()
    expect(intake().getByRole('link', { name: 'Review operational posts' })).toHaveAttribute(
      'href',
      '/agency#operational-staff-posts'
    )
    expect(
      intake().queryByText(/analysis|assigned|available|vacant|capacity|incomplete/i)
    ).toBeNull()
    expect(screen.getByText('No field-agent hires recorded for this week.')).toBeVisible()
    expect(screen.getByText('No instructor hires recorded for this week.')).toBeVisible()
    act(() => useGameStore.getState().advanceWeek())
    expect(intake().getByText('No support hires recorded for this week.')).toBeVisible()
    expect(intake().queryByRole('link')).toBeNull()
  })

  it.each(['retained identity', 'imported event ID'] as const)(
    'withholds a support hire disputed by a prior-week %s while bounding independent hires',
    (conflict) => {
      const { closed, hire } = closeSupportHiringWeek(5)
      const events = [...closed.events]
      const previous = events.findIndex(
        (event) => event.type === 'intel.report_generated' && event.payload.week === 1
      )
      expect(previous).toBeGreaterThanOrEqual(0)
      if (conflict === 'retained identity') {
        events.splice(previous, 0, {
          ...hire,
          id: 'evt-900001',
          payload: {
            ...hire.payload,
            week: 1,
            recruitCategory: 'agent',
            agentId: 'old-target',
          },
        })
      } else {
        // A later imported copy is re-keyed. The first occurrence is disputed too.
        const other = events.find(
          (event) => event.type !== 'agent.hired' && event.type !== 'intel.report_generated'
        )
        if (!other) throw new Error('Expected a non-hiring operation event.')
        events.push({ ...other, id: hire.id })
      }
      const disputed = { ...closed, events }
      const game =
        conflict === 'imported event ID' ? hydrateGame(stripGameTemplates(disputed)) : disputed
      if (conflict === 'imported event ID') {
        expect(game.events.some((event) => event.id.startsWith(`${hire.id}-dup-`))).toBe(true)
      }
      useGameStore.setState({ game })
      renderFrontDesk()
      const intake = within(screen.getByRole('region', { name: 'Support staff hiring' }))
      expect(intake.getByText('Showing 3 of 4 recorded support hires.')).toBeVisible()
      expect(
        intake.getAllByRole('listitem').map((row) => row.querySelector('p')?.textContent)
      ).toEqual([
        'Support hire recorded as Analyst 4.',
        'Support hire recorded as Analyst 3.',
        'Support hire recorded as Analyst 2.',
      ])
      expect(intake.getByText('Support hire history is incomplete for this week.')).toBeVisible()
      expect(intake.getByRole('link')).toBeVisible()
    }
  )

  it.each([
    'missing previous close',
    'missing current close',
    'duplicate close',
    'outside window',
    'wrong week',
    'missing roster member',
    'instructor',
    'invalid specialty',
    'field collision',
    'mismatched ID',
    'blank ID',
    'legacy category',
    'missing name',
    'generated event ID',
    'duplicate hire',
  ] as const)('withholds support intake for %s', (scenario) => {
    const { closed, hire } = closeSupportHiringWeek()
    const game = {
      ...closed,
      events: [...closed.events],
      staff: { ...closed.staff },
      agents: { ...closed.agents },
    }
    const id = hire.payload.agentId
    const index = game.events.indexOf(hire)
    const close = (week: number) =>
      game.events.findIndex(
        (event) => event.type === 'intel.report_generated' && event.payload.week === week
      )
    const change = (fields: Partial<typeof hire.payload>) => {
      game.events[index] = { ...hire, payload: { ...hire.payload, ...fields } }
    }
    switch (scenario) {
      case 'missing previous close':
        game.events.splice(close(1), 1)
        break
      case 'missing current close':
        game.events.splice(close(2), 1)
        break
      case 'duplicate close':
        game.events.push({ ...game.events[close(2)], id: 'evt-900002' })
        break
      case 'outside window':
        game.events.splice(index, 1)
        game.events.push(hire)
        break
      case 'wrong week':
        change({ week: 1 })
        break
      case 'missing roster member':
        delete game.staff[id]
        break
      case 'instructor':
        game.staff[id] = {
          role: 'instructor',
          name: hire.payload.agentName,
          instructorSpecialty: 'combat',
          efficiency: 80,
        }
        break
      case 'invalid specialty':
        game.staff[id] = { ...game.staff[id] }
        Reflect.set(game.staff[id], 'specialty', 'unknown')
        break
      case 'field collision':
        game.agents[id] = { ...game.agents.a_ava, id }
        break
      case 'mismatched ID':
        change({ candidateId: 'other' })
        break
      case 'blank ID':
        change({ agentId: ' ', candidateId: ' ' })
        game.staff[' '] = game.staff[id]
        break
      case 'legacy category':
        change({ recruitCategory: undefined })
        break
      case 'missing name':
        change({ agentName: undefined })
        break
      case 'generated event ID':
        game.events[index] = { ...hire, id: '' }
        break
      case 'duplicate hire':
        game.events.splice(index, 0, { ...hire, id: 'evt-900003' })
        break
    }
    const imported = ['legacy category', 'missing name', 'generated event ID'].includes(scenario)
    useGameStore.setState({ game: imported ? hydrateGame(stripGameTemplates(game)) : game })
    renderFrontDesk()
    const intake = within(screen.getByRole('region', { name: 'Support staff hiring' }))
    expect(intake.getByText('Support hire history is incomplete for this week.')).toBeVisible()
    expect(intake.queryByRole('link')).toBeNull()
    expect(intake.queryByRole('list')).toBeNull()
  })

  it('reports a field resignation from a failed assignment after reload, then a quiet week', () => {
    const { closed, resignation } = closeTrustFailureWeek()
    expect(resignation.payload).toMatchObject({
      agentId: 'a_kellan',
      counterpartId: 'a_ava',
      reason: 'trust_failure_cumulative',
      week: 1,
    })
    const reloaded = hydrateGame(stripGameTemplates(closed))
    expect(reloaded.agents.a_kellan.status).toBe('resigned')
    useGameStore.setState({ game: reloaded })
    renderFrontDesk()
    const digest = () => within(screen.getByRole('region', { name: 'Field resignations' }))
    expect(
      digest().getByText('Father Kellan resigned after cumulative loss of trust.')
    ).toBeVisible()
    expect(digest().getByText(`Resignation record ${resignation.id}`)).toBeVisible()
    expect(
      digest().getByRole('link', { name: 'Review candidates for team coverage' })
    ).toHaveAttribute('href', '/recruitment')
    expect(digest().queryByText(/incomplete/)).toBeNull()
    act(() => useGameStore.getState().advanceWeek())
    expect(digest().getByText('No field resignations recorded for this week.')).toBeVisible()
    expect(digest().queryByRole('link')).toBeNull()
  })

  it.each([
    'missing close',
    'duplicate close',
    'ambiguous marker ID',
    'missing timeline',
    'missing event',
    'wrong week',
    'outside close',
    'missing cause',
    'missing consequence',
    'retained conflict',
    'imported duplicate',
    'reconstructed ID',
    'wrong counterpart',
    'changed name',
    'active agent',
    'staff collision',
  ] as const)('withholds a disputed field resignation with %s', (scenario) => {
    const { closed, resignation } = closeTrustFailureWeek()
    const game = {
      ...closed,
      events: [...closed.events],
      agents: { ...closed.agents },
      staff: { ...closed.staff },
    }
    const index = game.events.indexOf(resignation)
    const marker = game.events.findIndex((event) => event.type === 'intel.report_generated')
    expect(marker).toBeGreaterThan(index)
    const agent = { ...closed.agents.a_kellan }
    game.agents.a_kellan = agent
    const amend = (fields: Partial<typeof resignation.payload>) => {
      game.events[index] = { ...resignation, payload: { ...resignation.payload, ...fields } }
    }
    switch (scenario) {
      case 'missing close':
        game.events.splice(marker, 1)
        break
      case 'duplicate close':
        game.events.push(game.events[marker])
        break
      case 'ambiguous marker ID':
        game.events.push({ ...game.events[0], id: game.events[marker].id })
        break
      case 'missing timeline':
        if (agent.history) agent.history = { ...agent.history, timeline: [] }
        break
      case 'missing event':
        game.events.splice(index, 1)
        break
      case 'wrong week':
        amend({ week: 2 })
        break
      case 'outside close':
        game.events.splice(index, 1)
        game.events.push(resignation)
        break
      case 'missing cause':
        game.events = game.events.filter((event) => event.type !== 'agent.betrayed')
        break
      case 'missing consequence':
        agent.trustConsequenceStack = []
        break
      case 'retained conflict':
        game.events.push({
          ...resignation,
          id: 'evt-900000',
          payload: { ...resignation.payload, week: 2 },
        })
        break
      case 'imported duplicate':
        game.events.push(resignation)
        break
      case 'reconstructed ID':
        game.events[index] = { ...resignation, id: '' }
        break
      case 'wrong counterpart':
        amend({ counterpartId: 'a_mina', counterpartName: 'Mina Park' })
        break
      case 'changed name':
        amend({ agentName: 'Unverified name' })
        break
      case 'active agent':
        agent.status = 'active'
        break
      case 'staff collision':
        game.staff[agent.id] = { specialty: 'analysis' }
        break
    }
    const imported = scenario === 'imported duplicate' || scenario === 'reconstructed ID'
    useGameStore.setState({ game: imported ? hydrateGame(stripGameTemplates(game)) : game })
    renderFrontDesk()
    const digest = within(screen.getByRole('region', { name: 'Field resignations' }))
    expect(digest.getByText('Resignation history is incomplete for this week.')).toBeVisible()
    expect(digest.queryByRole('list')).toBeNull()
    expect(digest.queryByRole('link')).toBeNull()
  })

  it('bounds verified field resignations while retaining an incomplete history warning', () => {
    // Controlled producer inputs exercise overflow without fabricating resignation records.
    const game = createStartingState()
    const ids = ['a_kellan', 'a_mina', 'a_rook', 'a_sato', 'a_juno']
    for (const id of ids) game.agents[id].trustDamageByAgent = { a_ava: 1.9 }
    const result = applyBetrayalConsequences({
      agents: game.agents,
      updates: ids.map((leftId) => ({
        leftId,
        rightId: 'a_ava',
        leftPrevious: -1.8,
        rightPrevious: -1.8,
        leftNext: -1.9,
        rightNext: -1.9,
      })),
      outcome: 'fail',
      performanceByAgentId: new Map([['a_ava', { agentId: 'a_ava', contribution: 200 }]]),
      week: game.week,
    })
    const recorded = appendOperationEventDrafts(
      { ...game, agents: result.nextAgents },
      result.eventDrafts
    )
    expect(recorded.events.filter((event) => event.type === 'agent.resigned')).toHaveLength(5)
    useGameStore.setState({ game: recorded })
    useGameStore.getState().advanceWeek()
    const closed = useGameStore.getState().game
    const agents = {
      ...closed.agents,
      a_juno: { ...closed.agents.a_juno, trustConsequenceStack: [] },
    }
    useGameStore.setState({ game: { ...closed, agents } })
    renderFrontDesk()
    const digest = within(screen.getByRole('region', { name: 'Field resignations' }))
    expect(digest.getByText('Showing 3 of 4 verified resignations.')).toBeVisible()
    expect(digest.getAllByRole('listitem')).toHaveLength(3)
    expect(digest.getByText(/Dr\. Sato resigned/)).toBeVisible()
    expect(digest.queryByText(/Juno Reyes|Father Kellan/)).toBeNull()
    expect(digest.getByText(/history is incomplete/)).toBeVisible()
    expect(digest.getByRole('link')).toBeVisible()
  })

  it('shows recorded instructor intake after reload separately from field hires and coaching', () => {
    const { closed, hire } = closeInstructorHiringWeek()
    useGameStore.setState({ game: hydrateGame(stripGameTemplates(closed)) })
    renderFrontDesk()
    const intake = within(screen.getByRole('region', { name: 'Instructor hiring' }))
    expect(intake.getByText('Instructor 0 joined as an instructor.')).toBeVisible()
    expect(intake.getByText(`Hiring record ${hire.id}`)).toBeVisible()
    expect(intake.getByRole('link', { name: 'Review instructor assignments' })).toHaveAttribute(
      'href',
      '/training-division?advanced=1'
    )
    expect(screen.getByText('No field-agent hires recorded for this week.')).toBeVisible()
    expect(screen.getByText('No coaching assignments recorded for this week.')).toBeVisible()
  })

  it.each(['repeated hire', 'duplicate event ID', 'imported duplicate', 'quiet'] as const)(
    'checks retained instructor history across week closes (%s)',
    (scenario) => {
      const { advanceWeek } = useGameStore.getState()
      hireInstructors(1)
      advanceWeek()
      if (scenario !== 'quiet') hireInstructors(2, 1)
      advanceWeek()
      const closed = useGameStore.getState().game
      const hires = closed.events.filter((event) => event.type === 'agent.hired')
      const [previous, disputed, independent] = hires
      expect(previous.payload.week).toBe(1)
      if (scenario === 'imported duplicate') {
        // An imported copy after the close is renamed, but still disputes the original ID.
        const imported = hydrateGame({
          ...stripGameTemplates(closed),
          events: [...closed.events, { ...previous, id: disputed.id }],
        })
        expect(imported.events.some(({ id }) => id.startsWith(`${disputed.id}-dup-`))).toBe(true)
        useGameStore.setState({ game: imported })
      } else if (scenario !== 'quiet') {
        expect(disputed.payload.week).toBe(2)
        expect(independent.payload.week).toBe(2)
        // Corrupt only the disputed record. All three hires came from Recruitment.
        const events = closed.events.map((event) => {
          if (event !== disputed) return event
          return scenario === 'repeated hire'
            ? { ...disputed, payload: { ...previous.payload, week: 2 } }
            : { ...disputed, id: previous.id }
        })
        useGameStore.setState({ game: { ...closed, events } })
      }
      renderFrontDesk()
      const intake = within(screen.getByRole('region', { name: 'Instructor hiring' }))
      if (scenario === 'quiet') {
        expect(intake.getByText('No instructor hires recorded for this week.')).toBeVisible()
        expect(intake.queryByRole('link')).toBeNull()
      } else {
        expect(
          intake.getByText('Instructor hire history is incomplete for this week.')
        ).toBeVisible()
        expect(intake.getAllByRole('listitem')).toHaveLength(1)
        expect(intake.getByText('Instructor 2 joined as an instructor.')).toBeVisible()
        expect(intake.getByText(`Hiring record ${independent.id}`)).toBeVisible()
      }
    }
  )

  it('counts only corroborated instructor hires and bounds the newest details in partial history', () => {
    const { closed } = closeInstructorHiringWeek(5)
    const staff = { ...closed.staff }
    delete staff['coach-4']
    useGameStore.setState({ game: { ...closed, staff } })
    renderFrontDesk()
    const intake = within(screen.getByRole('region', { name: 'Instructor hiring' }))
    const details = intake.getAllByRole('listitem')
    expect(details).toHaveLength(3)
    for (const [index, detail] of details.entries()) {
      expect(detail).toHaveTextContent(`Instructor ${3 - index} joined as an instructor.`)
    }
    expect(intake.getByText('Showing 3 of 4 verified instructor hires.')).toBeVisible()
    expect(intake.getByText('Instructor hire history is incomplete for this week.')).toBeVisible()
  })

  it.each([
    'outside window',
    'missing previous',
    'missing current',
    'duplicate marker',
    'wrong category',
    'wrong week',
    'mismatched ID',
    'wrong name',
    'wrong role',
    'missing staff',
    'malformed instructor',
    'cross-map collision',
    'duplicate hire',
    'legacy category',
    'missing event ID',
    'duplicate event ID',
    'missing name',
    'blank identity',
  ] as const)('handles %s without inventing instructor intake', (scenario) => {
    const { closed, hire } = closeInstructorHiringWeek()
    const game = {
      ...closed,
      events: [...closed.events],
      agents: { ...closed.agents },
      staff: { ...closed.staff },
    }
    const id = hire.payload.agentId
    const index = game.events.findIndex((event) => event.id === hire.id)
    const marker = (week: number) =>
      game.events.findIndex(
        (event) => event.type === 'intel.report_generated' && event.payload.week === week
      )
    const change = (fields: Partial<typeof hire.payload>) => {
      game.events[index] = { ...hire, payload: { ...hire.payload, ...fields } }
    }
    switch (scenario) {
      case 'outside window':
        game.events.splice(index, 1)
        game.events.unshift(hire)
        game.events.push(hire)
        break
      case 'missing previous':
        game.events.splice(marker(1), 1)
        break
      case 'missing current':
        game.events.splice(marker(2), 1)
        break
      case 'duplicate marker':
        game.events.push(game.events[marker(2)]!)
        break
      case 'wrong category':
        change({ recruitCategory: 'staff' })
        break
      case 'wrong week':
        change({ week: 1 })
        break
      case 'mismatched ID':
        change({ candidateId: 'other' })
        break
      case 'wrong name':
        change({ agentName: 'Another name' })
        break
      case 'wrong role':
        game.staff[id] = { specialty: 'analysis' }
        break
      case 'missing staff':
        delete game.staff[id]
        break
      case 'malformed instructor':
        game.staff[id] = {
          role: 'instructor',
          name: hire.payload.agentName,
          efficiency: Number.NaN,
          instructorSpecialty: 'investigation',
        }
        break
      case 'cross-map collision':
        game.agents[id] = { ...game.agents.a_ava!, id }
        break
      case 'duplicate hire':
        game.events.splice(index, 0, { ...hire, id: 'evt-900001' })
        break
      case 'legacy category':
        change({ recruitCategory: undefined })
        break
      case 'missing event ID':
        game.events[index] = { ...hire, id: '' }
        break
      case 'duplicate event ID':
        game.events.splice(index, 0, {
          ...hire,
          payload: { ...hire.payload, agentId: 'other', candidateId: 'other' },
        })
        break
      case 'missing name':
        change({ agentName: id })
        game.staff[id] = {
          role: 'instructor',
          name: '',
          efficiency: 80,
          instructorSpecialty: 'investigation',
        }
        break
      case 'blank identity':
        change({ agentId: ' ', candidateId: ' ' })
        game.staff[' '] = game.staff[id]!
        break
    }
    const imported = [
      'legacy category',
      'missing event ID',
      'duplicate event ID',
      'missing name',
    ].includes(scenario)
    useGameStore.setState({
      game: imported
        ? hydrateGame(stripGameTemplates(game), createStartingState(), {
            allowLegacySyntheticRepair: true,
          })
        : game,
    })
    renderFrontDesk()
    const intake = within(screen.getByRole('region', { name: 'Instructor hiring' }))
    expect(intake.queryByRole('list')).toBeNull()
    expect(intake.queryByRole('link')).toBeNull()
    expect(
      intake.getByText(
        scenario === 'outside window'
          ? 'No instructor hires recorded for this week.'
          : 'Instructor hire history is incomplete for this week.'
      )
    ).toBeVisible()
  })

  it('keeps the training award distinct from the current balance and a later completion', () => {
    const closed = completeAnalysisLabAtThreshold()
    const ava = closed.agents.a_ava!
    expect(ava.progression?.level).toBe(2)
    expect(ava.progression?.skillTree?.skillPoints).toBe(1)
    const reloaded = hydrateGame(stripGameTemplates(closed))
    // A later change to the balance cannot rewrite the historical award.
    reloaded.agents.a_ava!.progression!.skillTree!.skillPoints = 0
    useGameStore.setState({ game: reloaded })
    renderFrontDesk()
    const training = () => within(screen.getByRole('list', { name: 'Staff training completions' }))
    expect(training().getByText('Level 1 → 2 · 1 skill point earned')).toBeVisible()
    expect(training().queryByText(/available|unspent/i)).toBeNull()

    act(() => {
      useGameStore.getState().queueTraining('a_ava', 'analysis-lab')
      expect(useGameStore.getState().game.trainingQueue).toHaveLength(1)
      useGameStore.getState().advanceWeek()
      useGameStore.getState().advanceWeek()
    })
    expect(training().getByText('Ava Brooks completed Analysis Lab')).toBeVisible()
    expect(training().queryByText(/skill point/)).toBeNull()
  })

  it.each([
    ['agent.promoted', 'skillPointsGranted', undefined],
    ['agent.promoted', 'skillPointsGranted', 2],
    ['agent.promoted', 'newLevel', 4],
    ['progression.xp_gained', 'xpAmount', undefined],
    ['progression.xp_gained', 'totalXp', undefined],
    ['progression.xp_gained', 'totalXp', 225],
    ['progression.xp_gained', 'reason', 'Mission completed'],
    ['progression.xp_gained', 'agentId', 'a_rook'],
    ['agent.promoted', 'agentName', 'Different agent'],
    ['agent.promoted', 'week', 2],
  ] as const)('keeps the course after a damaged %s %s (%s) reload', (type, field, value) => {
    const saved = stripGameTemplates(completeAnalysisLabAtThreshold())
    const events = saved.events.map((event) =>
      event.type === type ? { ...event, payload: { ...event.payload, [field]: value } } : event
    )
    const game = hydrateGame(JSON.parse(JSON.stringify({ ...saved, events })))
    useGameStore.setState({ game })
    renderFrontDesk()
    const training = within(screen.getByRole('list', { name: 'Staff training completions' }))
    expect(training.getByText('Ava Brooks completed Analysis Lab')).toBeVisible()
    expect(training.queryByText(/skill point/)).toBeNull()
  })

  it('rejects a defaulted previous level even when both saved promotion records agree', () => {
    const saved = stripGameTemplates(completeAnalysisLabAtThreshold())
    // XP crosses only the level 3 threshold. Both damaged promotions load as 1 → 3.
    const damage = (event: OperationEvent) => {
      if (event.type === 'agent.promoted') {
        return {
          ...event,
          payload: {
            ...event.payload,
            previousLevel: undefined,
            newLevel: 3,
            skillPointsGranted: 2,
          },
        }
      }
      if (event.type === 'progression.xp_gained') {
        return { ...event, payload: { ...event.payload, totalXp: getXpThresholdForLevel(3) } }
      }
      return event
    }
    const ava = saved.agents.a_ava!
    const game = hydrateGame({
      ...saved,
      events: saved.events.map(damage),
      agents: {
        ...saved.agents,
        a_ava: { ...ava, history: { ...ava.history, logs: ava.history!.logs.map(damage) } },
      },
    })
    const promotion = game.events.find((event) => event.type === 'agent.promoted')
    expect(promotion?.payload).toMatchObject({ previousLevel: 1, newLevel: 3, levelsGained: 2 })
    expect(game.agents.a_ava!.history!.logs).toContainEqual(promotion)
    useGameStore.setState({ game })
    renderFrontDesk()
    const training = within(screen.getByRole('list', { name: 'Staff training completions' }))
    expect(training.getByText('Ava Brooks completed Analysis Lab')).toBeVisible()
    expect(training.queryByText(/skill point/)).toBeNull()
  })

  it.each(['separated', 'missing log', 'missing agent', 'overflow'] as const)(
    'retains the training handoff with %s evidence',
    (scenario) => {
      const game = completeAnalysisLabAtThreshold()
      const events = [...game.events]
      const index = events.findIndex((event) => event.type === 'agent.training_completed')
      const completion = events[index]
      if (completion?.type !== 'agent.training_completed') throw new Error('Expected course')
      if (scenario === 'missing agent') delete game.agents.a_ava
      if (scenario === 'missing log') game.agents.a_ava!.history!.logs = []
      if (scenario === 'separated') {
        // The same agent's promotion still exists in this interval, outside the producer sequence.
        events.splice(index, 0, events[0]!)
      }
      if (scenario === 'overflow') {
        const extra = ['one', 'two', 'three'].map((queueId, offset) =>
          createOperationEvent(events.length + offset + 1, {
            type: 'agent.training_completed',
            sourceSystem: 'agent',
            payload: { ...completion.payload, queueId, agentName: queueId },
          })
        )
        events.splice(index + 1, 0, ...extra)
      }
      useGameStore.setState({ game: { ...game, events } })
      renderFrontDesk()
      const training = within(screen.getByRole('list', { name: 'Staff training completions' }))
      expect(training.queryByText(/skill point/)).toBeNull()
      if (scenario === 'overflow') {
        expect(training.getAllByRole('listitem')).toHaveLength(3)
        expect(screen.getByText('Showing 3 of 4 recorded completions.')).toBeVisible()
      } else {
        expect(training.getByText('Ava Brooks completed Analysis Lab')).toBeVisible()
      }
      if (scenario === 'missing agent') {
        expect(training.queryByRole('link')).toBeNull()
        expect(training.getByText('This agent’s record is unavailable.')).toBeVisible()
      }
    }
  )

  it.each(['complete', 'missing previous', 'missing current'] as const)(
    'attributes individual training to the closing report with %s marker history',
    (history) => {
      const game = createStartingState()
      const team = Object.values(game.teams).find((entry) => entry.name === 'Night Watch')!
      const agent = Object.values(game.agents).find(
        (entry) => entry.status === 'active' && !(team.memberIds ?? team.agentIds).includes(entry.id)
      )!
      useGameStore.setState({ game })
      useGameStore.getState().queueTraining(agent.id, 'analysis-lab')
      useGameStore.getState().queueTeamTraining(team.id, 'coordination-drill')
      useGameStore.getState().advanceWeek()
      useGameStore.getState().advanceWeek()
      const closed = useGameStore.getState().game
      const completion = closed.events
        .filter((event) => event.type === 'agent.training_completed')
        .find((event) => event.payload.trainingId === 'analysis-lab')
      const drillCompletion = closed.events.findIndex(
        (event) =>
          event.type === 'agent.training_completed' &&
          event.payload.trainingId === 'coordination-drill'
      )
      const previousClose = closed.events.findIndex(
        (event) => event.type === 'intel.report_generated' && event.payload.week === 1
      )
      const currentClose = closed.events.findIndex(
        (event) => event.type === 'intel.report_generated' && event.payload.week === 2
      )
      expect(completion?.payload.week).toBe(3)
      expect(previousClose).toBeGreaterThanOrEqual(0)
      expect(closed.events.indexOf(completion!)).toBeGreaterThan(previousClose)
      expect(currentClose).toBeGreaterThan(closed.events.indexOf(completion!))
      expect(drillCompletion).toBeGreaterThan(previousClose)
      expect(drillCompletion).toBeLessThan(currentClose)

      const events = closed.events.filter(
        (_, index) =>
          !(history === 'missing previous' && index === previousClose) &&
          !(history === 'missing current' && index === currentClose)
      )
      // Adjacent closes can stamp the incoming week. Neither neighboring interval belongs here.
      events.splice(
        previousClose,
        0,
        createOperationEvent(events.length + 99, {
          type: 'agent.training_completed',
          sourceSystem: 'agent',
          payload: {
            ...completion!.payload,
            week: 2,
            queueId: 'earlier',
            trainingName: 'Earlier course',
          },
        })
      )
      events.push(
        createOperationEvent(events.length + 100, {
          type: 'agent.training_completed',
          sourceSystem: 'agent',
          payload: { ...completion!.payload, queueId: 'later', trainingName: 'Later course' },
        })
      )
      useGameStore.setState({ game: { ...closed, events } })
      renderFrontDesk()

      const report = within(screen.getByRole('region', { name: 'Latest report' }))
      expect(report.queryByText(/Earlier course|Later course/)).toBeNull()
      if (history === 'complete') {
        const staff = within(report.getByRole('list', { name: 'Staff training completions' }))
        expect(staff.getAllByRole('listitem')).toHaveLength(1)
        expect(staff.getByText(`${agent.name} completed Analysis Lab`)).toBeVisible()
        expect(staff.getByText(`Training record ${completion!.id}`)).toBeVisible()
        expect(staff.queryByText(/skill point/)).toBeNull()
        expect(
          staff.getByRole('link', { name: `Review ${agent.name} before assigning duties` })
        ).toHaveAttribute('href', `/agents/${agent.id}`)
      } else {
        expect(report.getByText('Training history is incomplete for this week.')).toBeVisible()
        expect(report.queryByRole('list', { name: 'Staff training completions' })).toBeNull()
      }
    }
  )

  it('hands a recorded mission injury equipment loss to Equipment through reload', () => {
    const game = createStartingState()
    game.inventory.tactical_radio = 1
    const equipped = instantiateEquipmentInstance(game, 'tactical_radio', {
      location: { state: 'equipped', agentId: 'a_ava', slot: 'utility1' },
    })
    if (!equipped.ok) throw new Error(equipped.code)
    const prepared = equipped.state
    prepared.agents.a_ava.fatigue = 90
    const mission = prepared.cases['case-003']
    mission.mode = 'threshold'
    mission.weights = { combat: 1, investigation: 0, utility: 0, social: 0 }
    mission.difficulty = { combat: 999, investigation: 0, utility: 0, social: 0 }
    mission.durationWeeks = 1
    mission.weeksRemaining = 1
    mission.stage = 3
    prepared.cases = { [mission.id]: mission }
    const closed = advanceWeek(assignTeam(prepared, mission.id, 't_nightwatch'))
    expect(closed.agents.a_ava.status).toBe('injured')
    expect(closed.equipmentInstances?.[equipped.instance.instanceId]).toBeUndefined()
    expect(closed.inventory.tactical_radio ?? 0).toBe(0)
    const loss = closed.events.find((event) => event.type === 'equipment.instance_destroyed')
    if (!loss) throw new Error('Expected mission equipment loss')
    expect(loss.payload).toMatchObject({
      instanceId: equipped.instance.instanceId,
      reason: 'mission_injury',
    })
    useGameStore.setState({ game: closed })
    renderFrontDesk()
    const assertLoss = () => {
      const injuries = within(screen.getByRole('region', { name: 'Staff injuries' }))
      expect(injuries.getByText(`Tactical Radio · Record ${loss.id}`)).toBeVisible()
      expect(injuries.getByRole('link', { name: 'Review loadouts in Equipment' })).toHaveAttribute(
        'href',
        '/equipment'
      )
    }
    assertLoss()
    act(() => useGameStore.setState({ game: hydrateGame(stripGameTemplates(closed)) }))
    assertLoss()
    const inactive = advanceWeek(prepared)
    act(() => useGameStore.setState({ game: hydrateGame(stripGameTemplates(inactive)) }))
    expect(screen.queryByRole('list', { name: 'Recorded equipment losses' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Review loadouts in Equipment' })).toBeNull()
  })

  it.each([
    'missing injury',
    'wrong week',
    'manual_disposal',
    'mission_loss',
    'duplicate event',
    'duplicate instance',
    'missing marker',
    'outside window',
    'still present',
  ] as const)(
    'withholds mission injury equipment loss with %s before and after reload',
    (conflict) => {
      const game = advanceWeek(createStartingState())
      const marker = game.events.findIndex((event) => event.type === 'intel.report_generated')
      expect(marker).toBeGreaterThanOrEqual(0)
      const injury = createOperationEvent(9201, {
        type: 'agent.injured',
        sourceSystem: 'agent',
        payload: {
          week: 1,
          agentId: 'a_ava',
          agentName: game.agents.a_ava.name,
          severity: 'moderate',
        },
      })
      const loss = createOperationEvent(9202, {
        type: 'equipment.instance_destroyed',
        sourceSystem: 'agent',
        payload: {
          week: conflict === 'wrong week' ? 2 : 1,
          instanceId: 'equipment-instance-1-1',
          definitionId: 'tactical_radio',
          definitionName: 'Tactical Radio',
          condition: 'operational',
          reason:
            conflict === 'manual_disposal' || conflict === 'mission_loss'
              ? conflict
              : 'mission_injury',
        },
      })
      if (conflict === 'missing marker') game.events.splice(marker, 1)
      const index = conflict === 'outside window' ? game.events.length : marker
      game.events.splice(index, 0, ...(conflict === 'missing injury' ? [] : [injury]), loss)
      if (conflict === 'duplicate event') game.events.push(loss)
      if (conflict === 'duplicate instance') game.events.push({ ...loss, id: 'evt-009204' })
      if (conflict === 'still present') {
        game.equipmentInstances = {
          [loss.payload.instanceId]: {
            instanceId: loss.payload.instanceId,
            definitionId: 'tactical_radio',
            condition: 'operational',
            location: { state: 'stored' },
          },
        }
      }
      for (const state of [game, hydrateGame(stripGameTemplates(game))]) {
        expect(getFrontDeskHubView(state).latestReport?.staffInjuries.equipmentLosses).toEqual([])
      }
    }
  )

  function injuryEquipmentPair(game: GameState, week: number, sequence: number, agentId: string) {
    const agent = game.agents[agentId]
    return [
      createOperationEvent(sequence, {
        type: 'agent.injured',
        sourceSystem: 'agent',
        payload: { week, agentId, agentName: agent.name, severity: 'moderate' },
      }),
      createOperationEvent(sequence + 1, {
        type: 'equipment.instance_destroyed',
        sourceSystem: 'agent',
        payload: {
          week,
          instanceId: `equipment-instance-${week}-${sequence}`,
          definitionId: 'tactical_radio',
          definitionName: 'Tactical Radio',
          condition: 'operational',
          reason: 'mission_injury',
        },
      }),
    ] as const
  }

  it.each([
    'earlier',
    'later same week',
    'next week',
    'later ID first',
    'earlier ID last',
    'malformed',
    'renamed',
    'overpadded',
    'unsafe',
  ] as const)(
    'checks mission injury equipment loss against a repair recorded %s before and after reload',
    (timing) => {
      const game = advanceWeek(createStartingState())
      const marker = game.events.findIndex((event) => event.type === 'intel.report_generated')
      expect(marker).toBeGreaterThanOrEqual(0)
      const first = injuryEquipmentPair(game, 1, 9501, 'a_ava')
      const second = injuryEquipmentPair(game, 1, 9503, 'a_mina')
      const original = createOperationEvent(
        timing === 'earlier' || timing === 'earlier ID last' ? 9500 : 9505,
        {
          type: 'equipment.instance_condition_repaired',
          sourceSystem: 'agent',
          payload: {
            week: timing === 'next week' ? 2 : 1,
            instanceId: first[1].payload.instanceId,
            definitionId: 'tactical_radio',
            definitionName: 'Tactical Radio',
            previousCondition: 'damaged',
            condition: 'operational',
            reason: 'manual_condition_repair',
            repairCost: 1,
          },
        }
      )
      const invalidIds: Partial<Record<typeof timing, string>> = {
        malformed: 'evt-9.5e3',
        renamed: 'evt-009500-dup-1',
        overpadded: 'evt-0009500',
        unsafe: 'evt-9007199254740992',
      }
      const repair = { ...original, id: invalidIds[timing] ?? original.id }
      game.events.splice(marker, 0, ...first, ...second)
      if (timing === 'next week') game.events.push(repair)
      else {
        const after = timing === 'later same week' || timing === 'earlier ID last'
        game.events.splice(after ? marker + 4 : marker, 0, repair)
      }

      for (const state of [game, hydrateGame(stripGameTemplates(game))]) {
        expect(state.events.find((event) => event.id === repair.id)?.payload).toEqual(
          repair.payload
        )
        const injuries = getFrontDeskHubView(state).latestReport!.staffInjuries
        expect(injuries.equipmentLosses.map((loss) => loss.eventId)).toEqual(
          timing === 'earlier' ? [second[1].id, first[1].id] : [second[1].id]
        )
        expect(injuries.injuries).toContainEqual(
          expect.objectContaining({ agentHref: '/agents/a_ava' })
        )
      }
    }
  )

  it.each([
    'before window',
    'after window',
    'inside window',
    'conflicting copy',
    'foreign record',
    'wrong cause',
    'sequence gap',
    'malformed step',
    'unbacked suffix',
    'invalid injury',
  ] as const)(
    'checks a repeated mission injury equipment loss with %s across reload',
    (scenario) => {
      const game = advanceWeek(advanceWeek(createStartingState()))
      const close = (week: number) =>
        game.events.findIndex(
          (event) => event.type === 'intel.report_generated' && event.payload.week === week
        )
      expect(close(1)).toBeGreaterThanOrEqual(0)
      expect(close(2)).toBeGreaterThan(close(1))
      const [injury, first] = injuryEquipmentPair(game, 2, 9701, 'a_ava')
      const [, second] = injuryEquipmentPair(game, 2, 9702, 'a_ava')
      const pair = [injury, first, second]
      const histories: Record<
        typeof scenario,
        { window: OperationEvent[]; before?: OperationEvent; after?: OperationEvent }
      > = {
        'before window': { window: pair, before: { ...first } },
        'after window': { window: pair, after: { ...first } },
        'inside window': { window: [...pair, { ...first }] },
        'conflicting copy': {
          window: pair,
          after: {
            ...first,
            payload: { ...first.payload, instanceId: 'equipment-instance-2-9704' },
          },
        },
        'foreign record': { window: pair, after: { ...injury, id: first.id } },
        'wrong cause': {
          window: [
            injury,
            { ...first, payload: { ...first.payload, reason: 'mission_loss' } },
            second,
          ],
        },
        'sequence gap': { window: [injury, second] },
        'malformed step': { window: [injury, { ...first, id: 'evt-0009702' }, second] },
        'unbacked suffix': { window: [injury, { ...first, id: 'evt-009702-dup-3' }, second] },
        'invalid injury': { window: [{ ...injury, id: 'evt-0009701' }, first, second] },
      }
      const history = histories[scenario]
      if (history.before) game.events.splice(close(1), 0, history.before)
      game.events.splice(close(2), 0, ...history.window)
      if (history.after) game.events.push(history.after)
      const supported = scenario === 'before window' || scenario === 'after window'
      const hydrated = hydrateGame(stripGameTemplates(game))
      if (supported) {
        expect(game.events.filter((event) => event.id === first.id)).toHaveLength(2)
        expect(hydrated.events.some((event) => event.id.startsWith(`${first.id}-dup-`))).toBe(true)
      }
      for (const state of [game, hydrated]) {
        expect(getFrontDeskHubView(state).latestReport!.staffInjuries.equipmentLosses).toEqual(
          supported ? [{ name: 'Tactical Radio', eventId: second.id }] : []
        )
      }
    }
  )

  it.each(['before', 'after'] as const)(
    'rejects a foreign close %s a mission injury equipment loss before and after reload',
    (placement) => {
      const game = advanceWeek(advanceWeek(advanceWeek(createStartingState())))
      const close = (week: number) =>
        game.events.findIndex(
          (event) => event.type === 'intel.report_generated' && event.payload.week === week
        )
      expect(close(1)).toBeGreaterThanOrEqual(0)
      expect(close(2)).toBeGreaterThan(close(1))
      expect(close(3)).toBeGreaterThan(close(2))
      const pair = injuryEquipmentPair(game, 3, 9601, 'a_ava')
      game.events.splice(close(3), 0, ...pair)
      const valid = getFrontDeskHubView(game).latestReport!.staffInjuries
      expect(valid.equipmentLosses).toEqual([{ name: 'Tactical Radio', eventId: pair[1].id }])

      // Move the unique Week 1 close inside Week 3 without splitting the injury/loss pair.
      const [foreign] = game.events.splice(close(1), 1)
      game.events.splice(placement === 'before' ? close(3) - 2 : close(3), 0, foreign)
      for (const state of [game, hydrateGame(stripGameTemplates(game))]) {
        expect(
          state.events
            .filter((event) => event.type === 'intel.report_generated')
            .map((event) => event.payload.week)
        ).toEqual([2, 1, 3])
        const injuries = getFrontDeskHubView(state).latestReport!.staffInjuries
        expect(injuries.equipmentLosses).toEqual([])
        expect(injuries.injuries).toEqual(valid.injuries)
      }
    }
  )

  it('bounds the injury equipment preview and retains independent copies beside a disputed loss', () => {
    const game = advanceWeek(createStartingState())
    const marker = game.events.findIndex((event) => event.type === 'intel.report_generated')
    // Controlled display records for overflow. The preceding integration test exercises the producer.
    const records = Object.values(game.agents)
      .slice(0, 5)
      .map((agent, index) => injuryEquipmentPair(game, 1, 9400 + index * 2, agent.id))
    game.events.splice(marker, 0, ...records.flat())
    game.events.push({ ...records[4][1], id: 'evt-009410' })
    useGameStore.setState({ game: hydrateGame(stripGameTemplates(game)) })
    renderFrontDesk()
    const preview = within(screen.getByRole('list', { name: 'Recorded equipment losses' }))
    expect(preview.getAllByRole('listitem')).toHaveLength(3)
    expect(preview.getByText('Tactical Radio · Record evt-009407')).toBeVisible()
    expect(preview.queryByText(/evt-009409/)).toBeNull()
    expect(screen.getByText('Showing 3 of 4 losses.')).toBeVisible()
  })

  it.each(['recorded', 'quiet', 'incomplete'] as const)(
    'shows staff injuries with %s report history',
    async (history) => {
      useGameStore.setState({ game: createStartingState() })
      useGameStore.getState().advanceWeek()
      useGameStore.getState().advanceWeek()
      const closed = useGameStore.getState().game
      const agent = closed.agents.a_ava!
      const previousClose = closed.events.findIndex(
        (event) => event.type === 'intel.report_generated' && event.payload.week === 1
      )
      const currentClose = closed.events.findIndex(
        (event) => event.type === 'intel.report_generated' && event.payload.week === 2
      )
      expect(previousClose).toBeGreaterThanOrEqual(0)
      expect(currentClose).toBeGreaterThan(previousClose)

      const injury = (sequence: number, agentId: string, agentName: string, week = 2) =>
        createOperationEvent(sequence, {
          type: 'agent.injured',
          sourceSystem: 'agent',
          payload: { week, agentId, agentName, severity: 'moderate' },
        })
      const recorded = injury(9901, agent.id, agent.name)
      const events = [
        ...closed.events.slice(0, previousClose),
        injury(9902, 'earlier', 'Earlier record'),
        ...closed.events.slice(previousClose, currentClose),
        injury(9903, 'wrong-week', 'Wrong-week record', 3),
        ...(history === 'quiet'
          ? []
          : [
              recorded,
              recorded,
              injury(9904, 'archived', 'Archived agent'),
              injury(9906, 'second', 'Second injury'),
              injury(9907, 'third', 'Third injury'),
            ]),
        ...(history === 'incomplete' ? [] : closed.events.slice(currentClose)),
        injury(9905, 'later', 'Later record'),
      ]
      useGameStore.setState({ game: { ...closed, events } })
      renderFrontDesk()

      const digest = within(screen.getByRole('region', { name: 'Staff injuries' }))
      expect(digest.queryByText(/Earlier record|Wrong-week record|Later record/)).toBeNull()
      if (history === 'recorded') {
        const preview = within(digest.getByRole('list', { name: 'Recorded injuries' }))
        expect(preview.getAllByRole('listitem')).toHaveLength(3)
        expect(preview.getByText('Archived agent was injured')).toBeVisible()
        expect(preview.queryByRole('link')).toBeNull()
        const summary = digest.getByText('More recorded injuries (1)')
        expect(summary.closest('details')).not.toHaveAttribute('open')
        await userEvent.click(summary)
        expect(summary.closest('details')).toHaveAttribute('open')
        const additional = within(digest.getByRole('list', { name: 'Additional recorded injuries' }))
        expect(additional.getAllByRole('listitem')).toHaveLength(1)
        expect(
          additional.getByText(`Recorded severity: moderate · Injury record ${recorded.id}`)
        ).toBeVisible()
        expect(
          additional.getByRole('link', { name: `Check current readiness for ${agent.name}` })
        ).toHaveAttribute('href', `/agents/${agent.id}`)
        expect(preview.getAllByText('Current roster record unavailable.')).toHaveLength(3)
      } else {
        expect(digest.queryByRole('list')).toBeNull()
        expect(
          digest.getByText(
            history === 'quiet'
              ? 'No staff injuries recorded for this week.'
              : 'Staff injury history is unavailable for this week.'
          )
        ).toBeVisible()
      }
    }
  )

  it.each(['bounded', 'quiet', 'incomplete'] as const)(
    'shows coaching assignments with %s report history',
    (history) => {
      useGameStore.setState({ game: createStartingState() })
      const store = useGameStore.getState()
      store.advanceWeek()
      store.advanceWeek()
      const closed = useGameStore.getState().game
      const currentClose = closed.events.findIndex(
        (event) => event.type === 'intel.report_generated' && event.payload.week === 2
      )
      expect(currentClose).toBeGreaterThan(0)

      const coachingRecord = (sequence: number, staffId: string, agentName: string) =>
        createOperationEvent(closed.events.length + sequence, {
          type: 'agent.instructor_assigned',
          sourceSystem: 'agent',
          payload: {
            week: 2,
            staffId,
            instructorName: staffId,
            agentId: 'trainee',
            agentName,
            instructorSpecialty: 'investigation',
            bonus: 1,
          },
        })

      const newest = coachingRecord(6, 'Coach One', 'Latest trainee')
      const events = [
        coachingRecord(1, 'Earlier coach', 'Earlier trainee'),
        ...closed.events.slice(0, currentClose),
        ...(history === 'quiet'
          ? []
          : [
              coachingRecord(2, 'Coach One', 'Previous trainee'),
              coachingRecord(3, 'Coach Two', 'Second trainee'),
              coachingRecord(4, 'Coach Three', 'Third trainee'),
              coachingRecord(5, 'Coach Four', 'Fourth trainee'),
              newest,
            ]),
        ...closed.events.slice(currentClose),
        coachingRecord(7, 'Later coach', 'Later trainee'),
      ].filter(
        (event) =>
          history !== 'incomplete' ||
          event.type !== 'intel.report_generated' ||
          event.payload.week !== 1
      )
      useGameStore.setState({ game: { ...closed, events } })
      renderFrontDesk()

      const digest = within(screen.getByRole('region', { name: 'Coaching assignments' }))
      expect(
        digest.queryByText(/Earlier trainee|Later trainee|Previous trainee|Second trainee/)
      ).toBeNull()
      if (history === 'bounded') {
        expect(digest.getAllByRole('listitem')).toHaveLength(3)
        expect(digest.getByText('Coach One was assigned to coach Latest trainee')).toBeVisible()
        expect(digest.getByText(`Coaching record ${newest.id}`)).toBeVisible()
        expect(digest.getByText('Showing 3 of 4 instructors assigned this week.')).toBeVisible()
        expect(
          digest.getByRole('link', { name: 'Check current coaching assignments' })
        ).toHaveAttribute('href', '/training-division?advanced=1')
      } else {
        expect(digest.queryByRole('list')).toBeNull()
        expect(
          digest.getByText(
            history === 'quiet'
              ? 'No coaching assignments recorded for this week.'
              : 'Coaching assignment history is incomplete for this week.'
          )
        ).toBeVisible()
      }
    }
  )

  it.each([true, false])(
    'shows a drill completed during close with prior history available (%s)',
    (hasPriorClose) => {
      const game = createStartingState()
      const team = Object.values(game.teams).find((entry) => entry.name === 'Night Watch')!
      useGameStore.setState({ game })
      useGameStore.getState().queueTeamTraining(team.id, 'coordination-drill')
      useGameStore.getState().advanceWeek()
      useGameStore.getState().advanceWeek()
      const closed = useGameStore.getState().game
      const trainingEvents = closed.events
        .filter((event) => event.type === 'agent.relationship_changed')
        .filter((event) => event.payload.reason === 'training')
      expect(trainingEvents.length).toBeGreaterThan(0)
      expect(trainingEvents.every((event) => event.payload.week === closed.week)).toBe(true)

      if (!hasPriorClose) {
        useGameStore.setState({
          game: {
            ...closed,
            events: closed.events.filter(
              (event) =>
                event.type !== 'intel.report_generated' || event.payload.week !== closed.week - 2
            ),
          },
        })
      }
      renderFrontDesk()
      const report = within(screen.getByRole('region', { name: 'Latest report' }))
      expect(report.getByRole('link', { name: `Week ${closed.week - 1}` })).toBeVisible()
      const digest = within(report.getByRole('list', { name: 'Relationship changes' }))
      const row = digest.getAllByText(/· training · Record /)[0]!
      expect(trainingEvents.some((event) => row.textContent?.endsWith(event.id))).toBe(true)
      expect(Boolean(report.queryByText('Earlier relationship history is incomplete.'))).toBe(
        !hasPriorClose
      )
    }
  )

  it.each([
    [true, 'No qualifying staff relationship changes recorded for this week.'],
    [false, 'Relationship comparison unavailable for this week.'],
  ])('distinguishes a quiet close from missing event history (%s)', (hasHistory, copy) => {
    useGameStore.setState({ game: createStartingState() })
    useGameStore.getState().advanceWeek()
    const game = useGameStore.getState().game
    useGameStore.setState({
      game: {
        ...game,
        events: hasHistory
          ? game.events.filter((event) => event.type !== 'agent.relationship_changed')
          : [],
      },
    })
    renderFrontDesk()
    expect(
      within(screen.getByRole('region', { name: 'Latest report' })).getByText(copy)
    ).toBeVisible()
    expect(screen.queryByRole('list', { name: 'Relationship changes' })).toBeNull()
  })

  it.each([
    [1, /Since the previous report: Time left/],
    [0, /Still unresolved\. No reported change/],
    [null, /Earlier report comparison unavailable/],
  ])(
    'carries a live case forward with deadline comparison %s',
    async (deadlineChange, copy) => {
      const starting = createStartingState()
      useGameStore.setState({ game: starting })
      useGameStore.getState().advanceWeek()
      const afterClose = useGameStore.getState().game
      const report = afterClose.reports[0]!
      const openCase = Object.values(afterClose.cases).find((entry) => entry.status === 'open')!
      const closed = report.caseSnapshots?.[openCase.id]
      if (!closed) throw new Error('Expected the production report to include the open case.')
      const previous = {
        ...closed,
        deadlineRemaining: closed.deadlineRemaining + (deadlineChange ?? 0),
        revealExplanation: 'Hidden historical intel',
      }
      const archived = { ...closed, caseId: 'historical-only', title: 'Historical-only case' }
      useGameStore.setState({
        game: {
          ...afterClose,
          week: report.week + 2,
          cases: { [openCase.id]: openCase },
          reports: [
            {
              ...report,
              caseSnapshots: { [openCase.id]: { ...previous, stage: closed.stage + 2 } },
            },
            {
              ...report,
              caseSnapshots: deadlineChange === null ? undefined : { [openCase.id]: previous },
            },
            {
              ...report,
              week: report.week + 1,
              newCases: [],
              caseSnapshots: { [openCase.id]: closed, [archived.caseId]: archived },
            },
          ],
        },
      })
      renderFrontDesk()
      const carryover = within(screen.getByRole('list', { name: 'Unresolved cases' }))
      expect(carryover.getByText(copy)).toBeVisible()
      expect(carryover.queryByText(/Stage \d+ →/)).toBeNull()
      expect(carryover.queryByText(/Historical-only case|Hidden historical intel/)).toBeNull()
      carryover.getByRole('link', { name: `Review triage: ${openCase.title}` }).focus()
      await userEvent.keyboard('{Enter}')
      const detail = screen.getByRole('region', { name: `Case triage detail: ${openCase.title}` })
      expect(detail).toBeVisible()
      expect(detail).toHaveFocus()
    }
  )

  it('shows the recorded deadline cost even when the stage and time left stay the same', () => {
    useGameStore.setState({ game: createStartingState() })
    for (let week = 1; week <= 3; week++) useGameStore.getState().advanceWeek()
    const game = useGameStore.getState().game
    const report = game.reports[2]!
    const id = 'case-002'
    const snapshot = report.caseSnapshots![id]!
    const previous = game.reports[1]!.caseSnapshots![id]!
    expect(snapshot.stage).toBe(previous.stage)
    expect(snapshot.deadlineRemaining).toBe(previous.deadlineRemaining)
    expect(snapshot.rewardBreakdown?.fundingDelta).toBeLessThan(0)
    renderFrontDesk()
    const row = within(screen.getByRole('list', { name: 'Unresolved cases' }))
      .getByRole('link', { name: `Review triage: ${game.cases[id]!.title}` })
      .closest('li')!
    expect(row).toHaveTextContent(
      `Deadline expired. Stage held at ${snapshot.stage}. Case funding impact: ${snapshot.rewardBreakdown!.fundingDelta}.`
    )
    expect(row).not.toHaveTextContent('No reported change')
  })

  it('does not infer expiry from a closing snapshot without the matching deadline event', () => {
    useGameStore.setState({ game: createStartingState() })
    useGameStore.getState().advanceWeek()
    const game = useGameStore.getState().game
    expect(game.reports[0]!.unresolvedTriggers).toContain('case-002')
    useGameStore.setState({
      game: { ...game, events: game.events.filter((event) => event.type !== 'case.escalated') },
    })
    renderFrontDesk()
    const carryover = within(screen.getByRole('list', { name: 'Unresolved cases' }))
    expect(carryover.queryByText(/Deadline expired/)).toBeNull()
    expect(carryover.queryByText(/Case funding impact/)).toBeNull()
  })

  it('keeps deadline evidence without substituting agency totals for missing case costs', () => {
    useGameStore.setState({ game: createStartingState() })
    useGameStore.getState().advanceWeek()
    const game = useGameStore.getState().game
    const report = game.reports[0]!
    const id = 'case-002'
    const snapshot = report.caseSnapshots![id]!
    useGameStore.setState({
      game: {
        ...game,
        reports: [
          {
            ...report,
            caseSnapshots: {
              ...report.caseSnapshots,
              [id]: { ...snapshot, rewardBreakdown: undefined },
            },
          },
        ],
      },
    })
    renderFrontDesk()
    const carryover = within(screen.getByRole('list', { name: 'Unresolved cases' }))
    expect(carryover.getByText('Deadline expired. Stage 1 → 3.')).toBeVisible()
    expect(carryover.queryByText(/Case funding impact/)).toBeNull()
  })

  it('focuses the full triage queue when opening the Cases board from Latest Report', async () => {
    const cases = Object.fromEntries(
      [1, 2, 3, 4].map((number) => {
        const id = `case-report-overflow-${number}`
        return [id, createStarterCase({ id, templateId: 'ops-001' })]
      })
    )
    useGameStore.setState({ game: { ...createStartingState(), cases } })
    useGameStore.getState().advanceWeek()
    renderFrontDesk()

    const report = within(screen.getByRole('region', { name: 'Latest report' }))
    report.getByRole('link', { name: 'Open Cases board (4 unresolved)' }).focus()
    await userEvent.keyboard('{Enter}')

    const queue = screen.getByRole('region', { name: 'Case triage queue' })
    expect(queue).toHaveFocus()
    const triageList = within(queue).getByRole('list', { name: 'Triage list' })
    expect(within(triageList).getAllByRole('listitem')).toHaveLength(4)
  })

  it.each([
    [
      2,
      1,
      'in_progress',
      1,
      7,
      'Since the previous report: Operation time remaining 2 weeks → 1 week.',
    ],
    [undefined, 1, 'in_progress', 1, 1, 'Still unresolved. No reported change'],
    [2, undefined, 'in_progress', 1, undefined, 'Still unresolved. No reported change'],
    [2, 2, 'in_progress', 1, 0, 'Still unresolved. No reported change'],
    [2, 1, 'open', 1, 1, 'Since the previous report: Open → Active.'],
    [2, 7, 'in_progress', 0, 7, 'Still unresolved. No reported change'],
  ] as const)(
    'compares operation time (%s → %s, previous status %s, latest report age %s)',
    (before, after, previousStatus, reportAge, liveWeeks, copy) => {
      useGameStore.setState({ game: createStartingState() })
      useGameStore.getState().advanceWeek()
      const game = useGameStore.getState().game
      const report = game.reports[0]!
      const snapshot = Object.values(report.caseSnapshots ?? {})[0]!
      const caseId = snapshot.caseId
      const activeCase = {
        ...game.cases[caseId]!,
        status: 'in_progress' as const,
        weeksRemaining: liveWeeks,
      }

      useGameStore.setState({
        game: {
          ...game,
          week: report.week + 1 + reportAge,
          cases: { [caseId]: activeCase },
          reports: [
            {
              ...report,
              caseSnapshots: {
                [caseId]: { ...snapshot, status: previousStatus, weeksRemaining: before },
              },
            },
            {
              ...report,
              week: report.week + 1,
              newCases: [],
              resolvedCases: [],
              caseSnapshots: {
                [caseId]: { ...snapshot, status: 'in_progress', weeksRemaining: after },
              },
            },
          ],
        },
      })

      renderFrontDesk()
      const carryover = within(screen.getByRole('list', { name: 'Unresolved cases' }))
      expect(carryover.getByText(copy, { exact: false })).toBeVisible()
      if (liveWeeks === undefined) {
        expect(carryover.queryByText(/Current operation:/)).toBeNull()
      } else {
        expect(
          carryover.getByText(
            `Active · Current operation: ${liveWeeks} ${liveWeeks === 1 ? 'week' : 'weeks'} remaining`
          )
        ).toBeVisible()
      }
      expect(carryover.queryByText(/remaining to act/)).toBeNull()
      if (!copy.includes('Operation time remaining')) {
        expect(carryover.queryByText(/Operation time remaining/)).toBeNull()
      }
    }
  )

  it('shows the honest empty state when only resolved cases remain after a report', () => {
    const starting = createStartingState()
    useGameStore.setState({ game: starting })
    useGameStore.getState().advanceWeek()
    const afterClose = useGameStore.getState().game
    const cases = Object.fromEntries(
      Object.values(afterClose.cases).map((entry) => [
        entry.id,
        { ...entry, status: 'resolved' as const },
      ])
    )
    useGameStore.setState({ game: { ...afterClose, cases } })
    renderFrontDesk()
    const latest = within(screen.getByRole('region', { name: 'Latest report' }))
    expect(latest.getByText('No unresolved cases on the Cases board.')).toBeVisible()
    expect(latest.queryByRole('list', { name: 'Unresolved cases' })).toBeNull()
  })

  it('preserves the outcome recorded by a legacy report without snapshots', () => {
    useGameStore.setState({ game: createStartingState() })
    useGameStore.getState().advanceWeek()
    const game = useGameStore.getState().game
    const openCase = Object.values(game.cases).find((entry) => entry.status === 'open')!
    useGameStore.setState({
      game: {
        ...game,
        cases: { [openCase.id]: openCase },
        reports: [
          {
            ...game.reports[0]!,
            newCases: [],
            unresolvedTriggers: [openCase.id],
            caseSnapshots: undefined,
          },
        ],
      },
    })

    renderFrontDesk()
    const carryover = within(screen.getByRole('list', { name: 'Unresolved cases' }))
    expect(
      carryover.getByText('Listed as unresolved in this report. Snapshot details unavailable.')
    ).toBeVisible()
    expect(carryover.getByRole('link', { name: `Review triage: ${openCase.title}` })).toBeVisible()
  })
  it('keeps departure notices in the feed through acknowledgement and automatic reload', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    const candidates = ['Avery Holt', 'Morgan Vale'].map((name, index) =>
      buildAgentCandidate({
        id: `cand-expiring-${index}`,
        name,
        expiryWeek: game.week,
        scoutReport: { stage: 1, projectedTier: 'B', exactKnown: false, confidence: 'low' },
      })
    )
    useGameStore.setState({ game: { ...game, candidates, recruitmentPool: candidates } })
    useGameStore.getState().advanceWeek()

    const before = useGameStore.getState().game
    const departureEvents = before.events.filter(
      (event) => event.type === 'recruitment.candidate_departed'
    )
    expect(departureEvents).toHaveLength(2)
    expect(before.operationNoticeStates).toEqual(
      Object.fromEntries(departureEvents.map((event) => [event.id, 'unread']))
    )

    const desk = renderFrontDesk()
    const showFeed = screen.getByRole('button', { name: 'Show departure notices' })
    act(() => {
      expect(dispatchInputAction('filters.next')).toBe(true)
    })
    expect(showFeed).toHaveFocus()
    act(() => {
      expect(dispatchInputAction('filters.activate')).toBe(true)
    })
    expect(screen.getByRole('button', { name: 'Hide departure notices' })).toHaveFocus()
    const visibleFeed = screen.getByRole('region', { name: 'Departure notices' })
    expect(within(visibleFeed).getAllByRole('listitem')).toHaveLength(2)
    const search = within(visibleFeed).getByRole('searchbox', { name: 'Search departure notices' })
    await user.type(search, 'Avery Holt')
    expect(search).toHaveValue('Avery Holt')
    expect(within(visibleFeed).getAllByRole('listitem')).toHaveLength(1)
    screen.getByRole('button', { name: 'Hide departure notices' }).focus()
    act(() => {
      expect(dispatchInputAction('filters.next')).toBe(true)
      expect(dispatchInputAction('filters.next')).toBe(true)
    })
    const markRead = screen.getByRole('button', { name: /mark as read: avery holt/i })
    expect(markRead).toHaveFocus()
    await user.keyboard('{Enter}')
    const acknowledge = screen.getByRole('button', { name: /acknowledge: avery holt/i })
    expect(acknowledge).toHaveFocus()
    const notice = acknowledge.closest('li')!
    expect(within(notice).getByRole('status')).toHaveTextContent(/^Read$/)

    const firstEvent = departureEvents.find(
      (event) => event.payload.candidateName === 'Avery Holt'
    )!
    act(() => useGameStore.getState().setOperationNoticeStatus(firstEvent.id, 'read'))
    expect(within(notice).getByRole('status')).toHaveTextContent(/^Read$/)
    act(() => {
      expect(dispatchInputAction('filters.activate')).toBe(true)
    })
    expect(within(notice).getByRole('status')).toHaveTextContent(/^Acknowledged$/)
    expect(acknowledge).toHaveFocus()
    expect(dispatchInputAction('filters.activate')).toBe(false)
    await user.clear(search)
    expect(screen.getByRole('button', { name: /mark as read: morgan vale/i })).toBeEnabled()
    expect(useGameStore.getState().game.events).toBe(before.events)

    const store = useGameStore.getState()
    store.setOperationNoticeStatus(firstEvent.id, 'acknowledged')
    store.setOperationNoticeStatus('missing-event', 'read')
    expect(useGameStore.getState().game).toBe(store.game)
    desk.unmount()

    await useGameStore.persist.rehydrate()
    const reloaded = useGameStore.getState().game
    expect(reloaded.operationNoticeStates).toEqual(store.game.operationNoticeStates)
    expect(
      reloaded.events.filter((event) => event.type === 'recruitment.candidate_departed')
    ).toEqual(departureEvents)
    renderFrontDesk()
    await user.click(screen.getByRole('button', { name: 'Show departure notices' }))
    expect(screen.getByRole('button', { name: /acknowledge: avery holt/i })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
    expect(screen.getByRole('button', { name: /mark as read: morgan vale/i })).toBeEnabled()
    const feed = screen.getByRole('region', { name: 'Departure notices' })
    expect(within(feed).getByRole('link', { name: /avery holt is no longer available/i })).toBeVisible()
  })

  beforeEach(() => {
    vi.restoreAllMocks()
    useGameStore.persist.clearStorage()
    useGameStore.setState({ game: createStartingState() })
  })

  it('orders imported departure notices by instant and preserves the order of ties', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    const departures = [
      { name: 'Older notice', timestamp: '2042-01-02T10:00:00+02:00' },
      { name: 'First at nine', timestamp: '2042-01-02T09:00:00Z' },
      { name: 'Second at nine', timestamp: '2042-01-02T10:00:00+01:00' },
      { name: 'Legacy notice', timestamp: 'invalid' },
    ].map(({ name, timestamp }, index) => ({
      ...createOperationEvent(index + 1, {
        type: 'recruitment.candidate_departed',
        sourceSystem: 'system',
        payload: {
          week: game.week,
          candidateId: `candidate-${index}`,
          candidateName: name,
          reason: 'unknown_departure',
        },
      }),
      timestamp,
    }))
    useGameStore.setState({ game: { ...game, events: departures } })
    await useGameStore.persist.rehydrate()
    expect(useGameStore.getState().game.events.map((event) => event.timestamp)).toEqual([
      ...departures.slice(0, 3).map((event) => event.timestamp),
      '2042-01-01T00:00:00.004Z',
    ])

    renderFrontDesk()
    await user.click(screen.getByRole('button', { name: 'Show departure notices' }))
    const feed = screen.getByRole('region', { name: 'Departure notices' })
    expect(
      within(feed)
        .getAllByRole('link')
        .map((link) => link.textContent)
    ).toEqual(
      ['First at nine', 'Second at nine', 'Older notice', 'Legacy notice'].map(
        (name) => `${name} is no longer available`
      )
    )
  })

  it('offers an optional guide during the first campaign week', async () => {
    const user = userEvent.setup()
    renderFrontDesk()

    const summary = screen.getByText('How the first week works')
    const guide = summary.closest('details')!
    const dossier = screen.getByRole('link', { name: 'Review dossier and triage' })
    expect(dossier).toBeVisible()
    expect(guide).not.toHaveAttribute('open')
    const before = useGameStore.getState().game

    await user.click(summary)
    expect(guide).toHaveAttribute('open')
    expect(within(guide).getByText(/You run the containment agency/)).toBeVisible()
    expect(within(guide).getAllByRole('listitem')).toHaveLength(9)
    expect(within(guide).getByText('Train, recover, and prepare.')).toBeVisible()
    expect(within(guide).getByText(/A stabilizing week.*A degraded week/)).toBeVisible()
    expect(dossier).toBeVisible()
    expect(useGameStore.getState().game).toBe(before)

    await user.click(screen.getByRole('button', { name: /^advance week\s*→$/i }))
    expect(useGameStore.getState().game.week).toBe(2)
    expect(summary).not.toBeInTheDocument()
  })

  it('renders the bounded operations hub sections and supports drill-ins', async () => {
    const user = userEvent.setup()
    renderFrontDesk()

    expect(screen.getByRole('region', { name: /operations hub overview/i })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /operations \/ assignments \/ queues/i })
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /current campaign state/i })).toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: /campaign profile and rules ledger/i })
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /active pressures/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /recent reports \/ events/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Needs Attention' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /teams \/ field status/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /procurement snapshot/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /agency standing/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /latest report/i })).toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: /courier network capacity opportunity/i })
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        /core loop prompt: finish triage and prep, then advance week to publish the next report\./i
      )
    ).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /weekly reports/i }))
    expect(screen.getByText(/reports home/i)).toBeInTheDocument()
  })

  it('reflects live canonical state and degrades cleanly when optional data is missing', async () => {
    renderFrontDesk()

    expect(
      screen.getByText(/no reports yet\. advance a week to begin the run\./i)
    ).toBeInTheDocument()
    expect(screen.getByText(/no recent reports or events are available yet\./i)).toBeInTheDocument()

    const next = createStartingState()
    next.trainingQueue = [
      {
        id: 'training-test',
        agentId: 'agent-001',
        agentName: 'Ava Brooks',
        trainingId: 'training-001',
        trainingName: 'Containment Drills',
        remainingWeeks: 2,
      } as never,
    ]
    next.reports = [
      {
        week: 1,
        rngStateBefore: 100,
        rngStateAfter: 101,
        newCases: [],
        progressedCases: [],
        resolvedCases: ['case-001'],
        failedCases: [],
        partialCases: [],
        unresolvedTriggers: [],
        spawnedCases: [],
        maxStage: 2,
        avgFatigue: 5,
        teamStatus: [],
        notes: [],
      },
    ]

    act(() => {
      useGameStore.setState({ game: next })
    })

    await waitFor(() => {
      expect(screen.getByText(/1 program in the academy queue\./i)).toBeInTheDocument()
      expect(screen.getByRole('link', { name: /^week 1$/i })).toBeInTheDocument()
      expect(
        screen.getByText(/1 resolved, 0 unresolved triggers, 0 spawned cases/i)
      ).toBeInTheDocument()
    })
  })

  it('hides the courier logistics opportunity card when the capacity gap is resolved', () => {
    renderFrontDesk()
    const cleared = openCourierShellFront(withPaidCourierAndFunding(createStartingState(), 12000))
    act(() => {
      useGameStore.setState({ game: cleared })
    })
    expect(
      screen.queryByRole('region', { name: /courier network capacity opportunity/i })
    ).not.toBeInTheDocument()
  })

  it('links logistics opportunity drill-ins to markets and agency routes', async () => {
    const user = userEvent.setup()
    renderFrontDesk()

    await user.click(screen.getByRole('link', { name: /review procurement backlog/i }))
    expect(screen.getByText(/markets home/i)).toBeInTheDocument()
  })

  describe('training deployment status', () => {
    function squad(game: GameState, teamId = 't_nightwatch') {
      return getFrontDeskHubView(game).teamStatus.find((team) => team.teamId === teamId)!
    }

    it('replaces Ready when one trainee blocks an otherwise idle team', () => {
      const initial = createStartingState()
      expect(squad(initial).statusLabel).toBe('Ready')
      const queued = queueTraining(initial, 'a_ava', 'combat-drills')
      const preview = previewCaseOutcome(queued.teams.t_nightwatch, queued.cases['case-002'], queued)
      expect(preview.blockedReason).toBe('training')
      const refused = assignTeam(queued, 'case-002', 't_nightwatch')
      expect(refused.cases['case-002'].assignedTeamIds).not.toContain('t_nightwatch')
      expect(squad(queued)).toMatchObject({
        statusLabel: 'In training',
        summary: 'Training blocks deployment. Review the Academy queue or choose another team.',
      })
    })

    it('keeps the block after reload until the last individual course is cancelled', () => {
      const first = queueTraining(createStartingState(), 'a_ava', 'combat-drills')
      const both = queueTraining(first, 'a_kellan', 'combat-drills')
      const restored = hydrateGame(JSON.parse(JSON.stringify(stripGameTemplates(both))))
      expect(squad(restored).statusLabel).toBe('In training')
      expect(squad(restored, 't_greentape').statusLabel).toBe('Ready')
      const remaining = cancelTraining(restored, 'a_ava')
      expect(squad(remaining).statusLabel).toBe('In training')
      const cleared = cancelTraining(remaining, 'a_kellan')
      expect(squad(cleared).statusLabel).toBe('Ready')
      const assigned = assignTeam(cleared, 'case-002', 't_nightwatch')
      expect(assigned.cases['case-002'].assignedTeamIds).toContain('t_nightwatch')
    })

    it('shows the drill restriction on the participating team and clears it on group cancel', () => {
      const drill = queueTeamTraining(createStartingState(), 't_nightwatch', 'coordination-drill')
      const restored = hydrateGame(JSON.parse(JSON.stringify(stripGameTemplates(drill))))
      expect(squad(restored).statusLabel).toBe('In training')
      expect(squad(restored, 't_greentape').statusLabel).toBe('Ready')
      expect(squad(cancelTraining(restored, 'a_mina')).statusLabel).toBe('Ready')
    })

    it('follows the assignment through both weekly ticks of Close-Quarters Drills', () => {
      const queued = queueTraining(createStartingState(), 'a_ava', 'combat-drills')
      const ongoing = advanceWeek(queued)
      expect(squad(ongoing).statusLabel).toBe('In training')
      const completed = advanceWeek(ongoing)
      expect(completed.trainingQueue).toHaveLength(0)
      expect(completed.agents.a_ava.assignment?.state).toBe('idle')
      expect(squad(completed).statusLabel).toBe('Ready')
    })

    it('keeps readiness unchanged for unaffordable training and a refused deployed start', () => {
      const initial = createStartingState()
      const refused = queueTraining({ ...initial, funding: 0 }, 'a_ava', 'combat-drills')
      expect(refused.trainingQueue).toHaveLength(0)
      expect(squad(refused)).toEqual(squad(initial))
      const deployed = assignTeam(initial, 'case-002', 't_nightwatch')
      expect(squad(deployed).statusLabel).toBe('Deploying')
      expect(squad(queueTraining(deployed, 'a_ava', 'combat-drills'))).toEqual(squad(deployed))
    })

    it('preserves recovery and overstretched status even with a training assignment', () => {
      const initial = createStartingState()
      const deployed = assignTeam(initial, 'case-002', 't_nightwatch')
      const queued = queueTraining(initial, 'a_ava', 'combat-drills')
      // Controlled conflicting assignment to check field-status precedence.
      const agents = Object.fromEntries(
        Object.entries(queued.agents).map(([id, agent]) => [id, { ...agent, fatigue: 60 }])
      )
      expect(squad({ ...queued, agents }).statusLabel).toBe('Recovering')
      expect(squad({ ...deployed, agents }).statusLabel).toBe('Overstretched')
    })
  })

  describe('training program count', () => {
    function trainingCard(game: GameState) {
      return getFrontDeskHubView(game).queueCards.find((card) => card.id === 'training')!
    }

    it('counts one Night Watch drill across four assignments through reload and cancellation', () => {
      const queued = queueTeamTraining(createStartingState(), 't_nightwatch', 'coordination-drill')
      expect(queued.trainingQueue).toHaveLength(4)
      const restored = hydrateGame(JSON.parse(JSON.stringify(stripGameTemplates(queued))))
      for (const game of [queued, restored]) {
        const card = trainingCard(game)
        expect(card.summary).toBe('1 program in the academy queue.')
        expect(card.countLabel).toBe('4 participants')
        expect(card.details).toHaveLength(3)
        expect(card.details.every((row) => row.includes('Coordination Drill'))).toBe(true)
        expect(card.actionLabel).toBe('Open academy')
        const cancelled = cancelTraining(game, 'a_mina')
        expect(cancelled.trainingQueue).toHaveLength(0)
        expect(trainingCard(cancelled).countLabel).toBe('Idle')
      }
    })

    it('counts one participant when hydration retains two programs for the same agent', () => {
      const restored = hydrateGame({
        ...stripGameTemplates(createStartingState()),
        trainingQueue: ['combat-drills', 'analysis-lab'].map((trainingId) => ({
          id: 'training-dup',
          agentId: 'a_ava',
          scope: 'agent',
          trainingId,
          durationWeeks: 2,
          remainingWeeks: 2,
        })),
      })
      expect(restored.trainingQueue.map((entry) => entry.agentId)).toEqual(['a_ava', 'a_ava'])
      expect(new Set(restored.trainingQueue.map((entry) => entry.id)).size).toBe(2)
      const card = trainingCard(restored)
      expect(card.summary).toBe('2 programs in the academy queue.')
      expect(card.countLabel).toBe('1 participant')
    })
    it('counts identical individual courses separately and keeps a refused drill out', () => {
      const first = queueTraining(createStartingState(), 'a_ava', 'combat-drills')
      const second = queueTraining(first, 'a_kellan', 'combat-drills')
      const third = queueTraining(second, 'a_mina', 'combat-drills')
      const refused = queueTeamTraining(third, 't_nightwatch', 'coordination-drill')
      expect(refused.trainingQueue).toHaveLength(3)
      expect(trainingCard(refused).summary).toBe('3 programs in the academy queue.')
      expect(trainingCard(refused).countLabel).toBe('3 participants')
    })

    it('keeps the individual course when a partial team drill is cancelled', () => {
      const single = queueTraining(createStartingState(), 'a_ava', 'combat-drills')
      const mixed = queueTeamTraining(single, 't_nightwatch', 'coordination-drill')
      expect(mixed.trainingQueue).toHaveLength(4)
      expect(trainingCard(mixed).summary).toBe('2 programs in the academy queue.')
      expect(trainingCard(mixed).countLabel).toBe('4 participants')
      const restored = hydrateGame(JSON.parse(JSON.stringify(stripGameTemplates(mixed))))
      expect(trainingCard(restored)).toMatchObject({
        summary: '2 programs in the academy queue.',
        countLabel: '4 participants',
      })
      const remaining = cancelTraining(mixed, 'a_mina')
      expect(remaining.trainingQueue).toEqual(single.trainingQueue)
      expect(trainingCard(remaining)).toMatchObject({
        summary: '1 program in the academy queue.',
        countLabel: '1 participant',
      })
    })
  })
  describe('scouting deadline', () => {
    function scoutedPool() {
      const game = createStartingState()
      const candidates = generateCandidates({
        ...buildRecruitmentGenerationState(game),
        rngState: 65,
      })
      expect(candidates.map(({ expiryWeek }) => expiryWeek)).toEqual([4, 5, 5, 3])
      // Controlled Week 3 intake. Only ordinary scouting writes the reports.
      return candidates.reduce<GameState>(
        (state, candidate) => scoutCandidate(state, candidate.id),
        { ...game, week: 3, candidates }
      )
    }

    function recon(game: GameState) {
      return getFrontDeskHubView(game).queueCards.find((card) => card.id === 'recon')!
    }

    function reload(game: GameState) {
      return hydrateGame(JSON.parse(JSON.stringify(stripGameTemplates(game))))
    }

    describe('imported scouting window', () => {
      function offeredLead(opensWeek = 3, closesWeek = 3, expiryWeek = 5) {
        const game = scoutedPool()
        const candidate = game.candidates[1]!
        candidate.availabilityWindow = { opensWeek, closesWeek }
        candidate.expiryWeek = expiryWeek
        return { ...game, candidates: [candidate], recruitmentPool: [candidate] }
      }

      for (const [path, read] of [
        ['live', (game: GameState) => game],
        ['imported', (game: GameState) => parseRunExport(serializeRunExport(game))],
        ['reloaded', (game: GameState) => reload(parseRunExport(serializeRunExport(game)))],
      ] as const) {
        it.each([
          [3, 3, 5],
          [4, 5, 5],
          [7, 7, 7],
        ])(
          `counts a scoutable lead with window %i–%i and expiry %i without false urgency (${path})`,
          (opensWeek, closesWeek, expiryWeek) => {
            const game = read(offeredLead(opensWeek, closesWeek, expiryWeek))
            const candidate = game.candidates[0]!
            expect(game.week).toBe(3)
            expect(candidate).toMatchObject({
              expiryWeek,
              availabilityWindow: { opensWeek, closesWeek },
              hireStatus: 'available',
              scoutReport: { stage: 1 },
            })
            expect(getRecruitmentCandidateViews(game)).toMatchObject([
              { canScout: true, expiryWeek, scoutActionLabel: 'Follow-up scout' },
            ])
            expect(scoutCandidate(game, candidate.id).candidates[0]?.scoutReport?.stage).toBe(2)
            const card = recon(game)
            expect(card.countLabel).toBe('1 lead')
            expect(card.details).toEqual([expect.stringContaining(`${candidate.name}: projected`)])
            expect(card.details[0]).not.toContain('expires this week')
          }
        )
      }
      it.each([
        [0, 5],
        [3.5, 5],
        [5, 4],
        [4, 6],
        [4, Number.MAX_SAFE_INTEGER + 1],
      ])('rejects malformed or contradictory live window %s to %s', (opensWeek, closesWeek) => {
        expect(recon(offeredLead(opensWeek, closesWeek)).countLabel).toBe('Queue clear')
      })

      it('keeps a reserved lead with the same imported dates unavailable', () => {
        const game = offeredLead()
        game.candidates[0]!.hireStatus = 'reserved'
        const imported = parseRunExport(serializeRunExport(game))
        expect(assessCandidateScouting(imported, imported.candidates[0]!.id)).toMatchObject({
          canScout: false,
          reason: 'candidate_unavailable',
        })
        expect(recon(imported).countLabel).toBe('Queue clear')
      })
    })

    for (const [path, read] of [
      ['live', (game: GameState) => game],
      ['reloaded', reload],
    ] as const) {
      it(`retires both same-name scouting leads in place at close (${path})`, async () => {
        const pool = scoutedPool()
        const second = pool.candidates[1]!
        const fourth = pool.candidates[3]!
        expect(second.id).not.toBe(fourth.id)
        second.name = fourth.name
        second.expiryWeek = 3
        second.availabilityWindow = { opensWeek: 1, closesWeek: 3 }
        const game = read(pool)
        expect(game.candidates[1]?.scoutReport).toEqual(game.candidates[3]?.scoutReport)
        expect(game.candidates[3]?.scoutReport).toMatchObject({
          stage: 1,
          projectedTier: 'B',
          confidence: 'medium',
        })
        const user = userEvent.setup()
        useGameStore.setState({ game })
        renderFrontDesk()
        const card = within(
          screen.getByRole('heading', { name: 'Recon / scouting' }).closest('article')!
        )
        expect(card.getByText('4 leads')).toBeVisible()
        const rows = card.getAllByRole('listitem')
        expect(rows).toHaveLength(3)
        expect(rows[0]).toHaveTextContent('Taylor Morrow: expires this week')
        expect(rows[1]).toHaveTextContent('Taylor Morrow: expires this week')
        expect(rows[0]).toHaveTextContent(/\(Lead 1 of 2\)$/)
        expect(rows[1]).toHaveTextContent(/\(Lead 2 of 2\)$/)
        expect(rows[2]).toHaveTextContent('Eden Mercer: projected')
        expect(rows[2]).not.toHaveTextContent('Lead ')

        act(() => useGameStore.getState().advanceWeek())
        const closed = useGameStore.getState().game
        expect(closed.week).toBe(4)
        expect(
          closed.events
            .filter((e) => e.type === 'recruitment.candidate_departed')
            .map((e) => e.payload.candidateId)
        ).toEqual([second.id, fourth.id])
        expect(card.getByText('2 leads')).toBeVisible()
        expect(card.queryAllByText(/Taylor Morrow/)).toHaveLength(0)
        const retained = card.getAllByRole('listitem')
        expect(retained).toHaveLength(2)
        expect(retained[0]).toHaveTextContent('Eden Mercer: expires this week')
        expect(retained[1]).toHaveTextContent('Milo Mercer: projected')
        card.getByRole('link', { name: 'Open recruitment' }).focus()
        await user.keyboard('{Enter}')
        expect(screen.getByText('Recruitment home')).toBeVisible()
      })

      it(`counts four leads and surfaces the one that actually departs at close (${path})`, () => {
        const game = read(scoutedPool())
        const ids = game.candidates.map((c) => c.id)
        expect(ids.every((id) => assessCandidateScouting(game, id).canScout)).toBe(true)
        const card = recon(game)
        expect(card.countLabel).toBe('4 leads')
        expect(card.summary).toContain('4 candidate leads')
        expect(card.details).toEqual([
          expect.stringMatching(/^Taylor Morrow: expires this week \/ projected/),
          expect.stringMatching(/^Eden Mercer: projected/),
          expect.stringMatching(/^Morgan Morrow: projected/),
        ])
        expect(game.candidates.map((c) => c.id)).toEqual(ids)

        const closed = advanceWeek(game)
        expect(closed.week).toBe(4)
        expect(
          closed.events
            .filter((e) => e.type === 'recruitment.candidate_departed')
            .map((e) => e.payload)
        ).toEqual([
          expect.objectContaining({ week: 3, candidateId: ids[3], candidateName: 'Taylor Morrow' }),
        ])
        expect(recon(closed).countLabel).toBe('3 leads')
        expect(recon(closed).details[0]).toContain('Eden Mercer: expires this week')
        expect(recon(closed).details.join(' ')).not.toContain('Taylor Morrow')
      })

      it(`uses effective expiry after Intel Surge, not the earlier window (${path})`, () => {
        const game = scoutedPool()
        const extended = applyIntelSurgeToCandidates(game.candidates.slice(3))
        expect(extended[0]?.expiryWeek).toBe(4)
        const card = recon(read({ ...game, candidates: extended }))
        expect(card.countLabel).toBe('1 lead')
        expect(card.details[0]).toContain('Taylor Morrow: projected')
        expect(card.details[0]).not.toContain('expires this week')
      })

      it(`keeps refined intel until exact confirmation (${path})`, () => {
        const game = scoutedPool()
        const id = game.candidates[3]!.id
        const refined = scoutCandidate(game, id)
        expect(recon(read(refined)).details[0]).toContain(
          'Taylor Morrow: expires this week / refined'
        )
        const confirmed = scoutCandidate(refined, id)
        expect(confirmed.candidates[3]?.scoutReport?.exactKnown).toBe(true)
        expect(recon(read(confirmed)).countLabel).toBe('3 leads')
        expect(recon(read(confirmed)).details.join(' ')).not.toContain('Taylor Morrow')
      })

      it.each([
        ['reserved', { hireStatus: 'reserved' }],
        ['expired', { hireStatus: 'expired' }],
        ['lost', { funnelStage: 'lost' }],
        ['hired', { funnelStage: 'hired' }],
        ['unscouted', { scoutReport: undefined }],
        [
          'invalid stage',
          { scoutReport: { stage: 0, projectedTier: 'B', confidence: 'low', exactKnown: false } },
        ],
        [
          'disputed tier',
          {
            scoutReport: {
              stage: 1,
              projectedTier: 'B',
              confidence: 'low',
              exactKnown: false,
              confirmedTier: 'S',
            },
          },
        ],
        [
          'reserved with a future window',
          {
            hireStatus: 'reserved',
            availabilityWindow: { opensWeek: 4, closesWeek: 5 },
            expiryWeek: 5,
          },
        ],
      ] as const)(`excludes %s and retains independent leads (${path})`, (_, patch) => {
        const game = scoutedPool()
        Object.assign(game.candidates[3]!, patch)
        const card = recon(read(game))
        expect(card.countLabel).toBe('3 leads')
        expect(card.details.join(' ')).not.toMatch(/Taylor Morrow|expires this week/)
      })

      it(`does not promote a missing deadline defaulted to this week (${path})`, () => {
        const game = scoutedPool()
        const candidate = game.candidates[3]!
        Object.assign(candidate, { expiryWeek: undefined, availabilityWindow: undefined })
        const card = recon(read({ ...game, candidates: [candidate] }))
        expect(card.details.join(' ')).not.toContain('expires this week')
      })
    }

    it('withholds disputed identities and malformed deadlines without promoting another lead', () => {
      const game = scoutedPool()
      const last = game.candidates[3]!
      for (const expiryWeek of [2, 3.5, Number.NaN, Number.POSITIVE_INFINITY]) {
        expect(recon({ ...game, candidates: [{ ...last, expiryWeek }] }).countLabel).toBe(
          'Queue clear'
        )
      }
      const duplicated = recon({ ...game, candidates: [...game.candidates, { ...last }] })
      expect(duplicated.countLabel).toBe('3 leads')
      expect(duplicated.details.join(' ')).not.toContain('Taylor Morrow')
    })

    it('keeps a stable order within the last week and the existing keyboard handoff', async () => {
      const game = scoutedPool()
      const earlier = game.candidates[0]!
      earlier.expiryWeek = 3
      earlier.availabilityWindow = { opensWeek: 1, closesWeek: 3 }
      useGameStore.setState({ game })
      const user = userEvent.setup()
      renderFrontDesk()
      const card = within(
        screen.getByRole('heading', { name: 'Recon / scouting' }).closest('article')!
      )
      const rows = card.getAllByRole('listitem')
      expect(rows).toHaveLength(3)
      expect(rows[0]).toHaveTextContent('Eden Mercer: expires this week')
      expect(rows[1]).toHaveTextContent('Taylor Morrow: expires this week')
      expect(rows[2]).toHaveTextContent('Morgan Morrow: projected')
      const link = card.getByRole('link', { name: 'Open recruitment' })
      expect(link).toHaveAttribute('href', '/recruitment')
      link.focus()
      await user.keyboard('{Enter}')
      expect(screen.getByText('Recruitment home')).toBeVisible()
    })
  })

  describe('fabrication timing', () => {
    const medkits = 'Fabrication estimate for Emergency Medkits: 1 week.'
    const seals = 'Fabrication estimate for Ward Seals: 1 week.'
    const unavailable = 'Fabrication timing unavailable. Review active orders.'

    function orders(...ids: string[]) {
      const game = ids.reduce(queueFabrication, createStartingState())
      expect(game.productionQueue.map((order) => order.recipeId)).toEqual(ids)
      return game
    }

    function reload(game: GameState) {
      return hydrateGame(JSON.parse(JSON.stringify(stripGameTemplates(game))))
    }

    function expectTiming(game: GameState, expected: string) {
      const before = structuredClone(game.productionQueue)
      const view = getFrontDeskHubView(game)
      const queue = view.queueCards.find((card) => card.id === 'procurement')!
      expect(queue.details).toContain(expected)
      expect(view.procurementSnapshot.details).toContain(expected)
      expect(view.procurementPressureOpportunity?.details).toContain(expected)
      expect(view.procurementSnapshot.secondaryHref).toBe('/fabrication')
      expect(view.procurementPressureOpportunity?.secondaryHref).toBe('/fabrication')
      expect(game.productionQueue).toEqual(before)
      return queue.details
    }

    it.each([
      ['ward-seals', 'med-kits'],
      ['med-kits', 'ward-seals'],
    ])('tracks actual stock and remaining work for %s then %s', (first, second) => {
      const game = orders(first, second)
      expectTiming(game, medkits)
      const loaded = reload(game)
      expect(expectTiming(loaded, medkits)).toEqual([
        medkits,
        'Fabrication estimate for Ward Seals: 2 weeks, subject to inventory space.',
      ])
      expect(loaded.inventory).toMatchObject({ medkits: 0, ward_seals: 0 })
      const closed = advanceWeek(loaded)
      expect(closed.inventory).toMatchObject({ medkits: 1, ward_seals: 0 })
      expectTiming(closed, seals)
      expectTiming(reload(closed), seals)
      const finished = advanceWeek(closed)
      expect(finished.inventory.ward_seals).toBe(2)
      expect(finished.productionQueue).toEqual([])
    })

    it('bounds after sorting and identifies tied orders after the first close', () => {
      const game = orders('ward-seals', 'signal-jammers', 'med-kits')
      expect(expectTiming(game, medkits)).toEqual([
        medkits,
        'Fabrication estimate for Ward Seals: 2 weeks (2 orders tied), subject to inventory space.',
      ])
      const closed = reload(advanceWeek(game))
      expect(closed.inventory.medkits).toBe(1)
      const tied = 'Fabrication estimate for Ward Seals: 1 week (2 orders tied).'
      expect(expectTiming(closed, tied)).toEqual([
        tied,
        'Fabrication estimate for Signal Jammers: 1 week (2 orders tied).',
      ])
    })

    it('keeps the supplier handoff and queue cap alongside the earliest estimate', () => {
      const game = orders('ward-seals', 'signal-jammers', 'med-kits')
      const backlog = withProcurementBacklog(withProcurementBacklog({ ...game, week: 2 }, 1), 2)
      expect(expectTiming(backlog, medkits)).toEqual([
        expect.stringContaining('supplier handoff pending from week 1'),
        expect.stringContaining('supplier handoff pending from week 2'),
        medkits,
      ])
    })

    it('omits forecasts before queueing and after simultaneous completion', () => {
      const game = orders('med-kits', 'combat-stims')
      expectTiming(game, 'Fabrication estimate for Emergency Medkits: 1 week (2 orders tied).')
      const closed = advanceWeek(game)
      expect(closed.productionQueue).toEqual([])
      for (const quiet of [createStartingState(), reload(closed)]) {
        const view = getFrontDeskHubView(quiet)
        expect(view.queueCards.find((card) => card.id === 'procurement')!.details).toEqual([])
        expect(view.procurementSnapshot.details.join(' ')).not.toMatch(/fabrication/i)
        expect(view.procurementPressureOpportunity?.details.join(' ') ?? '').not.toMatch(
          /fabrication/i
        )
      }
    })

    it.each([0, -1, 0.5])(
      'withholds timing for %s remaining weeks before and after loading',
      (remainingWeeks) => {
        const game = orders('med-kits')
        game.productionQueue[0]!.remainingWeeks = remainingWeeks
        expectTiming(game, unavailable)
        expectTiming(reload(game), unavailable)
      }
    )

    it.each([Number.NaN, Number.POSITIVE_INFINITY, 3])(
      'uses only the current normalized countdown after loading %s',
      (remainingWeeks) => {
        const game = orders('ward-seals')
        game.productionQueue[0]!.remainingWeeks = remainingWeeks
        expectTiming(game, unavailable)
        const restored = reload(game)
        expect(restored.productionQueue[0]!.remainingWeeks).toBe(2)
        expectTiming(
          restored,
          'Fabrication estimate for Ward Seals: 2 weeks, subject to inventory space.'
        )
      }
    )

    it('does not rank a missing countdown or contradictory output', () => {
      const game = orders('med-kits')
      Reflect.deleteProperty(game.productionQueue[0]!, 'remainingWeeks')
      expectTiming(game, unavailable)
      expectTiming(reload(game), medkits)
      const disputed = orders('med-kits')
      disputed.productionQueue[0]!.outputItemId = 'ward_seals'
      expectTiming(disputed, unavailable)
      expect(reload(disputed).productionQueue).toEqual([])
    })

    it('qualifies independent estimates when a shorter order has an unsafe ID', () => {
      const game = orders('med-kits', 'ward-seals')
      game.productionQueue[0]!.id = '__proto__'
      expect(
        expectTiming(
          game,
          'Fabrication estimate for Ward Seals: 2 weeks, subject to inventory space. Other timing unavailable.'
        )
      ).toHaveLength(1)
      expect(advanceWeek(game).inventory.medkits).toBe(0)
      const restored = reload(game)
      expect(restored.productionQueue[0]!.id).not.toBe('__proto__')
      expectTiming(restored, medkits)
    })

    it('withholds duplicate IDs until the loader assigns distinct IDs', () => {
      const game = orders('med-kits', 'ward-seals')
      game.productionQueue[1]!.id = game.productionQueue[0]!.id
      expectTiming(game, unavailable)
      const restored = reload(game)
      expect(restored.productionQueue[1]!.id).not.toBe(restored.productionQueue[0]!.id)
      expectTiming(restored, medkits)
    })

    it('withholds a conflicting completed lot until the loader disambiguates it', () => {
      const game = orders('ward-seals', 'med-kits')
      const id = game.productionQueue[1]!.id
      const closed = advanceWeek(game)
      closed.productionQueue[0]!.id = id
      expectTiming(closed, unavailable)
      expect(advanceWeek(closed).inventory.ward_seals).toBe(0)
      const restored = reload(closed)
      expect(restored.productionQueue[0]!.id).not.toBe(id)
      expectTiming(restored, seals)
      expect(advanceWeek(restored).inventory.ward_seals).toBe(2)
    })

    it.each([1, 2])(
      'shares %i free Medkits slot(s) in queue order across a real close and reload',
      (space) => {
        const game = orders('med-kits', 'med-kits')
        game.inventory.medkits = Number.MAX_SAFE_INTEGER - space
        const ids = game.productionQueue.map((order) => order.id)
        expect(new Set(ids).size).toBe(2)

        for (const state of [game, reload(game)]) {
          const stock = state.inventory.medkits
          expect(stock).toBe(Number.MAX_SAFE_INTEGER - space)
          const expected =
            space === 1
              ? medkits + ' Other timing unavailable.'
              : 'Fabrication estimate for Emergency Medkits: 1 week (2 orders tied).'
          expect(expectTiming(state, expected)).toEqual([expected])
          expect(state.inventory.medkits).toBe(stock)

          const closed = advanceWeek(state)
          expect(closed.inventory.medkits).toBe(Number.MAX_SAFE_INTEGER)
          expect(
            closed.events
              .filter((event) => event.type === 'production.queue_completed')
              .map((event) => event.payload.queueId)
          ).toEqual(ids.slice(0, space))
          expect(
            closed.productionQueue.map(({ id, remainingWeeks }) => [id, remainingWeeks])
          ).toEqual(space === 1 ? [[ids[1], 1]] : [])
          if (space === 1) expectTiming(reload(closed), unavailable)
        }
      }
    )

    it('preserves an independent same-week output when one Medkits order must wait', () => {
      const game = orders('med-kits', 'med-kits', 'combat-stims')
      game.inventory.medkits = Number.MAX_SAFE_INTEGER - 1
      for (const state of [game, reload(game)]) {
        const tied =
          'Fabrication estimate for Emergency Medkits: 1 week (2 orders tied). Other timing unavailable.'
        expect(expectTiming(state, tied)).toEqual([
          tied,
          'Fabrication estimate for Combat Stims: 1 week (2 orders tied).',
        ])
        const closed = advanceWeek(state)
        expect(closed.inventory.combat_stims).toBe(state.inventory.combat_stims! + 1)
        expect(closed.productionQueue.map((order) => order.id)).toEqual([
          state.productionQueue[1]!.id,
        ])
      }
    })

    it('keeps later timing conditional without carrying stock across different closes', () => {
      const game = queueFabrication(advanceWeek(orders('ward-seals')), 'ward-seals')
      expect(game.productionQueue.map((order) => order.remainingWeeks)).toEqual([1, 2])
      game.inventory.ward_seals = Number.MAX_SAFE_INTEGER - 2
      for (const state of [game, reload(game)]) {
        expect(expectTiming(state, seals)).toEqual([
          seals,
          'Fabrication estimate for Ward Seals: 2 weeks, subject to inventory space.',
        ])
        const closed = advanceWeek(state)
        expect(closed.inventory.ward_seals).toBe(Number.MAX_SAFE_INTEGER)
        expectTiming(closed, unavailable)
      }
    })

    it('does not charge capacity for an earlier unsafe ID or conflicting lot', () => {
      const game = orders('med-kits', 'med-kits', 'med-kits')
      game.inventory.medkits = Number.MAX_SAFE_INTEGER - 1
      const closed = advanceWeek(orders('combat-stims'))
      const [lot] = Object.values(closed.fabricatedEquipmentLots!)
      game.week = closed.week
      game.fabricatedEquipmentLots = closed.fabricatedEquipmentLots!
      game.productionQueue[0]!.id = lot!.queueId
      game.productionQueue[1]!.id = '__proto__'
      const eligibleId = game.productionQueue[2]!.id
      expectTiming(game, medkits + ' Other timing unavailable.')
      const next = advanceWeek(game)
      expect(next.fabricatedEquipmentLots?.[eligibleId]?.itemId).toBe('medkits')
      expect(next.productionQueue.map((order) => order.id)).toEqual([lot!.queueId, '__proto__'])
    })

    function expectNoMedkitsForecast(state: GameState, expected: string) {
      expect(expectTiming(state, expected)).toEqual([expected])
      const view = getFrontDeskHubView(state)
      for (const details of [
        view.procurementSnapshot.details,
        view.procurementPressureOpportunity!.details,
      ]) {
        expect(details.join(' ')).not.toMatch(/Medkits|orders tied/)
      }
    }

    it.each([0, -1, 0.5])(
      'accounts for a retained %s-week batch without forecasting it or the two deferred orders',
      (remainingWeeks) => {
        const game = orders('med-kits', 'med-kits', 'med-kits')
        Object.assign(game.productionQueue[0]!, { remainingWeeks, outputQuantity: 2 })
        game.inventory.medkits = Number.MAX_SAFE_INTEGER - 2
        const ids = game.productionQueue.map((entry) => entry.id)
        const loaded = reload(game)
        expect(loaded.productionQueue[0]).toMatchObject({ remainingWeeks: 0, outputQuantity: 2 })

        for (const state of [game, loaded]) {
          expectNoMedkitsForecast(state, unavailable)
          const closed = advanceWeek(state)
          expect(closed.inventory.medkits).toBe(Number.MAX_SAFE_INTEGER)
          expect(
            closed.events
              .filter((event) => event.type === 'production.queue_completed')
              .map((event) => event.payload.queueId)
          ).toEqual([ids[0]])
          expect(
            closed.productionQueue.map(({ id, remainingWeeks }) => [id, remainingWeeks])
          ).toEqual([
            [ids[1], 1],
            [ids[2], 1],
          ])
          expectNoMedkitsForecast(reload(closed), unavailable)
        }
      }
    )

    it('keeps the independent output visible when an untimed batch fills Medkits stock', () => {
      const game = orders('med-kits', 'med-kits', 'combat-stims')
      game.productionQueue[0]!.remainingWeeks = 0
      game.inventory.medkits = Number.MAX_SAFE_INTEGER - 1
      const ids = game.productionQueue.map((entry) => entry.id)
      for (const state of [game, reload(game)]) {
        expectNoMedkitsForecast(
          state,
          'Fabrication estimate for Combat Stims: 1 week. Other timing unavailable.'
        )
        const closed = advanceWeek(state)
        expect(
          closed.events
            .filter((event) => event.type === 'production.queue_completed')
            .map((event) => event.payload.queueId)
        ).toEqual([ids[0], ids[2]])
        expect(closed.productionQueue.map((entry) => entry.id)).toEqual([ids[1]])
      }
    })

    it('does not reserve space for a due batch that cannot fit ahead of smaller orders', () => {
      const game = orders('med-kits', 'med-kits', 'med-kits')
      Object.assign(game.productionQueue[0]!, { remainingWeeks: 0, outputQuantity: 3 })
      game.inventory.medkits = Number.MAX_SAFE_INTEGER - 2
      for (const state of [game, reload(game)]) {
        expectTiming(
          state,
          'Fabrication estimate for Emergency Medkits: 1 week (2 orders tied). Other timing unavailable.'
        )
        const closed = advanceWeek(state)
        expect(closed.inventory.medkits).toBe(Number.MAX_SAFE_INTEGER)
        expect(closed.productionQueue.map((entry) => entry.id)).toEqual([
          game.productionQueue[0]!.id,
        ])
      }
    })

    it.each(['remainingWeeks', 'outputQuantity'])(
      'withholds later same-output estimates when an earlier %s is missing until the loader normalizes it',
      (field) => {
        const game = orders('med-kits', 'med-kits')
        Reflect.deleteProperty(game.productionQueue[0]!, field)
        expectNoMedkitsForecast(game, unavailable)
        const loaded = reload(game)
        expect(loaded.productionQueue[0]).toMatchObject({ remainingWeeks: 1, outputQuantity: 1 })
        expectTiming(loaded, 'Fabrication estimate for Emergency Medkits: 1 week (2 orders tied).')
        expect(advanceWeek(loaded).productionQueue).toEqual([])
      }
    )

    it('keeps the fabrication action when inventory cannot receive the output', () => {
      const game = orders('med-kits')
      game.inventory.medkits = Number.MAX_SAFE_INTEGER
      expectTiming(game, unavailable)
      expectTiming(reload(game), unavailable)
      expect(advanceWeek(game).productionQueue).toHaveLength(1)
    })

    it('opens fabrication by keyboard from the current estimate after reload', async () => {
      const user = userEvent.setup()
      const game = reload(orders('ward-seals', 'med-kits'))
      act(() => {
        useGameStore.setState({ game })
      })
      renderFrontDesk()
      expect(screen.getAllByText(medkits)).toHaveLength(3)
      const snapshot = screen.getByRole('region', { name: 'Procurement snapshot' })
      const action = within(snapshot).getByRole('link', { name: 'Open fabrication' })
      action.focus()
      await user.keyboard('{Enter}')
      expect(screen.getByText('Fabrication home')).toBeInTheDocument()
    })
  })

  it('renders procurement pressure opportunity and links to markets', async () => {
    const user = userEvent.setup()
    const game = withProcurementBacklog({ ...createStartingState(), week: 99 }, 1)
    act(() => {
      useGameStore.setState({ game })
    })
    renderFrontDesk()

    const opportunity = screen.getByRole('region', { name: /procurement pressure opportunity/i })
    expect(
      within(opportunity).getByText(/procurement backlog needs attention/i)
    ).toBeInTheDocument()
    expect(within(opportunity).getByText(/stale backlog/i)).toBeInTheDocument()

    await user.click(within(opportunity).getByRole('link', { name: /open procurement/i }))
    expect(screen.getByText(/markets home/i)).toBeInTheDocument()
  })

  it('opens real starting-campaign triage and lets the Cases command defer the dossier', async () => {
    const user = userEvent.setup()
    const dossier = selectAgencyEstablishmentFirstDossier(useGameStore.getState().game)!
    renderFrontDesk()

    const attention = screen.getByRole('region', { name: 'Needs Attention' })
    expect(within(attention).getByRole('heading', { name: dossier.title })).toBeInTheDocument()
    expect(within(attention).getByText(dossier.routingExplanation.summary)).toBeInTheDocument()
    await user.click(within(attention).getByRole('link', { name: 'Review dossier and triage' }))
    const triage = screen.getByRole('region', { name: `Case triage detail: ${dossier.title}` })
    expect(
      useGameStore.getState().game.missionRouting?.missions[dossier.caseId]?.routingState
    ).not.toBe('deferred')
    await user.click(
      within(triage).getByRole('button', { name: MISSION_TRIAGE_DISPOSITION_LABELS.defer })
    )
    expect(
      useGameStore.getState().game.missionRouting?.missions[dossier.caseId]?.routingState
    ).toBe('deferred')
  })

  it('preserves the quiet state when there is no dossier or readiness exception', () => {
    useGameStore.setState({ game: { ...createStartingState(), cases: {}, teams: {} } })
    renderFrontDesk()

    const attention = within(screen.getByRole('region', { name: 'Needs Attention' }))
    expect(attention.queryByRole('link', { name: 'Review dossier and triage' })).toBeNull()
    expect(attention.getByText(/No anomalous dossier is available/i)).toBeInTheDocument()
    expect(attention.queryByRole('region', { name: 'Staffing readiness opportunity' })).toBeNull()
    expect(
      attention.getByText('No immediate intervention items are currently escalated.')
    ).toBeInTheDocument()
  })

  it('keeps the fifth deferred mission visible in Needs Attention and the readiness queue', async () => {
    const user = userEvent.setup()
    useGameStore.getState().advanceWeek()
    useGameStore.getState().setMissionTriageDisposition('case-003', 'defer')
    renderFrontDesk()

    const opportunity = within(
      screen.getByRole('region', { name: 'Staffing readiness opportunity' })
    )
    expect(opportunity.getByText(/Deferred: Eclipse Ritual at the Riverfront/)).toBeVisible()
    expect(
      opportunity.getByText(/1 hard-blocked team pairing, 1 blocked or deferred mission/)
    ).toBeVisible()
    const queues = within(screen.getByRole('region', { name: 'Operations queues' }))
    expect(queues.getByText(/1 blocked team pairing, 1 mission routing issue/)).toBeVisible()

    opportunity.getByRole('link', { name: 'Open teams' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.getByText('Teams home')).toBeInTheDocument()
  })

  it('opens the deferred mission by keyboard and leaves clearing to Cases', async () => {
    const user = userEvent.setup()
    useGameStore.getState().advanceWeek()
    useGameStore.getState().setMissionTriageDisposition('case-003', 'defer')
    renderFrontDesk()
    const before = useGameStore.getState().game.missionRouting?.missions['case-003']
    expect(before?.playerDisposition).toBe('defer')

    const title = 'Eclipse Ritual at the Riverfront'
    const card = within(screen.getByRole('region', { name: 'Staffing readiness opportunity' }))
    const link = card.getByRole('link', { name: `Review deferral: ${title}` })
    expect(link).toHaveAttribute('href', '/cases?case=case-003')
    link.focus()
    await user.keyboard('{Enter}')
    const triage = screen.getByRole('region', { name: `Case triage detail: ${title}` })
    expect(triage).toHaveFocus()
    expect(useGameStore.getState().game.missionRouting?.missions['case-003']).toBe(before)

    const clear = within(triage).getByRole('button', { name: 'Clear disposition' })
    clear.focus()
    await user.keyboard('{Enter}')
    expect(clear).not.toBeInTheDocument()
    const mission = useGameStore.getState().game.missionRouting?.missions['case-003']
    expect(mission?.playerDisposition).toBeUndefined()
    expect(mission?.routingState).toBe('blocked')
  })

  it('renders staffing readiness inside Needs Attention and links to teams', async () => {
    const user = userEvent.setup()
    const game = withLostAgents(createStartingState(), 2)
    act(() => {
      useGameStore.setState({ game })
    })
    renderFrontDesk()

    const attention = screen.getByRole('region', { name: 'Needs Attention' })
    const opportunity = within(attention).getByRole('region', {
      name: 'Staffing readiness opportunity',
    })
    expect(
      within(opportunity).getByText(/staffing gap is pressuring readiness/i)
    ).toBeInTheDocument()
    expect(within(opportunity).getByText(/2 staffing gaps/i)).toBeInTheDocument()
    expect(within(opportunity).queryByRole('link', { name: /review deferral/i })).toBeNull()

    await user.click(within(opportunity).getByRole('link', { name: /open teams/i }))
    expect(screen.getByText(/teams home/i)).toBeInTheDocument()
  })

  it('renders tag-conflict value-stream opportunity when region-tag conflict signals are present', () => {
    const game = withTagConflictRegionCases(createStartingState())
    act(() => {
      useGameStore.setState({ game })
    })
    renderFrontDesk()

    const opportunity = screen.getByRole('region', { name: /tag conflict value stream opportunity/i })
    expect(within(opportunity).getByText(/town-tag conflict lead requires routing/i)).toBeInTheDocument()
    expect(within(opportunity).getByText(/^value stream:/i)).toBeInTheDocument()
    expect(within(opportunity).getByRole('link', { name: /open cases/i })).toBeInTheDocument()
    expect(within(opportunity).getByRole('link', { name: /open report/i })).toBeInTheDocument()
  })

  it('hides tag-conflict value-stream opportunity when no shared region-tag conflict exists', () => {
    renderFrontDesk()
    expect(
      screen.queryByRole('region', { name: /tag conflict value stream opportunity/i })
    ).not.toBeInTheDocument()
  })

  it('ranks the highest-priority region conflict when multiple regions qualify', () => {
    const game = withRankedMultiRegionTagConflictCases(createStartingState())
    const card = buildTagConflictValueStreamOpportunityCard(game)

    expect(card).not.toBeNull()
    expect(card?.summary).toContain('district:beta-ward')
    expect(card?.tone).toBe('danger')
    expect(card?.conflictLabel).toMatch(/authority vs criminal/i)
  })

  it('breaks equal region conflict scores with a stable region-tag tie-break', () => {
    const game = withTiedTagConflictRegionCases(createStartingState())
    const card = buildTagConflictValueStreamOpportunityCard(game)

    expect(card).not.toBeNull()
    expect(card?.summary).toContain('district:alpha-ward')
  })

  it('renders the ranked tag-conflict region on the Front Desk surface', () => {
    const game = withRankedMultiRegionTagConflictCases(createStartingState())
    act(() => {
      useGameStore.setState({ game })
    })
    renderFrontDesk()

    const opportunity = screen.getByRole('region', { name: /tag conflict value stream opportunity/i })
    expect(within(opportunity).getByText(/district:beta-ward carries a deterministic/i)).toBeInTheDocument()
  })

  it('renders hub opportunity and rumor leads when hub simulation output is present', async () => {
    const user = userEvent.setup()
    const game = withRankedHubFactionSignals(createStartingState())
    act(() => {
      useGameStore.setState({ game })
    })
    renderFrontDesk()

    const opportunity = screen.getByRole('region', { name: /hub simulation opportunity lead/i })
    expect(within(opportunity).getByText(/% confidence/i)).toBeInTheDocument()
    expect(within(opportunity).getByText(/access: blocked/i)).toBeInTheDocument()

    const rumor = screen.getByRole('region', { name: /hub simulation rumor lead/i })
    expect(within(rumor).getByText(/% confidence/i)).toBeInTheDocument()

    await user.click(within(opportunity).getByRole('link', { name: /open factions/i }))
    expect(screen.getByText(/factions home/i)).toBeInTheDocument()
  })

  it('hides hub opportunity lead when hub simulation returns no opportunities', () => {
    vi.spyOn(hubState, 'generateHubState').mockReturnValue({
      districtKey: 'central_hub',
      factionPresence: {},
      opportunities: [],
      rumors: [
        {
          id: 'rumor-test',
          label: 'Test rumor',
          detail: 'Rumor detail',
          confidence: 0.5,
        },
      ],
    })

    renderFrontDesk()
    expect(
      screen.queryByRole('region', { name: /hub simulation opportunity lead/i })
    ).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: /hub simulation rumor lead/i })).toBeInTheDocument()
  })

  it('hides hub rumor lead when hub simulation returns no rumors', () => {
    vi.spyOn(hubState, 'generateHubState').mockReturnValue({
      districtKey: 'central_hub',
      factionPresence: {},
      opportunities: [
        {
          id: 'opportunity-test',
          label: 'Test opportunity',
          detail: 'Opportunity detail',
          factionId: 'oversight',
          confidence: 0.8,
        },
      ],
      rumors: [],
    })

    renderFrontDesk()
    expect(screen.getByRole('region', { name: /hub simulation opportunity lead/i })).toBeInTheDocument()
    expect(
      screen.queryByRole('region', { name: /hub simulation rumor lead/i })
    ).not.toBeInTheDocument()
  })

  it('renders strategic action budget opportunity when support pool is constrained', async () => {
    const user = userEvent.setup()
    const game = withConstrainedActionBudget(createStartingState())
    const card = buildStrategicActionBudgetOpportunityCard(game)

    expect(card).not.toBeNull()
    expect(card?.pressureLaneLabel).toBe('Exploration')

    act(() => {
      useGameStore.setState({ game })
    })
    renderFrontDesk()

    const opportunity = screen.getByRole('region', { name: /strategic action budget opportunity/i })
    expect(within(opportunity).getByText(/strategic action budget is constrained/i)).toBeInTheDocument()
    expect(within(opportunity).getByText(/lead lane: exploration/i)).toBeInTheDocument()
    expect(within(opportunity).getByText(/support pool 1/i)).toBeInTheDocument()

    await user.click(within(opportunity).getByRole('link', { name: /open agency/i }))
    expect(screen.getByText(/agency home/i)).toBeInTheDocument()
  })

  it('hides strategic action budget opportunity when support pool covers deployments', () => {
    renderFrontDesk()
    expect(
      screen.queryByRole('region', { name: /strategic action budget opportunity/i })
    ).not.toBeInTheDocument()
    expect(buildStrategicActionBudgetOpportunityCard(createStartingState())).toBeNull()
  })

  it('keeps procurement opportunity behavior unchanged when action budget card is present', () => {
    const game = withProcurementBacklog(withConstrainedActionBudget(createStartingState()), 1)
    act(() => {
      useGameStore.setState({ game })
    })
    renderFrontDesk()

    expect(screen.getByRole('region', { name: /strategic action budget opportunity/i })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /procurement pressure opportunity/i })).toBeInTheDocument()
  })

  it('logs the selected front-desk routes once per route signature', async () => {
    const { rerender } = renderFrontDesk()

    await waitFor(() => {
      const entries = useGameStore.getState().game.runtimeState?.ui.debug.eventLog ?? []
      expect(entries.some((entry) => entry.type === 'route.selected')).toBe(true)
    })

    const initialRouteLogCount = (
      useGameStore.getState().game.runtimeState?.ui.debug.eventLog ?? []
    ).filter((entry) => entry.type === 'route.selected').length

    rerender(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<FrontDeskPage />} />
        </Routes>
      </MemoryRouter>
    )

    await waitFor(() => {
      const entries = useGameStore.getState().game.runtimeState?.ui.debug.eventLog ?? []
      expect(entries.filter((entry) => entry.type === 'route.selected')).toHaveLength(
        initialRouteLogCount
      )
    })
  })

  it('renders human-readable tone chip labels in recent operational events', async () => {
    const game = createStartingState()
    game.events = [
      {
        id: 'event-resolved',
        schemaVersion: 1,
        type: 'case.resolved',
        sourceSystem: 'incident',
        timestamp: '2026-01-01T00:00:00.000Z',
        payload: {
          week: 1,
          caseId: 'case-001',
          caseTitle: 'Resolved Case',
          mode: 'threshold',
          kind: 'case',
          stage: 2,
          teamIds: [],
        },
      } as OperationEvent<'case.resolved'>,
      {
        id: 'event-failed',
        schemaVersion: 1,
        type: 'case.failed',
        sourceSystem: 'incident',
        timestamp: '2026-01-01T00:00:01.000Z',
        payload: {
          week: 1,
          caseId: 'case-002',
          caseTitle: 'Failed Case',
          mode: 'threshold',
          kind: 'case',
          fromStage: 2,
          toStage: 3,
          teamIds: [],
        },
      } as OperationEvent<'case.failed'>,
    ]

    act(() => {
      useGameStore.setState({ game })
    })

    renderFrontDesk()

    const recentSection = screen.getByRole('region', { name: /recent reports and events/i })
    expect(within(recentSection).getByText('Success')).toBeInTheDocument()
    expect(within(recentSection).getByText('Alert')).toBeInTheDocument()
  })
})
