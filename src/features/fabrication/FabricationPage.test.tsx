// cspell:words medkits
import '../../test/setup'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { createStartingState } from '../../data/startingState'
import { useGameStore } from '../../app/store/gameStore'
import FabricationPage from './FabricationPage'

function renderFabricationPage() {
  return render(
    <MemoryRouter initialEntries={['/fabrication']}>
      <FabricationPage />
    </MemoryRouter>
  )
}

beforeEach(() => {
  useGameStore.persist.clearStorage()
  useGameStore.setState({ game: createStartingState() })
})

describe('FabricationPage', () => {
  it('renders fabrication economics and queues a recipe deterministically', async () => {
    const user = userEvent.setup()

    renderFabricationPage()

    expect(screen.getByRole('heading', { name: /fabrication lab model/i })).toBeInTheDocument()
    expect(screen.getByText(/lab costs are deterministic/i)).toBeInTheDocument()

    await user.click(screen.getByLabelText(/Queue Ward Seal Batch/i))

    expect(useGameStore.getState().game.productionQueue).toHaveLength(1)
  })

  it('keeps density and unit mass distinct from stock totals through queueing and save import', async () => {
    const user = userEvent.setup()
    const page = renderFabricationPage()
    function expectStock(quantity: number, total: number) {
      const reagents = screen.getByText('Occult Reagents').closest('li')!
      const parts = screen.getByText('Electronic Parts').closest('li')!
      expect(within(reagents).getByText(String(quantity))).toBeInTheDocument()
      expect(reagents).toHaveTextContent(`Stock to move: ${total} mass units.`)
      expect(reagents).toHaveTextContent('Each unit can be carried by one person.')
      expect(reagents).toHaveTextContent('Density: ultralight. 0.2 mass units per item.')
      expect(within(parts).getByText('8')).toBeInTheDocument()
      expect(parts).toHaveTextContent('Stock to move: 4.8 mass units.')
      expect(parts).toHaveTextContent('Density: light. 0.6 mass units per item.')
      const medical = screen.getByText('Medical Supplies').closest('li')!
      expect(within(medical).getByText('8')).toBeInTheDocument()
      expect(medical).not.toHaveTextContent(/density|mass|carry|carried|stock to move/i)
    }

    expectStock(8, 1.6)
    await user.click(screen.getByLabelText(/Queue Ward Seal Batch/i))
    expect(useGameStore.getState().game.productionQueue).toHaveLength(1)
    expectStock(7, 1.4)
    page.unmount()
    const saved = useGameStore.getState().exportSave()
    useGameStore.getState().reset()
    expect(useGameStore.getState().game.inventory.occult_reagents).toBe(8)
    useGameStore.getState().importSave(saved)
    renderFabricationPage()
    expect(useGameStore.getState().game.productionQueue).toHaveLength(1)
    expectStock(7, 1.4)
  })

  it('keeps the empty stock message without implying a load', () => {
    useGameStore.getState().setInventoryQuantity('occult_reagents', 0)
    renderFabricationPage()
    const empty = screen.getByText('Occult Reagents').closest('li')!
    expect(within(empty).getByText('0')).toBeInTheDocument()
    expect(within(empty).getByText('No stock to move.')).toBeInTheDocument()
    expect(empty).not.toHaveTextContent(/density|mass|carry|carried/i)
  })

  it('renders recipe material requirements from the domain recipe catalog', () => {
    renderFabricationPage()

    expect(screen.getAllByText(/Materials: Medical Supplies x2/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/Material stores/i)).toBeInTheDocument()
    expect(screen.getByText(/^Electronic Parts$/i)).toBeInTheDocument()
    expect(screen.getAllByText(/Grade outcome: Grade I/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/canonical equipment definition/i).length).toBeGreaterThan(0)
  })

  it('uses the hidden-safe projection for a queued outcome', () => {
    const state = createStartingState()
    const queued = useGameStore.getState().queueFabrication
    useGameStore.setState({ game: state })
    queued('med-kits')
    const next = useGameStore.getState().game
    next.productionQueue = next.productionQueue.map((entry) => ({
      ...entry,
      outputGradeVisibility: 'hidden',
    }))
    useGameStore.setState({ game: next })

    renderFabricationPage()

    expect(screen.getByText(/Grade outcome: Grade unknown/i)).toBeInTheDocument()
  })

  it.each([
    [0, 2],
    [1, 1],
  ])('shows the shortfall with %i medical supplies in stock', (stock, shortfall) => {
    const state = createStartingState()
    state.inventory.medical_supplies = stock
    useGameStore.setState({ game: state })

    renderFabricationPage()

    expect(screen.getByLabelText(/Queue Emergency Medkits/i)).toBeDisabled()
    expect(screen.getByLabelText(/Queue Combat Stim Batch/i)).toBeDisabled()
    expect(screen.getAllByText('Materials: Medical Supplies x2').length).toBeGreaterThan(0)
    expect(screen.getAllByText(`Missing: Medical Supplies x${shortfall}`).length).toBeGreaterThan(0)
  })
})
