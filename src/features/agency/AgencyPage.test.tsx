import '../../test/setup'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { createStartingState } from '../../data/startingState'
import { useGameStore } from '../../app/store/gameStore'
import { hydrateGame, stripGameTemplates } from '../../app/store/runTransfer'
import { advanceWeek } from '../../domain/sim/advanceWeek'
import { previewCaseOutcome } from '../../domain/sim/resolve'
import { cancelTraining, queueTraining } from '../../domain/sim/training'
import { formatOutcomeCountSummary } from '../../domain/reportNotes'
import { buildAgencyOverview, formatCadenceSummary } from '../../domain/strategicState'
import AgencyPage from './AgencyPage'

function makeMinimalGameState(overrides = {}) {
  return {
    ...createStartingState(),
    cases: {},
    reports: [],
    events: [], // Needed for buildFactionStandingMap
    ...overrides,
  }
}

function renderAgencyPage() {
  return render(
    <MemoryRouter initialEntries={['/agency']}>
      <AgencyPage />
    </MemoryRouter>
  )
}

beforeEach(() => {
  useGameStore.persist.clearStorage()
  useGameStore.setState({ game: createStartingState() })
})

describe('AgencyPage escalation/pressure cadence surfacing', () => {
  it('shows correct cadence for empty state', () => {
    const overview = buildAgencyOverview(makeMinimalGameState())
    const lines = formatCadenceSummary(overview)
    expect(lines[0]).toMatch(/Pressure: 0/)
    expect(lines[1]).toMatch(/Major incidents: 0/)
    expect(lines[2]).toMatch(/Unresolved momentum: 0/)
    expect(lines[4]).toMatch(/Extra checks: None/)
  })

  it('shows extra checks for urgent escalations', () => {
    const game = makeMinimalGameState({
      cases: {
        c1: {
          id: 'c1',
          title: 'Test Case',
          kind: 'case',
          mode: 'threshold',
          status: 'active',
          stage: 2,
          deadlineRemaining: 1,
          assignedTeamIds: [],
          tags: [],
          raid: undefined,
          onFail: { stageDelta: 1, spawnCount: { min: 0, max: 0 }, spawnTemplateIds: [] },
          onUnresolved: { stageDelta: 1, spawnCount: { min: 0, max: 0 }, spawnTemplateIds: [] },
          difficulty: { combat: 1, investigation: 1, utility: 1, social: 1 },
          weights: { combat: 1, investigation: 1, utility: 1, social: 1 },
          requiredTags: [],
          preferredTags: [],
          durationWeeks: 2,
          weeksRemaining: 2,
          deadlineWeeks: 2,
        },
      },
    })
    const overview = buildAgencyOverview(game)
    const lines = formatCadenceSummary(overview)
    expect(lines[4]).toMatch(/Extra checks: Test Case/)
  })
})

describe('Agency team readiness', () => {
  const clear = 'Teams: 2 total / 2 ready / 0 deployed'
  const blocked = 'Teams: 2 total / 1 ready / 1 blocked by training / 0 deployed'

  it('counts the squad once until its last trainee cancels, without changing stability', () => {
    const first = queueTraining(createStartingState(), 'a_ava', 'combat-drills')
    const both = queueTraining(first, 'a_kellan', 'combat-drills')
    const loaded = hydrateGame(JSON.parse(JSON.stringify(stripGameTemplates(both))))
    expect(loaded.trainingQueue).toHaveLength(2)
    const { teams, stability } = buildAgencyOverview(loaded).summary
    expect(teams.ready).toBe(2)
    useGameStore.setState({ game: loaded })
    const page = renderAgencyPage()
    expect(screen.getByText(blocked)).toBeInTheDocument()
    expect(screen.getByText(/^Stability split:/)).toHaveTextContent(
      `readiness ${stability.readiness},`
    )
    expect(buildAgencyOverview(loaded).summary.stability).toEqual(stability)
    page.unmount()

    const remaining = cancelTraining(loaded, 'a_ava')
    const team = remaining.teams.t_nightwatch
    expect(previewCaseOutcome(team, remaining.cases['case-002'], remaining).blockedReason).toBe(
      'training'
    )
    useGameStore.setState({ game: remaining })
    const partial = renderAgencyPage()
    expect(screen.getByText(blocked)).toBeInTheDocument()
    partial.unmount()

    useGameStore.setState({ game: cancelTraining(remaining, 'a_kellan') })
    renderAgencyPage()
    expect(screen.getByText(clear)).toBeInTheDocument()
  })

  it('clears the restriction on completion', () => {
    const ongoing = advanceWeek(queueTraining(createStartingState(), 'a_ava', 'combat-drills'))
    useGameStore.setState({ game: ongoing })
    const page = renderAgencyPage()
    expect(screen.getByText(blocked)).toBeInTheDocument()
    page.unmount()

    const completed = advanceWeek(ongoing)
    expect(completed.agents.a_ava.assignment?.state).toBe('idle')
    useGameStore.setState({ game: completed })
    renderAgencyPage()
    expect(screen.getByText(clear)).toBeInTheDocument()
  })

  it('does not deduct a rejected request', () => {
    const refused = queueTraining({ ...createStartingState(), funding: 0 }, 'a_ava', 'combat-drills')
    expect(refused.trainingQueue).toHaveLength(0)
    useGameStore.setState({ game: refused })
    renderAgencyPage()
    expect(screen.getByText(clear)).toBeInTheDocument()
  })

  it.each(['deployed', 'resolving', 'recovering'] as const)(
    'does not deduct a %s squad twice',
    (state) => {
      const game = queueTraining(createStartingState(), 'a_ava', 'combat-drills')
      game.teams.t_nightwatch.status = { state }
      useGameStore.setState({ game })
      renderAgencyPage()
      const deployed = state === 'recovering' ? 0 : 1
      expect(screen.getByText(`Teams: 2 total / 1 ready / ${deployed} deployed`)).toBeInTheDocument()
    }
  )
})

describe('AgencyPage', () => {
  it('purchases a package and refreshes funding/budget without repairing debt', () => {
    useGameStore.setState({
      game: {
        ...makeMinimalGameState(),
        funding: 200,
        facilityMaintenanceState: { maintenanceDebt: 18, lastProcessedWeek: 0 },
        facilityMaintenanceRecoveryResources: undefined,
      },
    })
    renderAgencyPage()
    const purchase = screen.getByRole('button', { name: 'Buy maintenance package' })
    expect(purchase).toBeEnabled()
    expect(purchase).toHaveAccessibleDescription(
      'Buy one maintenance package. Recovery requires a separate order.'
    )
    expect(
      screen.getByText(
        /Maintenance package: 10 hours \/ 6 parts · Price: 100 funding · Available funding: 200/
      )
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Order facility recovery' })).toBeDisabled()
    fireEvent.click(purchase)
    expect(screen.getByText('Recovery budget: 10 hours / 6 parts')).toBeInTheDocument()
    expect(screen.getByText(/Available funding: 100/)).toBeInTheDocument()
    expect(screen.getByText(/Maintenance debt: 18/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Order facility recovery' })).toBeEnabled()
    fireEvent.click(purchase)
    expect(screen.getByText('Recovery budget: 20 hours / 12 parts')).toBeInTheDocument()
    expect(screen.getByText(/Available funding: 0/)).toBeInTheDocument()
    expect(purchase).toBeDisabled()
    expect(purchase).toHaveAccessibleDescription('Insufficient funding for a maintenance package.')
  })

  it.each(['insufficient', 'malformed', 'overflow'])(
    'explains a blocked package purchase: %s',
    (scenario) => {
      const game = makeMinimalGameState()
      if (scenario === 'insufficient') game.funding = 99
      else
        game.facilityMaintenanceRecoveryResources = {
          maintenanceHours: scenario === 'overflow' ? Number.MAX_SAFE_INTEGER : -1,
          partsReserve: 0,
        }
      useGameStore.setState({ game })
      renderAgencyPage()
      const purchase = screen.getByRole('button', { name: 'Buy maintenance package' })
      expect(purchase).toBeDisabled()
      expect(purchase).toHaveAccessibleDescription(
        scenario === 'insufficient'
          ? 'Insufficient funding for a maintenance package.'
          : 'Purchase unavailable: funding or maintenance budget is invalid, or the budget would overflow.'
      )
    }
  )

  it('orders facility recovery and refreshes debt, budget, and eligibility', () => {
    useGameStore.setState({
      game: {
        ...makeMinimalGameState(),
        facilityMaintenanceState: { maintenanceDebt: 18, lastProcessedWeek: 0 },
      },
    })
    renderAgencyPage()
    const order = screen.getByRole('button', { name: 'Order facility recovery' })
    expect(order).toBeEnabled()
    expect(screen.getByText('Recovery cost: 10 hours / 6 parts')).toBeInTheDocument()
    fireEvent.click(order)
    expect(screen.getByText('Recovery budget: 0 hours / 0 parts')).toBeInTheDocument()
    expect(screen.getByText(/Maintenance debt: 0/)).toBeInTheDocument()
    expect(screen.getByText('No facility recovery is required.')).toBeInTheDocument()
    expect(order).toBeDisabled()
  })

  it.each(['missing', 'insufficient', 'not_required', 'malformed'])(
    'explains blocked recovery: %s',
    (scenario) => {
      const game = makeMinimalGameState()
      if (scenario !== 'missing')
        game.facilityMaintenanceState = {
          maintenanceDebt: scenario === 'not_required' ? 7 : scenario === 'malformed' ? -1 : 30,
          lastProcessedWeek: 0,
        }
      useGameStore.setState({ game })
      renderAgencyPage()
      const order = screen.getByRole('button', { name: 'Order facility recovery' })
      expect(order).toBeDisabled()
      expect(order).toHaveAccessibleDescription(
        scenario === 'insufficient'
          ? 'Insufficient maintenance hours or parts for facility recovery.'
          : scenario === 'not_required'
            ? 'No facility recovery is required.'
            : 'Recovery unavailable: maintenance state or recovery budget is missing or invalid.'
      )
    }
  )

  it('Agency surface can create → assign → locate a breach-origin recovery', () => {
    useGameStore.setState({ game: { ...makeMinimalGameState(), week: 6 } })
    renderAgencyPage()

    const start = screen.getByRole('button', { name: 'Start breach-origin recovery' })
    expect(start).toBeEnabled()
    expect(
      screen.getByText(/Coordinate verified recontainment for an already-escaped subject/)
    ).toBeInTheDocument()
    fireEvent.click(start)

    expect(screen.getByText('rec-agency-breach-w6')).toBeInTheDocument()
    expect(screen.getByText(/Stage escape_reported/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Assign recovery response' }))
    expect(screen.getByText(/Stage recovery_assigned/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm subject located' }))
    expect(screen.getByText(/Stage subject_located/)).toBeInTheDocument()
    expect(
      useGameStore.getState().game.facilityBreachOriginRecoveries?.['rec-agency-breach-w6']?.stage
    ).toBe('subject_located')
  })

  it('renders the agency strategic overview and recommendation sections', () => {
    renderAgencyPage()

    expect(screen.getByRole('heading', { name: /agency command/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /command posture/i })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /academy and logistics posture/i })
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /strategic threat picture/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /academy recommendations/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /external faction actors/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /latest operations summary/i })).toBeInTheDocument()
    expect(screen.getByText(/containment protocol/i)).toBeInTheDocument()
  })

  it('renders institutional legitimacy and operational cover as separate posture metrics', () => {
    const game = createStartingState()
    game.legitimacy = {
      sanctionLevel: 'sanctioned',
      operationalCoverLevel: 'deniable',
    }
    useGameStore.setState({ game })

    renderAgencyPage()

    expect(screen.getByText('Institutional legitimacy')).toBeInTheDocument()
    expect(screen.getByText('Operational cover')).toBeInTheDocument()
    expect(
      screen.getByText('Institutional legitimacy: sanctioned; operational cover: deniable.')
    ).toBeInTheDocument()
  })

  it('renders the canonical outcome-band summary from the shared report formatter', () => {
    const game = createStartingState()
    game.reports = [
      {
        week: 3,
        rngStateBefore: 301,
        rngStateAfter: 302,
        newCases: [],
        progressedCases: [],
        resolvedCases: ['case-001'],
        failedCases: ['case-002'],
        partialCases: ['case-003'],
        unresolvedTriggers: ['case-004'],
        spawnedCases: [],
        maxStage: 3,
        avgFatigue: 10,
        teamStatus: [],
        notes: [],
      },
    ]

    useGameStore.setState({ game })
    renderAgencyPage()

    expect(
      screen.getByText(
        `Outcomes: ${formatOutcomeCountSummary(buildAgencyOverview(game).summary.report)}`
      )
    ).toBeInTheDocument()
  })
})
