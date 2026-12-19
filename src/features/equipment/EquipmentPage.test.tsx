// cspell:words lockdown unequip unequips
import '../../test/setup'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { assert, beforeEach, describe, expect, it } from 'vitest'
import { createStartingState } from '../../data/startingState'
import { FIELD_CONTAINMENT_BLAST_DOOR_INSTANCE_ID } from '../../domain/departmentWorkshopIntegrityQualityMapping'
import { useGameStore } from '../../app/store/gameStore'
import { equipStoredCombatStimInstance } from '../../domain/combatStim'
import {
  getEquipmentInstanceAtAgentSlot,
  instantiateEquipmentInstance,
} from '../../domain/equipmentInstance'
import {
  BLAST_DOOR_SPARE_PART_ID,
  PRESSURE_SEAL_SPARE_PART_ID,
} from '../../domain/sparePartSuitability'
import EquipmentPage from './EquipmentPage'

function renderEquipmentPage() {
  return render(
    <MemoryRouter initialEntries={['/equipment']}>
      <EquipmentPage />
    </MemoryRouter>
  )
}

beforeEach(() => {
  useGameStore.persist.clearStorage()
  useGameStore.setState({ game: createStartingState() })
})

describe('EquipmentPage', () => {
  it('shows deconstruction and active-queue empty states', () => {
    const game = createStartingState()
    game.inventory = {}
    game.equipmentInstances = {}
    game.equipmentDeconstructionQueue = []
    useGameStore.setState({ game })

    renderEquipmentPage()

    expect(
      screen.getByText(/no equipment stock is available for deconstruction/i)
    ).toBeInTheDocument()
    expect(screen.getByText(/no equipment is currently being dismantled/i)).toBeInTheDocument()
  })

  it('shows active case gear recommendations', () => {
    const game = createStartingState()
    const sampleCase = Object.values(game.cases)[0]

    game.cases = {
      'case-occult': {
        ...sampleCase,
        id: 'case-occult',
        title: 'Ritual Site Lockdown',
        status: 'open',
        stage: 4,
        deadlineRemaining: 1,
        tags: ['occult', 'ritual'],
        requiredTags: ['occult'],
        preferredTags: ['containment'],
        assignedTeamIds: [],
      },
    }
    useGameStore.setState({ game })

    renderEquipmentPage()

    expect(screen.getByRole('heading', { name: /equipment support model/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /itemization layer/i })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /active case recommendations/i })
    ).toBeInTheDocument()
    const recommendationsSection = screen
      .getByRole('heading', { name: /active case recommendations/i })
      .closest('article')
    expect(recommendationsSection).not.toBeNull()
    expect(screen.getByRole('link', { name: /ritual site lockdown/i })).toHaveAttribute(
      'href',
      '/cases/case-occult'
    )
    expect(within(recommendationsSection!).getByText(/ward seals/i)).toBeInTheDocument()
    expect(within(recommendationsSection!).getByText(/stock 0 \/ queue 0/i)).toBeInTheDocument()
  })

  it('shows empty recommendation state when no unresolved operations exist', () => {
    const game = createStartingState()

    game.cases = Object.fromEntries(
      Object.values(game.cases).map((currentCase) => [
        currentCase.id,
        {
          ...currentCase,
          status: 'resolved',
        },
      ])
    )
    useGameStore.setState({ game })

    renderEquipmentPage()

    expect(screen.getByRole('heading', { name: /equipment support model/i })).toBeInTheDocument()
    expect(
      screen.getByText(
        /no active operations currently require targeted equipment recommendations\./i
      )
    ).toBeInTheDocument()
  })

  it('equips and unequips gear through the loadout controls', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.signal_jammers = 1
    useGameStore.setState({ game })

    renderEquipmentPage()

    await user.click(
      screen.getByRole('button', {
        name: /equip signal jammers to mina park utility 1/i,
      })
    )

    expect(useGameStore.getState().game.inventory.signal_jammers).toBe(0)
    expect(useGameStore.getState().game.agents.a_mina.equipmentSlots?.utility1).toBe(
      'signal_jammers'
    )

    await user.click(
      screen.getByRole('button', {
        name: /unequip utility 1 from mina park/i,
      })
    )

    expect(useGameStore.getState().game.inventory.signal_jammers).toBe(1)
    expect(useGameStore.getState().game.agents.a_mina.equipmentSlots?.utility1).toBeUndefined()
  })

  it('renders the approved EMF Sensors icon beside the tracked equipment name', () => {
    const game = createStartingState()
    game.inventory.emf_sensors = 1
    game.inventory.signal_jammers = 1
    useGameStore.setState({ game })

    renderEquipmentPage()

    const tracked = screen.getByRole('article', { name: 'Tracked equipment copies' })
    const emfCard = within(tracked)
      .getAllByRole('listitem')
      .find((item) => within(item).queryByText('EMF Sensors', { exact: true }))
    const jammerCard = within(tracked)
      .getAllByRole('listitem')
      .find((item) => within(item).queryByText('Signal Jammers', { exact: true }))

    expect(emfCard).toBeDefined()
    expect(jammerCard).toBeDefined()
    const icon = within(emfCard!).getByRole('presentation')
    expect(icon).toHaveAttribute('src', expect.stringContaining('equipment/emf_sensors.svg'))
    expect(icon).toHaveAttribute('alt', '')
    expect(within(jammerCard!).queryByRole('presentation')).toBeNull()
  })

  it('materializes and assigns an exact ordinary equipment copy', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.signal_jammers = 1
    useGameStore.setState({ game })

    renderEquipmentPage()

    await user.click(screen.getByRole('button', { name: /track one catalog signal jammers copy/i }))
    expect(
      screen.getByRole('group', { name: /confirm tracking signal jammers from catalog/i })
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: /confirm tracking/i }))

    const materialized = useGameStore.getState().game
    const instanceId = 'equipment-instance-1-1'
    expect(
      materialized.equipmentInstances?.[FIELD_CONTAINMENT_BLAST_DOOR_INSTANCE_ID]
    ).toBeDefined()
    expect(materialized.inventory.signal_jammers).toBe(0)
    expect(materialized.equipmentInstances?.[instanceId]).toMatchObject({
      definitionId: 'signal_jammers',
      condition: 'operational',
      location: { state: 'stored' },
    })
    expect(
      materialized.events.find((event) => event.type === 'equipment.instance_materialized')
    ).toMatchObject({
      payload: {
        instanceId,
        definitionId: 'signal_jammers',
        locationState: 'stored',
      },
    })

    await user.click(
      screen.getByRole('button', {
        name: /equip signal jammers instance equipment-instance-1-1 to mina park utility 1/i,
      })
    )
    const equipped = useGameStore.getState().game
    expect(getEquipmentInstanceAtAgentSlot(equipped, 'a_mina', 'utility1')?.instanceId).toBe(
      instanceId
    )
    expect(equipped.inventory.signal_jammers).toBe(0)

    await user.click(screen.getByRole('button', { name: /unequip utility 1 from mina park/i }))
    expect(useGameStore.getState().game.equipmentInstances?.[instanceId].location).toEqual({
      state: 'stored',
    })
    expect(useGameStore.getState().game.inventory.signal_jammers).toBe(0)
  })

  it('confirms destruction of an equipped ordinary copy without restoring aggregate stock', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.signal_jammers = 2
    const created = instantiateEquipmentInstance(game, 'signal_jammers', {
      location: { state: 'equipped', agentId: 'a_mina', slot: 'utility1' },
    })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    expect(screen.getByRole('button', { name: /unequip utility 1 from mina park/i })).toBeVisible()
    expect(
      screen.getByRole('button', {
        name: `Review destruction Signal Jammers instance ${created.instance.instanceId} equipped on Mina Park Utility 1`,
      })
    ).toBeVisible()
    expect(
      screen.queryByRole('button', {
        name: `Review fabricated lot return Signal Jammers instance ${created.instance.instanceId} equipped on Mina Park Utility 1`,
      })
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: `Review destruction Signal Jammers instance ${created.instance.instanceId} equipped on Mina Park Utility 1`,
      })
    )
    expect(
      screen.getByRole('group', {
        name: `Confirm destruction Signal Jammers instance ${created.instance.instanceId} equipped on Mina Park Utility 1`,
      })
    ).toBeVisible()
    expect(
      screen.getByText(/unequips it from the loadout, cannot be recovered, and does not restore/i)
    ).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: `Permanently destroy Signal Jammers instance ${created.instance.instanceId} equipped on Mina Park Utility 1`,
      })
    )

    const next = useGameStore.getState().game
    expect(next.inventory.signal_jammers).toBe(1)
    expect(next.equipmentInstances).not.toHaveProperty(created.instance.instanceId)
    expect(next.agents.a_mina.equipmentSlots?.utility1).toBeUndefined()
    expect(
      next.events.filter((event) => event.type === 'equipment.instance_destroyed')
    ).toHaveLength(1)
  })

  it('confirms re-aggregation of an equipped ordinary copy and credits stock once', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.signal_jammers = 2
    const created = instantiateEquipmentInstance(game, 'signal_jammers', {
      location: { state: 'equipped', agentId: 'a_mina', slot: 'utility1' },
    })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    await user.click(
      screen.getByRole('button', {
        name: `Review re-aggregation Signal Jammers instance ${created.instance.instanceId} equipped on Mina Park Utility 1`,
      })
    )
    expect(
      screen.getByRole('group', {
        name: `Confirm re-aggregation Signal Jammers instance ${created.instance.instanceId} equipped on Mina Park Utility 1`,
      })
    ).toBeVisible()
    expect(screen.getByText(/does not leave a stored individual identity/i)).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: `Re-aggregate Signal Jammers instance ${created.instance.instanceId} equipped on Mina Park Utility 1`,
      })
    )

    const next = useGameStore.getState().game
    expect(next.inventory.signal_jammers).toBe(2)
    expect(next.equipmentInstances).not.toHaveProperty(created.instance.instanceId)
    expect(next.agents.a_mina.equipmentSlots?.utility1).toBeUndefined()
    expect(
      next.events.filter((event) => event.type === 'equipment.instance_reaggregated')
    ).toHaveLength(1)
  })

  it('confirms equipped fabricated lot-return without catalog re-aggregation', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.signal_jammers = 2
    game.fabricatedEquipmentLots = {
      batch: {
        queueId: 'batch',
        recipeId: 'signal-jammers',
        itemId: 'signal_jammers',
        quantity: 1,
        gradeId: 'grade_2',
        completedWeek: 1,
        trackedInstanceUnits: 1,
      },
    }
    const created = instantiateEquipmentInstance(game, 'signal_jammers', {
      fabricationOrigin: {
        queueId: 'batch',
        recipeId: 'signal-jammers',
        gradeId: 'grade_2',
        completedWeek: 1,
      },
      location: { state: 'equipped', agentId: 'a_mina', slot: 'utility1' },
    })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    expect(
      screen.getByRole('button', {
        name: `Review re-aggregation Signal Jammers instance ${created.instance.instanceId} equipped on Mina Park Utility 1`,
      })
    ).toBeDisabled()
    expect(screen.getByText(/cannot return as unspecified catalog stock/i)).toBeVisible()

    await user.click(
      screen.getByRole('button', {
        name: `Review fabricated lot return Signal Jammers instance ${created.instance.instanceId} equipped on Mina Park Utility 1`,
      })
    )
    expect(
      screen.getByRole('group', {
        name: `Confirm fabricated lot return Signal Jammers instance ${created.instance.instanceId} equipped on Mina Park Utility 1`,
      })
    ).toBeVisible()
    expect(screen.getByText(/lot production quantity stays unchanged/i)).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: `Confirm return Signal Jammers instance ${created.instance.instanceId} equipped on Mina Park Utility 1 to fabricated lot`,
      })
    )

    const next = useGameStore.getState().game
    expect(next.inventory.signal_jammers).toBe(2)
    expect(next.equipmentInstances).not.toHaveProperty(created.instance.instanceId)
    expect(next.agents.a_mina.equipmentSlots?.utility1).toBeUndefined()
    expect(next.fabricatedEquipmentLots?.batch).toMatchObject({
      quantity: 1,
      trackedInstanceUnits: 0,
    })
    expect(
      next.events.filter(
        (event) =>
          event.type === 'equipment.instance_reaggregated' &&
          event.payload.reason === 'fabricated_lot_return'
      )
    ).toHaveLength(1)
  })

  it('tracks a fabricated batch copy with retained provenance labels', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.signal_jammers = 1
    game.fabricatedEquipmentLots = {
      batch: {
        queueId: 'batch',
        recipeId: 'signal-jammers',
        itemId: 'signal_jammers',
        quantity: 1,
        gradeId: 'grade_2',
        completedWeek: 1,
      },
    }
    useGameStore.setState({ game })

    renderEquipmentPage()

    await user.click(
      screen.getByRole('button', {
        name: /track one signal jammers copy from fabricated batch batch/i,
      })
    )
    expect(
      screen.getByRole('group', {
        name: /confirm tracking signal jammers from fabricated batch batch/i,
      })
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: /confirm tracking/i }))

    const materialized = useGameStore.getState().game
    const instanceId = Object.values(materialized.equipmentInstances ?? {}).find(
      (instance) => instance.definitionId === 'signal_jammers'
    )?.instanceId
    expect(instanceId).toBe('equipment-instance-1-1')
    expect(materialized.inventory.signal_jammers).toBe(0)
    expect(materialized.fabricatedEquipmentLots?.batch).toMatchObject({
      quantity: 1,
      trackedInstanceUnits: 1,
    })
    assert.exists(instanceId)
    expect(materialized.equipmentInstances?.[instanceId]).toMatchObject({
      fabricationOrigin: {
        queueId: 'batch',
        recipeId: 'signal-jammers',
        gradeId: 'grade_2',
        completedWeek: 1,
      },
    })
    expect(screen.getAllByText(/fabricated batch batch \/ week 1/i).length).toBeGreaterThan(0)
    expect(
      screen.getByRole('button', {
        name: /review re-aggregation signal jammers instance/i,
      })
    ).toBeDisabled()
    expect(screen.getByText(/fabricated-batch copies retain grade provenance/i)).toBeVisible()

    await user.click(
      screen.getByRole('button', {
        name: /review fabricated lot return signal jammers instance/i,
      })
    )
    expect(
      screen.getByRole('group', {
        name: /confirm fabricated lot return signal jammers instance/i,
      })
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: /confirm return .* to fabricated lot/i }))

    const returned = useGameStore.getState().game
    expect(returned.inventory.signal_jammers).toBe(1)
    assert.exists(instanceId)
    expect(returned.equipmentInstances?.[instanceId]).toBeUndefined()
    expect(returned.fabricatedEquipmentLots?.batch).toMatchObject({
      quantity: 1,
      trackedInstanceUnits: 0,
    })
    expect(
      returned.events.filter(
        (event) =>
          event.type === 'equipment.instance_reaggregated' &&
          event.payload.reason === 'fabricated_lot_return'
      )
    ).toHaveLength(1)
  })

  it('confirms destruction of one exact stored ordinary copy without restoring aggregate stock', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.signal_jammers = 2
    const created = instantiateEquipmentInstance(game, 'signal_jammers', { condition: 'damaged' })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    expect(screen.getByText(`Signal Jammers — ${created.instance.instanceId}`)).toBeVisible()
    expect(screen.getByText('Damaged')).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: `Review destruction Signal Jammers instance ${created.instance.instanceId}`,
      })
    )
    expect(
      screen.getByRole('group', {
        name: `Confirm destruction Signal Jammers instance ${created.instance.instanceId}`,
      })
    ).toBeVisible()
    expect(
      screen.getByText(/cannot be recovered and does not restore aggregate stock/i)
    ).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: `Permanently destroy Signal Jammers instance ${created.instance.instanceId}`,
      })
    )

    const next = useGameStore.getState().game
    expect(next.inventory.signal_jammers).toBe(1)
    expect(next.equipmentInstances).not.toHaveProperty(created.instance.instanceId)
    expect(next.events.filter((event) => event.type === 'equipment.instance_destroyed')).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({
          instanceId: created.instance.instanceId,
          definitionId: 'signal_jammers',
          condition: 'damaged',
          reason: 'manual_disposal',
        }),
      }),
    ])
    act(() => useGameStore.getState().destroyStoredEquipmentInstance(created.instance.instanceId))
    expect(
      useGameStore
        .getState()
        .game.events.filter((event) => event.type === 'equipment.instance_destroyed')
    ).toHaveLength(1)
  })

  it('confirms condition repair of a damaged stored copy then allows re-aggregation', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.signal_jammers = 2
    const created = instantiateEquipmentInstance(game, 'signal_jammers', { condition: 'damaged' })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    expect(screen.getByText('Damaged')).toBeVisible()
    expect(
      screen.getByRole('button', {
        name: `Review re-aggregation Signal Jammers instance ${created.instance.instanceId}`,
      })
    ).toBeDisabled()
    await user.click(
      screen.getByRole('button', {
        name: `Review condition repair Signal Jammers instance ${created.instance.instanceId}`,
      })
    )
    expect(
      screen.getByRole('group', {
        name: `Confirm condition repair Signal Jammers instance ${created.instance.instanceId}`,
      })
    ).toBeVisible()
    expect(
      screen.getByText(
        /aggregate stock, fabricated-lot tracking, and recovery claims stay unchanged/i
      )
    ).toBeVisible()
    expect(screen.getByText(/operational condition for \$100/i)).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: `Repair condition Signal Jammers instance ${created.instance.instanceId}`,
      })
    )

    const repaired = useGameStore.getState().game
    expect(repaired.inventory.signal_jammers).toBe(1)
    expect(repaired.equipmentInstances?.[created.instance.instanceId]?.condition).toBe(
      'operational'
    )
    expect(
      repaired.events.filter((event) => event.type === 'equipment.instance_condition_repaired')
    ).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({
          instanceId: created.instance.instanceId,
          definitionId: 'signal_jammers',
          previousCondition: 'damaged',
          condition: 'operational',
          reason: 'manual_condition_repair',
          repairCost: 100,
        }),
      }),
    ])
    expect(screen.getByRole('status')).toHaveTextContent('paid $100; condition operational')
    act(() =>
      useGameStore.getState().repairStoredEquipmentInstanceCondition(created.instance.instanceId)
    )
    expect(
      useGameStore
        .getState()
        .game.events.filter((event) => event.type === 'equipment.instance_condition_repaired')
    ).toHaveLength(1)

    await user.click(
      screen.getByRole('button', {
        name: `Review re-aggregation Signal Jammers instance ${created.instance.instanceId}`,
      })
    )
    await user.click(
      screen.getByRole('button', {
        name: `Re-aggregate Signal Jammers instance ${created.instance.instanceId}`,
      })
    )
    expect(useGameStore.getState().game.inventory.signal_jammers).toBe(2)
    expect(useGameStore.getState().game.equipmentInstances).not.toHaveProperty(
      created.instance.instanceId
    )
  })

  it('keeps the confirmation open and reports changed funding without charging', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.signal_jammers = 1
    game.funding = 100
    const created = instantiateEquipmentInstance(game, 'signal_jammers', { condition: 'damaged' })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })
    renderEquipmentPage()
    await user.click(
      screen.getByRole('button', {
        name: `Review condition repair Signal Jammers instance ${created.instance.instanceId}`,
      })
    )
    act(() => useGameStore.setState({ game: { ...useGameStore.getState().game, funding: 99 } }))
    await user.click(
      screen.getByRole('button', {
        name: `Repair condition Signal Jammers instance ${created.instance.instanceId}`,
      })
    )
    expect(screen.getByRole('status')).toHaveTextContent('Insufficient funds')
    expect(
      screen.getByRole('group', {
        name: `Confirm condition repair Signal Jammers instance ${created.instance.instanceId}`,
      })
    ).toBeVisible()
    expect(useGameStore.getState().game.funding).toBe(99)
    expect(
      useGameStore.getState().game.equipmentInstances?.[created.instance.instanceId]?.condition
    ).toBe('damaged')
  })

  it('disables blast-door condition repair when named spare-part stock is missing', async () => {
    const game = createStartingState()
    game.inventory.ward_seals = 1
    const created = instantiateEquipmentInstance(game, 'ward_seals', {
      condition: 'damaged',
      containmentIntegrity: {
        classId: 'blast_door',
        lastInspectionWeek: 1,
        cycleCount: 0,
        deficiency: { kind: 'none' },
      },
    })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    expect(
      screen.getByRole('button', {
        name: `Review condition repair Ward Seals instance ${created.instance.instanceId}`,
      })
    ).toBeDisabled()
    expect(screen.getByText('Named spare-part stock is unavailable.')).toBeVisible()
  })

  it('confirms blast-door condition repair after named spare-part stock is available', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.ward_seals = 1
    game.facilityStockpile = { [BLAST_DOOR_SPARE_PART_ID]: 1 }
    const created = instantiateEquipmentInstance(game, 'ward_seals', {
      condition: 'damaged',
      containmentIntegrity: {
        classId: 'blast_door',
        lastInspectionWeek: 1,
        cycleCount: 0,
        deficiency: { kind: 'none' },
      },
    })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    await user.click(
      screen.getByRole('button', {
        name: `Review condition repair Ward Seals instance ${created.instance.instanceId}`,
      })
    )
    await user.click(
      screen.getByRole('button', {
        name: `Repair condition Ward Seals instance ${created.instance.instanceId}`,
      })
    )

    const repaired = useGameStore.getState().game
    expect(repaired.equipmentInstances?.[created.instance.instanceId]?.condition).toBe(
      'operational'
    )
    expect(repaired.facilityStockpile).toBeUndefined()
    expect(repaired.inventory.ward_seals).toBe(created.state.inventory.ward_seals)
  })

  it('repairs a pressure-seal instance with its named spare-part stock', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.ward_seals = 1
    game.facilityStockpile = { [PRESSURE_SEAL_SPARE_PART_ID]: 1 }
    const created = instantiateEquipmentInstance(game, 'ward_seals', {
      condition: 'damaged',
      containmentIntegrity: {
        classId: 'pressure_seal',
        lastInspectionWeek: 1,
        cycleCount: 2,
        deficiency: { kind: 'hard_stop' },
      },
    })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    await user.click(
      screen.getByRole('button', {
        name: `Review condition repair Ward Seals instance ${created.instance.instanceId}`,
      })
    )
    await user.click(
      screen.getByRole('button', {
        name: `Repair condition Ward Seals instance ${created.instance.instanceId}`,
      })
    )

    const repaired = useGameStore.getState().game
    expect(repaired.equipmentInstances?.[created.instance.instanceId]).toMatchObject({
      condition: 'operational',
      containmentIntegrity: {
        classId: 'pressure_seal',
        lastInspectionWeek: 1,
        cycleCount: 2,
        deficiency: { kind: 'hard_stop' },
      },
    })
    expect(repaired.facilityStockpile).toBeUndefined()
    expect(repaired.inventory.ward_seals).toBe(created.state.inventory.ward_seals)
    expect(
      repaired.events.filter((event) => event.type === 'equipment.instance_condition_repaired')
    ).toHaveLength(1)
  })

  it('confirms blast-door deficiency stabilization and hides the command on ordinary copies', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.ward_seals = 1
    game.inventory.signal_jammers = 1
    const ordinary = instantiateEquipmentInstance(game, 'signal_jammers')
    if (!ordinary.ok) throw new Error(ordinary.code)
    const created = instantiateEquipmentInstance(ordinary.state, 'ward_seals', {
      containmentIntegrity: {
        classId: 'blast_door',
        lastInspectionWeek: 1,
        cycleCount: 0,
        deficiency: { kind: 'hard_stop' },
      },
    })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    expect(
      screen.queryByRole('button', {
        name: `Review deficiency stabilization Signal Jammers instance ${ordinary.instance.instanceId}`,
      })
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: `Review deficiency stabilization Ward Seals instance ${created.instance.instanceId}`,
      })
    )
    expect(
      screen.getByRole('group', {
        name: `Confirm deficiency stabilization Ward Seals instance ${created.instance.instanceId}`,
      })
    ).toBeVisible()
    expect(screen.getByText(/technician work relieves a hard stop/i)).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: `Stabilize deficiency Ward Seals instance ${created.instance.instanceId}`,
      })
    )

    const relieved = useGameStore.getState().game
    expect(
      relieved.equipmentInstances?.[created.instance.instanceId]?.containmentIntegrity
    ).toMatchObject({
      lastInspectionWeek: 1,
      cycleCount: 1,
      deficiency: {
        kind: 'compensating_continue',
        compensatingControlId: 'secondary_interlock_watch',
      },
    })
    expect(
      relieved.events.filter((event) => event.type === 'equipment.containment_class_stabilized')
    ).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({
          instanceId: created.instance.instanceId,
          previousDeficiencyKind: 'hard_stop',
          deficiencyKind: 'compensating_continue',
          reason: 'technician_stabilization',
        }),
      }),
    ])
    act(() =>
      useGameStore.getState().stabilizeContainmentClassDeficiency(created.instance.instanceId)
    )
    expect(
      useGameStore
        .getState()
        .game.events.filter((event) => event.type === 'equipment.containment_class_stabilized')
    ).toHaveLength(2)
    expect(
      useGameStore.getState().game.equipmentInstances?.[created.instance.instanceId]
        ?.containmentIntegrity?.deficiency
    ).toEqual({ kind: 'none' })
    expect(
      screen.queryByRole('button', {
        name: `Review deficiency stabilization Ward Seals instance ${created.instance.instanceId}`,
      })
    ).not.toBeInTheDocument()
  })

  it('confirms extra-class deficiency stabilization with the authored compensating control', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.ward_seals = 1
    const created = instantiateEquipmentInstance(game, 'ward_seals', {
      containmentIntegrity: {
        classId: 'pressure_seal',
        lastInspectionWeek: 1,
        cycleCount: 0,
        deficiency: { kind: 'hard_stop' },
      },
    })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    await user.click(
      screen.getByRole('button', {
        name: `Review deficiency stabilization Ward Seals instance ${created.instance.instanceId}`,
      })
    )
    await user.click(
      screen.getByRole('button', {
        name: `Stabilize deficiency Ward Seals instance ${created.instance.instanceId}`,
      })
    )

    const relieved = useGameStore.getState().game
    expect(
      relieved.equipmentInstances?.[created.instance.instanceId]?.containmentIntegrity
    ).toMatchObject({
      classId: 'pressure_seal',
      lastInspectionWeek: 1,
      cycleCount: 1,
      deficiency: {
        kind: 'compensating_continue',
        compensatingControlId: 'backup_gasket_watch',
      },
    })
    expect(
      relieved.events.filter((event) => event.type === 'equipment.containment_class_stabilized')
    ).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({
          instanceId: created.instance.instanceId,
          classId: 'pressure_seal',
          previousDeficiencyKind: 'hard_stop',
          deficiencyKind: 'compensating_continue',
          compensatingControlId: 'backup_gasket_watch',
          reason: 'technician_stabilization',
        }),
      }),
    ])
  })

  it('confirms mid-week containment inspection and hides the command on ordinary and current copies', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.ward_seals = 1
    game.inventory.signal_jammers = 1
    game.week = 5
    const ordinary = instantiateEquipmentInstance(game, 'signal_jammers')
    if (!ordinary.ok) throw new Error(ordinary.code)
    const created = instantiateEquipmentInstance(ordinary.state, 'ward_seals', {
      containmentIntegrity: {
        classId: 'blast_door',
        lastInspectionWeek: 1,
        cycleCount: 0,
        deficiency: { kind: 'none' },
      },
    })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    expect(
      screen.queryByRole('button', {
        name: `Review containment inspection Signal Jammers instance ${ordinary.instance.instanceId}`,
      })
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: `Review containment inspection Ward Seals instance ${created.instance.instanceId}`,
      })
    )
    expect(
      screen.getByRole('group', {
        name: `Confirm containment inspection Ward Seals instance ${created.instance.instanceId}`,
      })
    ).toBeVisible()
    expect(screen.getByText(/due records compensating continue/i)).toBeVisible()
    expect(
      screen.getByText(/week-close auto-advance remains the production batch path/i)
    ).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: `Inspect containment class Ward Seals instance ${created.instance.instanceId}`,
      })
    )

    const inspected = useGameStore.getState().game
    expect(
      inspected.equipmentInstances?.[created.instance.instanceId]?.containmentIntegrity
    ).toMatchObject({
      lastInspectionWeek: 5,
      cycleCount: 0,
      deficiency: {
        kind: 'compensating_continue',
        compensatingControlId: 'secondary_interlock_watch',
      },
    })
    expect(
      inspected.events.filter((event) => event.type === 'equipment.containment_class_inspected')
    ).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({
          instanceId: created.instance.instanceId,
          status: 'due',
          reason: 'mid_week_player_inspect',
        }),
      }),
    ])
    expect(
      screen.queryByRole('button', {
        name: `Review containment inspection Ward Seals instance ${created.instance.instanceId}`,
      })
    ).not.toBeInTheDocument()
  })

  it('confirms re-aggregation of one exact operational copy and credits stock once', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.signal_jammers = 2
    const created = instantiateEquipmentInstance(game, 'signal_jammers')
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    await user.click(
      screen.getByRole('button', {
        name: `Review re-aggregation Signal Jammers instance ${created.instance.instanceId}`,
      })
    )
    expect(
      screen.getByRole('group', {
        name: `Confirm re-aggregation Signal Jammers instance ${created.instance.instanceId}`,
      })
    ).toBeVisible()
    expect(screen.getByText(/return one unit to aggregate stock/i)).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: `Re-aggregate Signal Jammers instance ${created.instance.instanceId}`,
      })
    )

    const next = useGameStore.getState().game
    expect(next.inventory.signal_jammers).toBe(2)
    expect(next.equipmentInstances).not.toHaveProperty(created.instance.instanceId)
    expect(next.events.filter((event) => event.type === 'equipment.instance_reaggregated')).toEqual(
      [
        expect.objectContaining({
          payload: expect.objectContaining({
            instanceId: created.instance.instanceId,
            definitionId: 'signal_jammers',
            condition: 'operational',
            reason: 'manual_untracking',
          }),
        }),
      ]
    )
    act(() =>
      useGameStore.getState().reaggregateStoredEquipmentInstance(created.instance.instanceId)
    )
    expect(useGameStore.getState().game.inventory.signal_jammers).toBe(2)
    expect(
      useGameStore
        .getState()
        .game.events.filter((event) => event.type === 'equipment.instance_reaggregated')
    ).toHaveLength(1)
  })

  it('materializes Combat Stims and confirms an emergency dose while deployed', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    const caseId = Object.keys(game.cases).sort()[0]
    game.inventory.combat_stims = 1
    game.agents.a_ava.equipmentSlots = {}
    game.agents.a_ava.equipmentEffectScales = {}
    game.cases[caseId] = {
      ...game.cases[caseId],
      kind: 'raid',
      stage: 4,
      status: 'in_progress',
    }
    useGameStore.setState({ game })
    renderEquipmentPage()

    await user.click(
      screen.getByRole('button', {
        name: /equip combat stims to ava brooks utility 1/i,
      })
    )
    const materialized = useGameStore.getState().game
    const instanceId = Object.values(materialized.equipmentInstances ?? {}).find(
      (instance) => instance.definitionId === 'combat_stims'
    )?.instanceId
    expect(instanceId).toBe('equipment-instance-1-1')
    expect(
      materialized.events.filter((event) => event.type === 'equipment.instance_materialized')
    ).toHaveLength(1)
    act(() => {
      useGameStore.setState({
        game: {
          ...materialized,
          agents: {
            ...materialized.agents,
            a_ava: {
              ...materialized.agents.a_ava,
              assignment: {
                state: 'assigned',
                caseId,
                teamId: 't_nightwatch',
                startedWeek: materialized.week,
              },
              energyBudget: {
                currentReserve: 5,
                reserveBand: 'depleted',
                exertionDebt: 0,
                estimateConfidence: 'high',
              },
            },
          },
        },
      })
    })

    expect(screen.getByText(`Instance ${instanceId}`)).toBeInTheDocument()
    expect(screen.getByText('2/2 doses')).toBeInTheDocument()
    expect(screen.getByText(/effective energy depleted → taxed/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /review emergency dose/i }))
    expect(
      screen.getByRole('group', { name: /confirm combat stim activation/i })
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /confirm dose/i }))

    assert.exists(instanceId)
    expect(useGameStore.getState().game.equipmentInstances?.[instanceId].payload?.remaining).toBe(1)
    expect(screen.getByText('1/2 doses')).toBeInTheDocument()
    expect(screen.getByText(/combat stim overdrive active/i)).toBeInTheDocument()
  })

  it('offers and equips a different stored Combat Stim instance of the same definition', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.combat_stims = 2
    game.agents.a_ava.equipmentSlots = {}
    game.agents.a_ava.equipmentEffectScales = {}
    const first = instantiateEquipmentInstance(game, 'combat_stims')
    if (!first.ok) throw new Error(first.code)
    const second = instantiateEquipmentInstance(first.state, 'combat_stims')
    if (!second.ok) throw new Error(second.code)
    const equipped = equipStoredCombatStimInstance(
      second.state,
      first.instance.instanceId,
      'a_ava',
      'utility1'
    )
    useGameStore.setState({ game: equipped })
    renderEquipmentPage()

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(
          `equip combat stims instance ${second.instance.instanceId} to ava brooks utility 1`,
          'i'
        ),
      })
    )

    expect(
      getEquipmentInstanceAtAgentSlot(useGameStore.getState().game, 'a_ava', 'utility1')?.instanceId
    ).toBe(second.instance.instanceId)
  })

  it('previews and confirms canonical-grade equipment deconstruction', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.tactical_radio = 1
    useGameStore.setState({ game })

    renderEquipmentPage()

    expect(screen.getByRole('heading', { name: /equipment deconstruction/i })).toBeInTheDocument()
    expect(screen.getAllByText(/grade i/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/electronic parts ×1/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /review deconstruction tactical radio/i }))
    expect(screen.getByText(/permanently consumes one tactical radio/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /confirm deconstruction tactical radio/i }))

    const next = useGameStore.getState().game
    expect(next.inventory.tactical_radio).toBe(0)
    expect(next.equipmentDeconstructionQueue?.[0]).toMatchObject({
      itemId: 'tactical_radio',
      sourceGradeId: 'grade_1',
    })
    expect(screen.getByText(/1 week remaining/i)).toBeInTheDocument()
  })

  it('surfaces Trauma Kit recovery through the existing accessible controls', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.trauma_kit = 1
    useGameStore.setState({ game })

    renderEquipmentPage()

    expect(screen.getByText(/medical supplies ×1/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /review deconstruction trauma kit/i }))
    expect(screen.getByText(/permanently consumes one trauma kit/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /confirm deconstruction trauma kit/i }))

    const next = useGameStore.getState().game
    expect(next.inventory.trauma_kit).toBe(0)
    expect(next.equipmentDeconstructionQueue?.[0]).toMatchObject({
      itemId: 'trauma_kit',
      sourceGradeId: 'grade_1',
      outputMaterials: [{ materialId: 'medical_supplies', quantity: 1 }],
    })
    expect(screen.getByText(/1 week remaining/i)).toBeInTheDocument()
  })

  it('selects and confirms a fabricated batch with accessible provenance', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.signal_jammers = 1
    game.fabricatedEquipmentLots = {
      fabricated: {
        queueId: 'fabricated',
        recipeId: 'signal-jammers',
        itemId: 'signal_jammers',
        quantity: 1,
        gradeId: 'grade_2',
        completedWeek: 1,
      },
    }
    useGameStore.setState({ game })

    renderEquipmentPage()

    const sourceSelect = screen.getByLabelText(/recovery source for signal jammers/i)
    expect(
      screen.getByRole('button', { name: /review deconstruction signal jammers/i })
    ).toBeDisabled()
    await user.selectOptions(sourceSelect, 'fabricated:fabricated')
    expect(screen.getByText(/source: fabricated batch fabricated \/ week 1/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /review deconstruction signal jammers/i }))
    expect(
      screen.getByRole('button', {
        name: /confirm deconstruction signal jammers from fabricated batch fabricated \/ week 1/i,
      })
    ).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: /confirm deconstruction signal jammers from fabricated batch fabricated \/ week 1/i,
      })
    )
    expect(useGameStore.getState().game.equipmentDeconstructionQueue?.[0]).toMatchObject({
      sourceFabricationQueueId: 'fabricated',
      sourceGradeId: 'grade_2',
    })
  })

  it('selects and permanently recovers an exact stored ordinary instance', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.signal_jammers = 1
    game.equipmentInstances = {
      'equipment-instance-ordinary': {
        instanceId: 'equipment-instance-ordinary',
        definitionId: 'signal_jammers',
        location: { state: 'stored' },
        condition: 'damaged',
      },
    }
    useGameStore.setState({ game })

    renderEquipmentPage()

    const sourceSelect = screen.getByLabelText(/recovery source for signal jammers/i)
    await user.selectOptions(sourceSelect, 'instance:equipment-instance-ordinary')
    expect(
      screen.getByText(/source: equipment instance equipment-instance-ordinary \/ 1 available/i)
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: /review deconstruction signal jammers/i }))
    expect(screen.getByText(/from equipment instance equipment-instance-ordinary/i)).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: /confirm deconstruction signal jammers from equipment instance equipment-instance-ordinary/i,
      })
    )

    const queued = useGameStore.getState().game
    expect(queued.inventory.signal_jammers).toBe(1)
    expect(queued.equipmentInstances).toEqual({})
    expect(queued.equipmentDeconstructionQueue?.[0]).toMatchObject({
      itemId: 'signal_jammers',
      sourceEquipmentInstanceId: 'equipment-instance-ordinary',
      sourceCondition: 'damaged',
    })
    expect(
      screen.getByText(/equipment instance equipment-instance-ordinary \/ 1 week remaining/i)
    ).toBeVisible()
  })

  it('selects and permanently recovers a stored depleted Combat Stim instance', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.combat_stims = 0
    game.equipmentInstances = {
      'equipment-instance-empty': {
        instanceId: 'equipment-instance-empty',
        definitionId: 'combat_stims',
        location: { state: 'stored' },
        condition: 'operational',
        payload: { resourceId: 'combat_stim_dose', capacity: 2, remaining: 0 },
      },
      'equipment-instance-partial': {
        instanceId: 'equipment-instance-partial',
        definitionId: 'combat_stims',
        location: { state: 'stored' },
        condition: 'operational',
        payload: { resourceId: 'combat_stim_dose', capacity: 2, remaining: 1 },
      },
    }
    useGameStore.setState({ game })

    renderEquipmentPage()

    const sourceSelect = screen.getByLabelText(/recovery source for combat stims/i)
    expect(sourceSelect).toHaveValue('catalog')
    expect(
      screen.getByRole('button', { name: /review deconstruction combat stims/i })
    ).toBeDisabled()
    expect(
      screen.getByRole('option', {
        name: /equipment instance equipment-instance-partial.*0 available.*live combat stim doses must be used or disposed separately/i,
      })
    ).toBeDisabled()
    expect(
      screen.getByRole('option', {
        name: /equipment instance equipment-instance-empty.*1 available/i,
      })
    ).toBeEnabled()

    await user.selectOptions(sourceSelect, 'instance:equipment-instance-empty')
    expect(
      screen.getByText(/source: equipment instance equipment-instance-empty \/ 0 of 2 doses/i)
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /review deconstruction combat stims/i }))
    expect(screen.getByText(/cannot be refilled or re-equipped/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /confirm deconstruction combat stims/i }))

    const next = useGameStore.getState().game
    expect(next.inventory.combat_stims).toBe(0)
    expect(next.equipmentInstances).toEqual({
      'equipment-instance-partial': game.equipmentInstances['equipment-instance-partial'],
    })
    expect(next.equipmentDeconstructionQueue?.[0]).toMatchObject({
      itemId: 'combat_stims',
      sourceEquipmentInstanceId: 'equipment-instance-empty',
      sourceEquipmentInstanceRemaining: 0,
    })
    expect(
      screen.getByText(/equipment instance equipment-instance-empty \/ 0 of 2 doses/i)
    ).toBeInTheDocument()
  })

  it('confirms disposal of a stored Combat Stim with live doses without restoring aggregate stock', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.combat_stims = 0
    game.equipmentInstances = {
      'equipment-instance-live-dose': {
        instanceId: 'equipment-instance-live-dose',
        definitionId: 'combat_stims',
        condition: 'operational',
        location: { state: 'stored' },
        payload: { resourceId: 'combat_stim_dose', capacity: 2, remaining: 1 },
      },
    }
    useGameStore.setState({ game })

    renderEquipmentPage()

    expect(screen.getByText('equipment-instance-live-dose')).toBeVisible()
    expect(screen.getByText(/Operational \/ 1\/2 doses/i)).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: 'Review disposal Combat Stim instance equipment-instance-live-dose',
      })
    )
    expect(
      screen.getByRole('group', {
        name: 'Confirm Combat Stim disposal equipment-instance-live-dose',
      })
    ).toBeVisible()
    expect(
      screen.getByText(/does not restore aggregate stock, and is not deconstruction recovery/i)
    ).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: 'Permanently dispose Combat Stim instance equipment-instance-live-dose',
      })
    )

    const next = useGameStore.getState().game
    expect(next.inventory.combat_stims).toBe(0)
    expect(next.equipmentInstances).toEqual({})
    expect(next.events.filter((event) => event.type === 'equipment.combat_stim_disposed')).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({
          instanceId: 'equipment-instance-live-dose',
          definitionId: 'combat_stims',
          remaining: 1,
          capacity: 2,
          reason: 'manual_disposal',
        }),
      }),
    ])
  })

  it('confirms Combat Stim condition repair without changing remaining doses or aggregate stock', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.combat_stims = 0
    game.equipmentInstances = {
      'equipment-instance-damaged-full': {
        instanceId: 'equipment-instance-damaged-full',
        definitionId: 'combat_stims',
        condition: 'damaged',
        location: { state: 'stored' },
        payload: { resourceId: 'combat_stim_dose', capacity: 2, remaining: 2 },
      },
      'equipment-instance-partial-dose': {
        instanceId: 'equipment-instance-partial-dose',
        definitionId: 'combat_stims',
        condition: 'operational',
        location: { state: 'stored' },
        payload: { resourceId: 'combat_stim_dose', capacity: 2, remaining: 1 },
      },
    }
    useGameStore.setState({ game })

    renderEquipmentPage()

    expect(
      screen.getByRole('button', {
        name: 'Review re-aggregation Combat Stim instance equipment-instance-damaged-full',
      })
    ).toBeDisabled()
    await user.click(
      screen.getByRole('button', {
        name: 'Review condition repair Combat Stim instance equipment-instance-damaged-full',
      })
    )
    expect(
      screen.getByRole('group', {
        name: 'Confirm Combat Stim condition repair equipment-instance-damaged-full',
      })
    ).toBeVisible()
    expect(screen.getByText(/remaining doses and aggregate stock stay unchanged/i)).toBeVisible()
    expect(screen.getByText(/for \$100\?/i)).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: 'Repair condition Combat Stim instance equipment-instance-damaged-full',
      })
    )

    const next = useGameStore.getState().game
    expect(next.inventory.combat_stims).toBe(0)
    expect(next.equipmentInstances?.['equipment-instance-damaged-full']).toMatchObject({
      condition: 'operational',
      payload: { remaining: 2, capacity: 2 },
    })
    expect(next.equipmentInstances?.['equipment-instance-partial-dose']?.payload?.remaining).toBe(1)
    expect(
      next.events.filter((event) => event.type === 'equipment.instance_condition_repaired')
    ).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({
          instanceId: 'equipment-instance-damaged-full',
          definitionId: 'combat_stims',
          previousCondition: 'damaged',
          condition: 'operational',
          reason: 'manual_condition_repair',
          repairCost: 100,
        }),
      }),
    ])
    expect(screen.getByRole('status')).toHaveTextContent('paid $100; condition operational')

    await user.click(
      screen.getByRole('button', {
        name: 'Review re-aggregation Combat Stim instance equipment-instance-damaged-full',
      })
    )
    await user.click(
      screen.getByRole('button', {
        name: 'Re-aggregate Combat Stim instance equipment-instance-damaged-full',
      })
    )
    expect(useGameStore.getState().game.inventory.combat_stims).toBe(1)
    expect(useGameStore.getState().game.equipmentInstances).toEqual({
      'equipment-instance-partial-dose': game.equipmentInstances['equipment-instance-partial-dose'],
    })
  })

  it('confirms return of a full Combat Stim to aggregate stock without disposing partial doses', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.combat_stims = 0
    game.equipmentInstances = {
      'equipment-instance-full-dose': {
        instanceId: 'equipment-instance-full-dose',
        definitionId: 'combat_stims',
        condition: 'operational',
        location: { state: 'stored' },
        payload: { resourceId: 'combat_stim_dose', capacity: 2, remaining: 2 },
      },
      'equipment-instance-partial-dose': {
        instanceId: 'equipment-instance-partial-dose',
        definitionId: 'combat_stims',
        condition: 'operational',
        location: { state: 'stored' },
        payload: { resourceId: 'combat_stim_dose', capacity: 2, remaining: 1 },
      },
    }
    useGameStore.setState({ game })

    renderEquipmentPage()

    expect(
      screen.getByRole('button', {
        name: 'Review re-aggregation Combat Stim instance equipment-instance-full-dose',
      })
    ).toBeEnabled()
    expect(
      screen.getByRole('button', {
        name: 'Review re-aggregation Combat Stim instance equipment-instance-partial-dose',
      })
    ).toBeDisabled()
    expect(
      screen.getByText(/Only full 2\/2 Combat Stim copies can return to aggregate stock/i)
    ).toBeVisible()

    await user.click(
      screen.getByRole('button', {
        name: 'Review re-aggregation Combat Stim instance equipment-instance-full-dose',
      })
    )
    expect(
      screen.getByRole('group', {
        name: 'Confirm Combat Stim re-aggregation equipment-instance-full-dose',
      })
    ).toBeVisible()
    expect(screen.getByText(/This is not disposal/i)).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: 'Re-aggregate Combat Stim instance equipment-instance-full-dose',
      })
    )

    const next = useGameStore.getState().game
    expect(next.inventory.combat_stims).toBe(1)
    expect(next.equipmentInstances).toEqual({
      'equipment-instance-partial-dose': game.equipmentInstances['equipment-instance-partial-dose'],
    })
    expect(
      next.events.filter((event) => event.type === 'equipment.combat_stim_reaggregated')
    ).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({
          instanceId: 'equipment-instance-full-dose',
          remaining: 2,
          capacity: 2,
          reason: 'manual_untracking',
        }),
      }),
    ])
  })

  it('confirms disposal of an equipped Combat Stim without restoring aggregate stock', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.combat_stims = 2
    const created = instantiateEquipmentInstance(game, 'combat_stims', {
      location: { state: 'equipped', agentId: 'a_ava', slot: 'utility1' },
    })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    expect(screen.getByRole('button', { name: /unequip utility 1 from ava brooks/i })).toBeVisible()
    expect(
      screen.queryByRole('button', {
        name: `Review destruction Combat Stim instance ${created.instance.instanceId} equipped on Ava Brooks Utility 1`,
      })
    ).not.toBeInTheDocument()
    await user.click(
      screen.getByRole('button', {
        name: `Review disposal Combat Stim instance ${created.instance.instanceId} equipped on Ava Brooks Utility 1`,
      })
    )
    expect(
      screen.getByRole('group', {
        name: `Confirm Combat Stim disposal ${created.instance.instanceId} equipped on Ava Brooks Utility 1`,
      })
    ).toBeVisible()
    expect(
      screen.getByText(/unequips it from the loadout, cannot be recovered, does not restore/i)
    ).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: `Permanently dispose Combat Stim instance ${created.instance.instanceId} equipped on Ava Brooks Utility 1`,
      })
    )

    const next = useGameStore.getState().game
    expect(next.inventory.combat_stims).toBe(1)
    expect(next.equipmentInstances).not.toHaveProperty(created.instance.instanceId)
    expect(next.agents.a_ava.equipmentSlots?.utility1).toBeUndefined()
    expect(
      next.events.filter((event) => event.type === 'equipment.combat_stim_disposed')
    ).toHaveLength(1)
  })

  it('confirms re-aggregation of an equipped catalog Combat Stim and credits stock once', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.combat_stims = 2
    const created = instantiateEquipmentInstance(game, 'combat_stims', {
      location: { state: 'equipped', agentId: 'a_ava', slot: 'utility1' },
    })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    await user.click(
      screen.getByRole('button', {
        name: `Review re-aggregation Combat Stim instance ${created.instance.instanceId} equipped on Ava Brooks Utility 1`,
      })
    )
    expect(
      screen.getByRole('group', {
        name: `Confirm Combat Stim re-aggregation ${created.instance.instanceId} equipped on Ava Brooks Utility 1`,
      })
    ).toBeVisible()
    expect(screen.getByText(/does not leave a stored individual identity/i)).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: `Re-aggregate Combat Stim instance ${created.instance.instanceId} equipped on Ava Brooks Utility 1`,
      })
    )

    const next = useGameStore.getState().game
    expect(next.inventory.combat_stims).toBe(2)
    expect(next.equipmentInstances).not.toHaveProperty(created.instance.instanceId)
    expect(next.agents.a_ava.equipmentSlots?.utility1).toBeUndefined()
    expect(
      next.events.filter((event) => event.type === 'equipment.combat_stim_reaggregated')
    ).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({
          instanceId: created.instance.instanceId,
          remaining: 2,
          reason: 'manual_untracking',
        }),
      }),
    ])
  })

  it('confirms equipped fabricated Combat Stim lot-return without catalog re-aggregation', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.combat_stims = 2
    game.fabricatedEquipmentLots = {
      'combat-stim-batch': {
        queueId: 'combat-stim-batch',
        recipeId: 'combat-stims',
        itemId: 'combat_stims',
        quantity: 1,
        gradeId: 'grade_1',
        completedWeek: 1,
        trackedInstanceUnits: 1,
      },
    }
    const created = instantiateEquipmentInstance(game, 'combat_stims', {
      fabricationOrigin: {
        queueId: 'combat-stim-batch',
        recipeId: 'combat-stims',
        gradeId: 'grade_1',
        completedWeek: 1,
      },
      location: { state: 'equipped', agentId: 'a_ava', slot: 'utility1' },
    })
    if (!created.ok) throw new Error(created.code)
    useGameStore.setState({ game: created.state })

    renderEquipmentPage()

    expect(
      screen.getByRole('button', {
        name: `Review re-aggregation Combat Stim instance ${created.instance.instanceId} equipped on Ava Brooks Utility 1`,
      })
    ).toBeDisabled()
    expect(screen.getByText(/cannot return to catalog stock/i)).toBeVisible()

    await user.click(
      screen.getByRole('button', {
        name: `Review fabricated lot return Combat Stim instance ${created.instance.instanceId} equipped on Ava Brooks Utility 1`,
      })
    )
    expect(
      screen.getByRole('group', {
        name: `Confirm Combat Stim fabricated lot return ${created.instance.instanceId} equipped on Ava Brooks Utility 1`,
      })
    ).toBeVisible()
    await user.click(
      screen.getByRole('button', {
        name: `Return fabricated Combat Stim instance ${created.instance.instanceId} equipped on Ava Brooks Utility 1 to lot`,
      })
    )

    const next = useGameStore.getState().game
    expect(next.inventory.combat_stims).toBe(2)
    expect(next.equipmentInstances).not.toHaveProperty(created.instance.instanceId)
    expect(next.agents.a_ava.equipmentSlots?.utility1).toBeUndefined()
    expect(next.fabricatedEquipmentLots?.['combat-stim-batch']).toMatchObject({
      quantity: 1,
      trackedInstanceUnits: 0,
    })
    expect(
      next.events.filter((event) => event.type === 'equipment.combat_stim_reaggregated')
    ).toEqual([
      expect.objectContaining({
        payload: expect.objectContaining({
          instanceId: created.instance.instanceId,
          reason: 'fabricated_lot_return',
        }),
      }),
    ])
  })

  it('previews, confirms, updates, and disables the weekly Auto-Scrap policy', async () => {
    const user = userEvent.setup()
    const game = createStartingState()
    game.inventory.medkits = 2
    game.inventory.signal_jammers = 1
    useGameStore.setState({ game })

    renderEquipmentPage()

    expect(screen.getByRole('heading', { name: /weekly auto-scrap/i })).toBeInTheDocument()
    expect(
      screen.getByText(/automatically route up to 32.*remaining stock stays available/i)
    ).toBeInTheDocument()
    expect(screen.getByText(/include 2 unit\(s\).*exclude 1 unit\(s\)/i)).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText(/grade threshold/i), 'grade_2')
    expect(screen.getByText(/include 3 unit\(s\).*exclude 0 unit\(s\)/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /review auto-scrap through grade ii/i }))
    expect(screen.getByRole('group', { name: /confirm auto-scrap policy/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /confirm auto-scrap/i }))

    expect(useGameStore.getState().game.equipmentAutoScrapPolicy).toEqual({
      state: 'enabled',
      thresholdGradeId: 'grade_2',
    })
    expect(screen.getByText(/active through grade ii/i)).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText(/grade threshold/i), 'grade_3')
    await user.click(screen.getByRole('button', { name: /review auto-scrap through grade iii/i }))
    await user.click(screen.getByRole('button', { name: /confirm auto-scrap/i }))
    expect(useGameStore.getState().game.equipmentAutoScrapPolicy).toEqual({
      state: 'enabled',
      thresholdGradeId: 'grade_3',
    })
    expect(screen.getByText(/active through grade iii/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /disable auto-scrap/i }))
    expect(useGameStore.getState().game.equipmentAutoScrapPolicy).toEqual({ state: 'disabled' })
    expect(
      screen.getByText(/disabled\. no equipment will be routed automatically/i)
    ).toBeInTheDocument()
  })
})
