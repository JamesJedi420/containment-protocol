// @vitest-environment jsdom
import '../../test/setup'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { createStartingState } from '../../data/startingState'
import { purchaseMarketInventory } from '../../domain/sim/market'
import { queueFabrication } from '../../domain/sim/production'
import { useGameStore } from '../../app/store/gameStore'
import { APP_ROUTES, LATEST_REPORT_PROCUREMENT_NAVIGATION } from '../../app/routes'
import { DEFAULT_MARKET_FILTERS, getFilteredMarketListings, getMarketListings } from './marketView'
import MarketPage from './MarketPage'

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

function renderMarketPage(initialEntries = ['/markets-suppliers'], initialIndex?: number) {
  return render(
    <MemoryRouter initialEntries={initialEntries} initialIndex={initialIndex}>
      <Routes>
        <Route
          path="/markets-suppliers"
          element={
            <>
              <LocationProbe />
              <HistoryNavControls />
              <MarketPage />
            </>
          }
        />
        <Route
          path="/equipment"
          element={
            <>
              <LocationProbe />
              <HistoryNavControls />
              <div data-testid="equipment-page">Equipment placeholder</div>
            </>
          }
        />
      </Routes>
    </MemoryRouter>
  )
}

function createDiscountedMarketState() {
  const game = createStartingState()

  return {
    ...game,
    market: {
      ...game.market,
      pressure: 'discounted' as const,
    },
  }
}

/** Sanctioned + crisis-band pressure so emergency gray-market waiver UI can render (SPE-1524). */
function crisisSanctionedMarketGame(): ReturnType<typeof createStartingState> {
  const game = createStartingState()
  game.legitimacy = { sanctionLevel: 'sanctioned', falloutRisk: 'none' }
  game.cases['case-001'] = { ...game.cases['case-001'], status: 'resolved' }
  game.cases['case-002'] = { ...game.cases['case-002'], status: 'resolved' }
  game.cases['case-003'] = {
    ...game.cases['case-003'],
    status: 'in_progress',
    stage: 8,
    deadlineRemaining: 0,
    assignedTeamIds: ['t_alpha'],
  }
  return game
}

/** Same crisis posture as {@link crisisSanctionedMarketGame} but Joint Oversight Concordat (SPE-849 routing). */
function jointOversightCrisisMarketGame(): ReturnType<typeof createStartingState> {
  const game = crisisSanctionedMarketGame()
  const runtime = game.runtimeState
  if (!runtime) {
    throw new Error('expected runtimeState')
  }
  game.runtimeState = {
    ...runtime,
    player: { ...runtime.player, organization: 'Joint Oversight Concordat' },
  }
  return game
}

beforeEach(() => {
  useGameStore.persist.clearStorage()
  useGameStore.setState({ game: createStartingState() })
})

describe('MarketPage', () => {
  it('focuses Procurement overview on new report navigation and preserves history focus', async () => {
    const user = userEvent.setup()
    const game = useGameStore.getState().game
    render(
      <MemoryRouter>
        <Routes>
          <Route
            path="/"
            element={
              <Link to={APP_ROUTES.marketsSuppliers} state={LATEST_REPORT_PROCUREMENT_NAVIGATION}>
                Check procurement affordability
              </Link>
            }
          />
          <Route path={APP_ROUTES.marketsSuppliers} element={<MarketPage />} />
        </Routes>
        <HistoryNavControls />
      </MemoryRouter>
    )

    screen.getByRole('link', { name: 'Check procurement affordability' }).focus()
    await user.keyboard('{Enter}')
    const overview = () => screen.getByRole('region', { name: 'Procurement overview' })
    expect(overview()).toHaveFocus()
    expect(within(overview()).getByText(`$${game.funding}`, { exact: true })).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Go back' }))
    expect(screen.getByRole('link', { name: 'Check procurement affordability' })).toBeVisible()
    expect(screen.queryByRole('region', { name: 'Procurement overview' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Go forward' }))
    expect(overview()).not.toHaveFocus()
    expect(useGameStore.getState().game).toBe(game)
  })

  it('renders listings, filters, and current week transaction history', () => {
    renderMarketPage()

    expect(screen.getByRole('region', { name: 'Procurement overview' })).not.toHaveFocus()

    expect(screen.getByRole('heading', { name: /^market$/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /procurement model/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /economy loop/i })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: /search/i })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: /category/i })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: /sort/i })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /current week procurement log/i })
    ).toBeInTheDocument()
  })

  it('hydrates URL filters from deep-link params', async () => {
    renderMarketPage(['/markets-suppliers?q=kit&category=featured&sort=price-desc'])

    await waitFor(() => {
      expect(screen.getByLabelText(/^search$/i)).toHaveValue('kit')
      expect(screen.getByLabelText(/^category$/i)).toHaveValue('featured')
      expect(screen.getByLabelText(/^sort$/i)).toHaveValue('price-desc')
    })

    expect(screen.getByTestId('location-search')).toHaveTextContent(
      '?q=kit&category=featured&sort=price-desc'
    )
  })

  it('normalizes invalid market query params to canonical defaults', async () => {
    renderMarketPage(['/markets-suppliers?q=%20%20%20&category=bogus&sort=broken'])

    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('')
    })

    expect(screen.getByLabelText(/^search$/i)).toHaveValue('')
    expect(screen.getByLabelText(/^category$/i)).toHaveValue('all')
    expect(screen.getByLabelText(/^sort$/i)).toHaveValue('recommended')
  })

  it('updates URL query when market filters change interactively', async () => {
    const user = userEvent.setup()

    renderMarketPage()

    await user.type(screen.getByLabelText(/^search$/i), 'kit')
    await user.selectOptions(screen.getByLabelText(/^category$/i), 'featured')
    await user.selectOptions(screen.getByLabelText(/^sort$/i), 'price-desc')

    await waitFor(() => {
      const locationSearch = screen.getByTestId('location-search').textContent ?? ''
      const params = new URLSearchParams(locationSearch.replace(/^\?/, ''))

      expect(params.get('q')).toBe('kit')
      expect(params.get('category')).toBe('featured')
      expect(params.get('sort')).toBe('price-desc')
    })
  })

  it('clears market filters and URL query via clear button', async () => {
    const user = userEvent.setup()

    renderMarketPage(['/markets-suppliers?q=kit&category=featured&sort=price-desc'])

    await user.click(screen.getByRole('button', { name: /clear filters/i }))

    await waitFor(() => {
      expect(screen.getByTestId('location-search')).toHaveTextContent('')
      expect(screen.getByLabelText(/^search$/i)).toHaveValue('')
      expect(screen.getByLabelText(/^category$/i)).toHaveValue('all')
      expect(screen.getByLabelText(/^sort$/i)).toHaveValue('recommended')
    })
  })

  it('rehydrates market filters from URL after remount', async () => {
    const firstRender = renderMarketPage(['/markets-suppliers?q=kit&category=featured&sort=name'])

    await waitFor(() => {
      expect(screen.getByLabelText(/^search$/i)).toHaveValue('kit')
      expect(screen.getByLabelText(/^category$/i)).toHaveValue('featured')
      expect(screen.getByLabelText(/^sort$/i)).toHaveValue('name')
    })

    firstRender.unmount()

    renderMarketPage(['/markets-suppliers?q=kit&category=featured&sort=name'])

    await waitFor(() => {
      expect(screen.getByLabelText(/^search$/i)).toHaveValue('kit')
      expect(screen.getByLabelText(/^category$/i)).toHaveValue('featured')
      expect(screen.getByLabelText(/^sort$/i)).toHaveValue('name')
    })
  })

  function renderReagents(fundedBundles: number, nearCapacity = false) {
    const game = createStartingState()
    const listing = getMarketListings(game).find(
      (entry) => entry.id === 'material:occult_reagents'
    )!
    expect(listing.availableBundles).toBeGreaterThanOrEqual(3)
    game.funding = listing.buyPrice * fundedBundles
    game.agency!.funding = game.funding
    if (nearCapacity)
      game.inventory[listing.itemId] = Number.MAX_SAFE_INTEGER - listing.bundleQuantity
    const before = structuredClone(game)
    useGameStore.setState({ game })
    renderMarketPage()
    const listings = within(screen.getByRole('list', { name: 'Market listings' }))
    const row = within(listings.getByText(listing.itemName).closest('li')!)
    expect(useGameStore.getState().game).toEqual(before)
    return { before, listing, row }
  }

  it('explains the exact three-bundle shortfall while one bundle and the obligation remain available', () => {
    const { listing, row } = renderReagents(2)
    expect(row.getByRole('button', { name: 'Buy 1 bundle' })).toBeEnabled()
    const buyThree = row.getByRole('button', { name: 'Buy 3 bundles' })
    expect(buyThree).toBeDisabled()
    expect(row.getByRole('button', { name: 'Call obligation (3 bundles)' })).toBeEnabled()
    const reason = `Buy 3 bundles: Need +$${listing.buyPrice}`
    expect(row.getByText(reason)).toBeVisible()
    expect(buyThree).toHaveAccessibleDescription(reason)
  })

  it('does not suggest more funding would suffice when three bundles exceed inventory capacity', () => {
    const { row } = renderReagents(2, true)
    expect(row.getByRole('button', { name: 'Buy 1 bundle' })).toBeEnabled()
    expect(row.getByRole('button', { name: 'Buy 3 bundles' })).toBeDisabled()
    expect(row.queryByText(/Buy 3 bundles: Need/)).not.toBeInTheDocument()
  })

  it('spends the exact three-bundle budget in one market transaction', async () => {
    const user = userEvent.setup()
    const { before, listing, row } = renderReagents(3)
    const buyThree = row.getByRole('button', { name: 'Buy 3 bundles' })
    expect(buyThree).toBeEnabled()
    expect(row.queryByText(/Buy 3 bundles: Need/)).not.toBeInTheDocument()
    expect(
      row.queryByRole('button', { name: 'Call obligation (3 bundles)' })
    ).not.toBeInTheDocument()
    await user.click(buyThree)
    const next = useGameStore.getState().game
    const quantity = 3 * listing.bundleQuantity
    const totalPrice = 3 * listing.buyPrice
    expect(next.funding).toBe(before.funding - totalPrice)
    expect(next.inventory[listing.itemId]).toBe((before.inventory[listing.itemId] ?? 0) + quantity)
    expect(
      next.events.filter((event) => event.type === 'market.transaction_recorded')
    ).toMatchObject([
      { payload: { action: 'buy', listingId: listing.id, bundleCount: 3, quantity, totalPrice } },
    ])
  })

  it('purchases one bundle and updates funding, inventory, and transaction history', async () => {
    const user = userEvent.setup()
    const initial = createStartingState()
    const listing = getFilteredMarketListings(initial, DEFAULT_MARKET_FILTERS)[0]

    expect(listing).toBeDefined()

    useGameStore.setState({ game: initial })
    renderMarketPage()

    const beforeFunding = useGameStore.getState().game.funding
    const beforeStock = useGameStore.getState().game.inventory[listing!.itemId] ?? 0

    await user.click(screen.getAllByRole('button', { name: /buy 1 bundle/i })[0]!)

    const nextGame = useGameStore.getState().game
    expect(nextGame.funding).toBe(beforeFunding - listing!.buyPrice)
    expect(nextGame.inventory[listing!.itemId]).toBe(beforeStock + listing!.bundleQuantity)
    expect(
      screen.getByText(
        new RegExp(`Purchased ${listing!.bundleQuantity}x ${listing!.itemName}`, 'i')
      )
    ).toBeInTheDocument()
  })

  it('sells one bundle and updates funding, inventory, and transaction history', async () => {
    const user = userEvent.setup()
    const initial = createStartingState()
    const listings = getFilteredMarketListings(initial, DEFAULT_MARKET_FILTERS)
    const listingIndex = listings.findIndex(
      (candidate) => candidate.inventoryStock >= candidate.bundleQuantity
    )
    const listing = listingIndex >= 0 ? listings[listingIndex] : undefined

    expect(listing).toBeDefined()

    useGameStore.setState({ game: initial })
    renderMarketPage()

    const beforeFunding = useGameStore.getState().game.funding
    const beforeStock = useGameStore.getState().game.inventory[listing!.itemId] ?? 0

    await user.click(screen.getAllByRole('button', { name: /sell 1 bundle/i })[listingIndex]!)

    const nextGame = useGameStore.getState().game
    expect(nextGame.funding).toBe(beforeFunding + listing!.sellPrice)
    expect(nextGame.inventory[listing!.itemId]).toBe(beforeStock - listing!.bundleQuantity)
    expect(
      screen.getByText(new RegExp(`Sold ${listing!.bundleQuantity}x ${listing!.itemName}`, 'i'))
    ).toBeInTheDocument()
  })

  it('disables buy actions and shows funding shortfall when funding is insufficient', () => {
    const game = createStartingState()
    game.funding = 0
    useGameStore.setState({ game })

    renderMarketPage()

    const buyButtons = screen.getAllByRole('button', { name: /buy 1 bundle/i })
    expect(buyButtons.length).toBeGreaterThan(0)
    expect(buyButtons[0]).toBeDisabled()
    expect(screen.getAllByText(/need \+\$\d+/i).length).toBeGreaterThan(0)
  })

  it('shows access-class blockers separately from affordable funding', () => {
    const game = createStartingState()
    useGameStore.setState({ game })

    renderMarketPage()

    const restrictedRow = screen.getAllByText(/^advanced recon suite$/i)[0]?.closest('li')

    expect(restrictedRow).toBeTruthy()
    expect(
      within(restrictedRow!).getByText(/access: directorate special channel/i)
    ).toBeInTheDocument()
    expect(within(restrictedRow!).getByText(/funding: affordable/i)).toBeInTheDocument()
    expect(
      within(restrictedRow!).getAllByText(/directorate special channel locked/i).length
    ).toBeGreaterThan(0)
    expect(within(restrictedRow!).getByRole('button', { name: /buy 1 bundle/i })).toBeDisabled()
  })

  it('shows market packet boundaries on procurement listings', () => {
    const game = createStartingState()
    useGameStore.setState({ game })

    renderMarketPage(['/markets-suppliers?q=combat%20stims'])

    const grayMarketRow = screen.getAllByText(/^combat stims$/i)[0]?.closest('li')

    expect(grayMarketRow).toBeTruthy()
    expect(within(grayMarketRow!).getByText(/exchange: gray-market broker/i)).toBeInTheDocument()
    expect(
      within(grayMarketRow!).getByText(/boundary: settlement-gray-market/i)
    ).toBeInTheDocument()
    expect(within(grayMarketRow!).getByText(/legality: covert/i)).toBeInTheDocument()
    expect(within(grayMarketRow!).getByText(/liquidity: thin/i)).toBeInTheDocument()
    expect(within(grayMarketRow!).getByText(/thin covert inventory/i)).toBeInTheDocument()
  })

  it('shows packet access blockers when a boundary forbids trade', () => {
    const game = createStartingState()
    game.legitimacy = {
      sanctionLevel: 'sanctioned',
      accessReason: 'audit posture',
      falloutRisk: 'none',
    }
    useGameStore.setState({ game })

    renderMarketPage(['/markets-suppliers?q=combat%20stims'])

    const grayMarketRow = screen.getAllByText(/^combat stims$/i)[0]?.closest('li')

    expect(grayMarketRow).toBeTruthy()
    expect(
      within(grayMarketRow!).getAllByText(/gray-market broker blocked: sanctioned audit posture/i)
        .length
    ).toBeGreaterThan(0)
    expect(within(grayMarketRow!).getByRole('button', { name: /buy 1 bundle/i })).toBeDisabled()
  })

  it('shows degraded substitution when supplier attention is committed elsewhere', () => {
    const game = createStartingState()
    const emfSensors = getMarketListings(game).find(
      (candidate) => candidate.itemId === 'emf_sensors'
    )

    expect(emfSensors).toBeDefined()

    useGameStore.setState({ game: purchaseMarketInventory(game, emfSensors!.id, 1) })

    renderMarketPage(['/markets-suppliers?q=hazmat%20suit'])

    const hazmatRow = screen.getAllByText(/^hazmat suit$/i)[0]?.closest('li')

    expect(hazmatRow).toBeTruthy()
    expect(within(hazmatRow!).getByText(/supplier attention: 0\/1 open/i)).toBeInTheDocument()
    expect(within(hazmatRow!).getByText(/allocation state: substituted/i)).toBeInTheDocument()
    expect(within(hazmatRow!).getByText(/displaced use: emf sensors/i)).toBeInTheDocument()
    expect(within(hazmatRow!).getByText(/degraded substitute:/i)).toHaveTextContent(
      /gray-market broker/i
    )
    expect(within(hazmatRow!).getByRole('button', { name: /buy 1 bundle/i })).toBeEnabled()
    expect(within(hazmatRow!).getByRole('button', { name: /buy 3 bundles/i })).toBeDisabled()
  })

  it('shows reagent stock blocking and degraded reagent substitution', () => {
    const game = queueFabrication(createStartingState(), 'ward-seals')
    useGameStore.setState({ game })

    const firstRender = renderMarketPage(['/markets-suppliers?q=ritual%20components'])

    const ritualListings = screen.getByRole('list', { name: /market listings/i })
    const ritualRow = within(ritualListings)
      .getAllByText(/^ritual components$/i)[0]
      ?.closest('li')

    expect(ritualRow).toBeTruthy()
    expect(within(ritualRow!).getByText(/occult reagents: 0\/1 open/i)).toBeInTheDocument()
    expect(within(ritualRow!).getByText(/reagent stock: committed elsewhere/i)).toBeInTheDocument()
    expect(within(ritualRow!).getByText(/displaced use: ward seal batch/i)).toBeInTheDocument()
    expect(within(ritualRow!).getByRole('button', { name: /buy 1 bundle/i })).toBeDisabled()

    firstRender.unmount()

    renderMarketPage(['/markets-suppliers?q=emf%20sensors'])

    const emfListings = screen.getByRole('list', { name: /market listings/i })
    const emfRow = within(emfListings)
      .getAllByText(/^emf sensors$/i)[0]
      ?.closest('li')

    expect(emfRow).toBeTruthy()
    expect(within(emfRow!).getByText(/occult reagents: 0\/1 open/i)).toBeInTheDocument()
    expect(within(emfRow!).getByText(/reagent stock: substituted/i)).toBeInTheDocument()
    expect(within(emfRow!).getByText(/displaced use: ward seal batch/i)).toBeInTheDocument()
    expect(within(emfRow!).getByText(/degraded substitute:/i)).toHaveTextContent(
      /synthetic reagent substitute/i
    )
    expect(within(emfRow!).getByRole('button', { name: /buy 1 bundle/i })).toBeEnabled()
    expect(within(emfRow!).getByRole('button', { name: /buy 3 bundles/i })).toBeDisabled()
  })

  it('shows licensed handling capacity blocking after a controlled purchase', () => {
    const game = createDiscountedMarketState()
    const combatStims = getMarketListings(game).find(
      (candidate) => candidate.itemId === 'combat_stims'
    )

    expect(combatStims).toBeDefined()

    useGameStore.setState({ game: purchaseMarketInventory(game, combatStims!.id, 1) })

    renderMarketPage(['/markets-suppliers?q=hazmat%20suit'])

    const hazmatListings = screen.getByRole('list', { name: /market listings/i })
    const hazmatRow = within(hazmatListings)
      .getAllByText(/^hazmat suit$/i)[0]
      ?.closest('li')

    expect(hazmatRow).toBeTruthy()
    expect(within(hazmatRow!).getByText(/licensed handling desk: 0\/1 open/i)).toBeInTheDocument()
    expect(
      within(hazmatRow!).getByText(/licensed handling capacity: committed elsewhere/i)
    ).toBeInTheDocument()
    expect(within(hazmatRow!).getByText(/displaced use: combat stims/i)).toBeInTheDocument()
    expect(within(hazmatRow!).getByRole('button', { name: /buy 1 bundle/i })).toBeDisabled()
  })

  it('shows stale doctrine banner and enables controlled procurement after acknowledgement', async () => {
    const base = createDiscountedMarketState()
    const game = {
      ...base,
      week: 8,
      market: {
        ...base.market,
        licensedHandlingAttestationWeek: 2,
      },
    }
    useGameStore.setState({ game })
    const user = userEvent.setup()
    renderMarketPage(['/markets-suppliers?q=combat%20stims'])

    expect(
      screen.getByRole('region', { name: /licensed handling doctrine attestation/i })
    ).toBeInTheDocument()

    const listings = screen.getByRole('list', { name: /market listings/i })
    const combatRow = within(listings)
      .getAllByText(/^combat stims$/i)[0]
      ?.closest('li')

    expect(combatRow).toBeTruthy()
    expect(
      within(combatRow!).getByText(/licensed handling capacity: attestation stale/i)
    ).toBeInTheDocument()
    expect(within(combatRow!).getByRole('button', { name: /buy 1 bundle/i })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: /acknowledge doctrine/i }))

    await waitFor(() => {
      expect(
        screen.queryByRole('region', { name: /licensed handling doctrine attestation/i })
      ).not.toBeInTheDocument()
    })

    const listingsAfter = screen.getByRole('list', { name: /market listings/i })
    const combatRowAfter = within(listingsAfter)
      .getAllByText(/^combat stims$/i)[0]
      ?.closest('li')

    expect(within(combatRowAfter!).getByRole('button', { name: /buy 1 bundle/i })).toBeEnabled()
  })

  it('disables sell actions and shows sell-blocked reason when stock is unavailable', () => {
    const game = createStartingState()
    game.inventory = Object.fromEntries(Object.keys(game.inventory).map((itemId) => [itemId, 0]))
    useGameStore.setState({ game })

    renderMarketPage()

    const sellButtons = screen.getAllByRole('button', { name: /sell 1 bundle/i })
    expect(sellButtons.length).toBeGreaterThan(0)
    expect(sellButtons[0]).toBeDisabled()
    expect(screen.getAllByText(/no matching stock available to sell\./i).length).toBeGreaterThan(0)
  })

  it('has accessible market filter region with labeled controls', () => {
    renderMarketPage()

    expect(screen.getByRole('region', { name: /market filters/i })).toBeInTheDocument()
    expect(screen.getByLabelText(/^search$/i)).toHaveAttribute('id', 'market-search')
    expect(screen.getByLabelText(/^category$/i)).toHaveAttribute('id', 'market-category')
    expect(screen.getByLabelText(/^sort$/i)).toHaveAttribute('id', 'market-sort')
  })

  it('restores market filters when navigating back from linked route and forward again', async () => {
    const user = userEvent.setup()

    renderMarketPage(
      ['/markets-suppliers?q=kit&category=featured&sort=price-desc', '/equipment'],
      1
    )

    expect(screen.getByTestId('equipment-page')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /go back/i }))

    await waitFor(() => {
      expect(screen.getByLabelText(/^search$/i)).toHaveValue('kit')
      expect(screen.getByLabelText(/^category$/i)).toHaveValue('featured')
      expect(screen.getByLabelText(/^sort$/i)).toHaveValue('price-desc')
    })

    await user.click(screen.getByRole('button', { name: /go forward/i }))

    await waitFor(() => {
      expect(screen.getByTestId('equipment-page')).toBeInTheDocument()
    })
  })

  it('shows crisis gray-market waiver region when sanctioned and crisis pressure qualifies', () => {
    useGameStore.setState({ game: crisisSanctionedMarketGame() })
    renderMarketPage()

    expect(
      screen.getByRole('region', { name: /emergency gray-market waiver/i })
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /record emergency waiver/i })).toBeInTheDocument()
    expect(screen.getByText(/crisis pressure band \+ sanctioned posture/i)).toBeInTheDocument()
  })

  it('does not show crisis gray-market waiver for Joint Oversight at default clearance (SPE-849)', () => {
    useGameStore.setState({ game: jointOversightCrisisMarketGame() })
    renderMarketPage()

    expect(screen.queryByRole('region', { name: /emergency gray-market waiver/i })).not.toBeInTheDocument()
  })

  it('shows crisis gray-market waiver for Joint Oversight when clearance threshold is met (SPE-849)', () => {
    const game = jointOversightCrisisMarketGame()
    game.clearanceLevel = 3
    if (game.agency) {
      game.agency.clearanceLevel = 3
    }
    useGameStore.setState({ game })
    renderMarketPage()

    expect(
      screen.getByRole('region', { name: /emergency gray-market waiver/i })
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /record emergency waiver/i })).toBeInTheDocument()
  })

  it('records emergency waiver from the market panel', async () => {
    const user = userEvent.setup()
    const game = crisisSanctionedMarketGame()
    const priorEvents = game.events.length
    useGameStore.setState({ game })
    renderMarketPage()

    await user.click(screen.getByRole('button', { name: /record emergency waiver/i }))

    const after = useGameStore.getState().game
    expect(after.events.length).toBe(priorEvents + 1)
    expect(after.emergencyGrayMarketWaiverWeek).toBe(game.week)
    expect(after.events[after.events.length - 1]?.type).toBe(
      'market.emergency_gray_market_waiver_granted'
    )
  })
})
