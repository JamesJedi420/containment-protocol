import '../../test/setup'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router'
import { trainingCatalog } from '../../data/training'
import { assignTeam } from '../../domain/sim/assign'
import { createStartingState } from '../../data/startingState'
import { useGameStore } from '../../app/store/gameStore'
import { previewCaseOutcome } from '../../domain/sim/resolve'
import { cancelTraining, queueTraining } from '../../domain/sim/training'
import TeamsPage from './TeamsPage'
import { beforeEach, it, expect } from 'vitest'

function LocationProbe() {
  const location = useLocation()

  return <output data-testid="location-search">{location.search}</output>
}

function HistoryNavControls() {
  const navigate = useNavigate()

  return (
    <div>
      <button type="button" onClick={() => navigate(-1)}>
        Go back
      </button>
      <button type="button" onClick={() => navigate(1)}>
        Go forward
      </button>
    </div>
  )
}

function renderTeamsPage(route = '/teams') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <Routes>
        <Route
          path="/teams"
          element={
            <>
              <LocationProbe />
              <HistoryNavControls />
              <TeamsPage />
            </>
          }
        />
        <Route
          path="/teams/:teamId"
          element={
            <>
              <LocationProbe />
              <HistoryNavControls />
              <div data-testid="team-detail-page">Team detail placeholder</div>
            </>
          }
        />
      </Routes>
    </MemoryRouter>
  )
}

beforeEach(() => {
  useGameStore.persist.clearStorage()
  useGameStore.setState({ game: createStartingState() })
})

it('sanitizes invalid query params locally and falls back to defaults', async () => {
  renderTeamsPage('/teams?q=watch&assignment=bogus&fatigue=broken&sort=broken')

  await waitFor(() => {
    expect(screen.getByTestId('location-search')).toHaveTextContent('?q=watch')
  })

  expect(screen.getByLabelText('Search')).toHaveValue('watch')
  expect(screen.getByLabelText('Assignment')).toHaveValue('all')
  expect(screen.getByLabelText('Fatigue')).toHaveValue('all')
  expect(screen.getByLabelText('Sort')).toHaveValue('fatigue')
  expect(screen.getByRole('link', { name: /response unit night watch/i })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /response unit green tape/i })).not.toBeInTheDocument()
})

it('updates query state, filters assigned teams, and exposes case links', async () => {
  const user = userEvent.setup()
  const game = assignTeam(createStartingState(), 'case-001', 't_nightwatch')

  for (const agentId of game.teams.t_nightwatch.agentIds) {
    game.agents[agentId].fatigue = 60
  }

  useGameStore.setState({ game })
  renderTeamsPage()

  await user.type(screen.getByLabelText('Search'), 'night')
  await user.selectOptions(screen.getByLabelText('Assignment'), 'assigned')
  await user.selectOptions(screen.getByLabelText('Fatigue'), 'critical')
  await user.selectOptions(screen.getByLabelText('Sort'), 'name')

  await waitFor(() => {
    expect(screen.getByTestId('location-search')).toHaveTextContent(
      '?q=night&assignment=assigned&fatigue=critical&sort=name'
    )
  })

  // Verify overstretched badge appears in the team card (now multiple matches possible with guide)
  expect(screen.getAllByText(/overstretched/i).length).toBeGreaterThan(0)
  expect(screen.getByRole('link', { name: /response unit night watch/i })).toHaveAttribute(
    'href',
    '/teams/t_nightwatch?q=night&assignment=assigned&fatigue=critical&sort=name'
  )
  expect(screen.getByRole('link', { name: /vampire nest in the stockyards/i })).toBeInTheDocument()
  expect(screen.getByText(/assigned to:/i)).toBeInTheDocument()
})

it('rehydrates team filters from URL after remount', async () => {
  useGameStore.setState({ game: createStartingState() })
  const route = '/teams?q=night&assignment=assigned&fatigue=critical&sort=name'

  const firstRender = renderTeamsPage(route)

  await waitFor(() => {
    expect(screen.getByLabelText('Search')).toHaveValue('night')
    expect(screen.getByLabelText('Assignment')).toHaveValue('assigned')
    expect(screen.getByLabelText('Fatigue')).toHaveValue('critical')
    expect(screen.getByLabelText('Sort')).toHaveValue('name')
  })

  firstRender.unmount()

  renderTeamsPage(route)

  await waitFor(() => {
    expect(screen.getByLabelText('Search')).toHaveValue('night')
    expect(screen.getByLabelText('Assignment')).toHaveValue('assigned')
    expect(screen.getByLabelText('Fatigue')).toHaveValue('critical')
    expect(screen.getByLabelText('Sort')).toHaveValue('name')
  })
})

it('creates a new squad from the builder panel', async () => {
  const user = userEvent.setup()

  renderTeamsPage()

  await user.type(screen.getByLabelText('New squad name'), 'Archive Wardens')
  await user.selectOptions(screen.getByLabelText('Seed member'), 'a_ava')
  await user.click(screen.getByRole('button', { name: /create squad/i }))

  expect(screen.getByRole('link', { name: /response unit archive wardens/i })).toBeInTheDocument()
  expect(useGameStore.getState().game.teams['t_nightwatch'].agentIds).not.toContain('a_ava')
  expect(
    Object.values(useGameStore.getState().game.teams).some(
      (team) => team.name === 'Archive Wardens' && team.agentIds.includes('a_ava')
    )
  ).toBe(true)
})

it('excludes a resigned seed before and after reload and creates one squad with Ava', async () => {
  const user = userEvent.setup()
  const deployed = assignTeam(createStartingState(), 'case-001', 't_greentape')
  const game = queueTraining(deployed, 'a_mina', 'combat-drills')
  game.agents.a_rook.status = 'dead'
  const seedIds = () =>
    Array.from(screen.getByLabelText<HTMLSelectElement>('Seed member').options, (o) => o.value)

  useGameStore.setState({ game })
  const baseline = renderTeamsPage()
  expect(seedIds()).toEqual(['a_ava', 'a_kellan'])
  baseline.unmount()

  useGameStore.setState({
    game: {
      ...game,
      agents: { ...game.agents, a_kellan: { ...game.agents.a_kellan, status: 'resigned' } },
    },
  })
  const beforeReload = renderTeamsPage()
  expect.soft(seedIds()).toEqual(['a_ava'])
  beforeReload.unmount()

  const saved = useGameStore.getState().game
  await useGameStore.persist.rehydrate()
  const loaded = useGameStore.getState().game
  expect(loaded).not.toBe(saved)
  expect(loaded.agents.a_kellan.status).toBe('resigned')
  renderTeamsPage()
  expect.soft(seedIds()).toEqual(['a_ava'])

  await user.type(screen.getByLabelText('New squad name'), 'River Watch')
  await user.selectOptions(screen.getByLabelText('Seed member'), 'a_ava')
  await user.click(screen.getByRole('button', { name: /create squad/i }))

  const teams = useGameStore.getState().game.teams
  expect(Object.keys(teams)).toHaveLength(Object.keys(loaded.teams).length + 1)
  expect(Object.values(teams).filter((team) => !loaded.teams[team.id])).toEqual([
    expect.objectContaining({ name: 'River Watch', agentIds: ['a_ava'] }),
  ])
  expect(screen.getByRole('link', { name: /response unit river watch/i })).toBeInTheDocument()
})

it('renders keyboard skip links for builder, filters, and results', () => {
  renderTeamsPage('/teams')

  expect(screen.getByRole('link', { name: /skip to squad builder/i })).toHaveAttribute(
    'href',
    '#teams-builder'
  )
  expect(screen.getByRole('link', { name: /skip to team filters/i })).toHaveAttribute(
    'href',
    '#teams-filters'
  )
  expect(screen.getByRole('link', { name: /skip to team results/i })).toHaveAttribute(
    'href',
    '#teams-results'
  )
  expect(document.getElementById('teams-builder')).not.toBeNull()
  expect(document.getElementById('teams-filters')).not.toBeNull()
  expect(document.getElementById('teams-results')).not.toBeNull()
})

it('preserves team filters through detail navigation and browser back/forward', async () => {
  const user = userEvent.setup()
  const game = assignTeam(createStartingState(), 'case-001', 't_nightwatch')

  useGameStore.setState({ game })
  renderTeamsPage('/teams')

  await user.type(screen.getByLabelText('Search'), 'night')
  await user.selectOptions(screen.getByLabelText('Assignment'), 'assigned')

  await waitFor(() => {
    expect(screen.getByTestId('location-search')).toHaveTextContent('?q=night&assignment=assigned')
  })

  await user.click(screen.getByRole('link', { name: /response unit night watch/i }))

  await waitFor(() => {
    expect(screen.getByTestId('team-detail-page')).toBeInTheDocument()
  })

  await user.click(screen.getByRole('button', { name: /go back/i }))

  await waitFor(() => {
    expect(screen.getByLabelText('Search')).toHaveValue('night')
    expect(screen.getByLabelText('Assignment')).toHaveValue('assigned')
  })

  await user.click(screen.getByRole('button', { name: /go forward/i }))

  await waitFor(() => {
    expect(screen.getByTestId('team-detail-page')).toBeInTheDocument()
  })
})

it('shows actionable CTAs when no teams match current filters', async () => {
  const user = userEvent.setup()

  renderTeamsPage('/teams')

  await user.type(screen.getByLabelText('Search'), 'definitely-no-match')

  await waitFor(() => {
    expect(screen.getByRole('region', { name: /no matching teams/i })).toBeInTheDocument()
  })

  const emptyRegion = screen.getByRole('region', { name: /no matching teams/i })

  expect(within(emptyRegion).getByRole('link', { name: /open recruitment/i })).toHaveAttribute(
    'href',
    '/recruitment'
  )
  expect(within(emptyRegion).getByRole('link', { name: /open training division/i })).toHaveAttribute(
    'href',
    '/training-division'
  )

  await user.click(within(emptyRegion).getByRole('button', { name: /clear filters/i }))

  await waitFor(() => {
    expect(screen.getByTestId('location-search')).toHaveTextContent('')
  })
})

it('updates primary downtime in the store when the roster select changes', async () => {
  const user = userEvent.setup()
  renderTeamsPage()

  const select = screen.getByLabelText(/Primary downtime for Ava Brooks/i)
  await user.selectOptions(select, 'therapy')

  expect(useGameStore.getState().game.agents.a_ava.downtimeActivity?.activity).toBe('therapy')
})

it('shows the training block only on the affected squad until its last trainee cancels', () => {
  const first = queueTraining(createStartingState(), 'a_ava', 'combat-drills')
  const both = queueTraining(first, 'a_kellan', 'combat-drills')
  const remaining = cancelTraining(both, 'a_ava')
  const team = remaining.teams.t_nightwatch
  expect(previewCaseOutcome(team, remaining.cases['case-002'], remaining).blockedReason).toBe(
    'training'
  )
  const refused = assignTeam(remaining, 'case-002', team.id)
  expect(refused.cases['case-002'].assignedTeamIds).not.toContain(team.id)
  useGameStore.setState({ game: remaining })
  const page = renderTeamsPage()
  const squad = (name: RegExp) => within(screen.getByRole('link', { name }).closest('li')!)
  const nightWatch = squad(/response unit night watch/i)
  expect(nightWatch.getByText('In training')).toBeInTheDocument()
  expect(nightWatch.queryByText('ready')).not.toBeInTheDocument()
  expect(nightWatch.getByText(/this squad cannot deploy right now/i)).toBeInTheDocument()
  expect(squad(/response unit green tape/i).getByText('ready')).toBeInTheDocument()
  page.unmount()

  const cleared = cancelTraining(remaining, 'a_kellan')
  const assigned = assignTeam(cleared, 'case-002', team.id)
  expect(assigned.cases['case-002'].assignedTeamIds).toContain(team.id)
  useGameStore.setState({ game: cleared })
  renderTeamsPage()
  expect(squad(/response unit night watch/i).getByText('ready')).toBeInTheDocument()
})

it('does not label a refused training request as active', () => {
  const refused = queueTraining({ ...createStartingState(), funding: 0 }, 'a_ava', 'combat-drills')
  expect(refused.trainingQueue).toHaveLength(0)
  useGameStore.setState({ game: refused })
  renderTeamsPage('/teams?q=night')
  expect(screen.getByText('ready')).toBeInTheDocument()
  expect(screen.queryByText('In training')).not.toBeInTheDocument()
})

it('locks downtime controls for agents in academy training', async () => {
  const combatDrills = trainingCatalog.find((p) => p.trainingId === 'combat-drills')
  expect(combatDrills).toBeDefined()
  const game = queueTraining(createStartingState(), 'a_ava', combatDrills!.trainingId)
  useGameStore.setState({ game })
  renderTeamsPage()

  const trainingLock = screen.getByText(/Academy training \(slot\)/)
  const avaRow = trainingLock.closest('li')
  expect(avaRow).toBeTruthy()
  expect(within(avaRow!).getByText('Ava Brooks')).toBeInTheDocument()
  expect(within(avaRow!).queryByRole('combobox')).not.toBeInTheDocument()
})

it('locks downtime controls for agents assigned to an active case', async () => {
  const game = assignTeam(createStartingState(), 'case-001', 't_nightwatch')
  useGameStore.setState({ game })
  renderTeamsPage()

  const avaDowntimeLabel = screen.getByText('Primary downtime for Ava Brooks')
  const avaRow = avaDowntimeLabel.closest('li')
  expect(avaRow).toBeTruthy()
  expect(within(avaRow!).getByText(/Downtime plan locked while deployed or resolving/)).toBeInTheDocument()
  expect(within(avaRow!).queryByRole('combobox')).not.toBeInTheDocument()
})
