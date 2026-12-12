import { describe, expect, it, vi } from 'vitest'
import * as production from '../data/production'
import { hydrateGame, stripGameTemplates } from '../app/store/runTransfer'
import {
  defineProductionMaterials,
  productionMaterialCatalog,
  type ProductionMaterialDefinition,
  getProductionRecipe,
  resolveFabricationInputs,
  type ProductionRecipe,
} from '../data/production'
import { createStartingState } from '../data/startingState'
import { getEquipmentInstanceBatchInputs } from '../domain/equipmentInstance'
import {
  equipStoredEquipmentInstance,
  materializeStoredOrdinaryEquipmentInstance,
  returnFabricatedOrdinaryEquipmentInstanceToLot,
} from '../domain/sim/equipment'
import { appendOperationEventDrafts } from '../domain/events'
import { advanceProductionQueues, queueFabrication } from '../domain/sim/production'

const recipe = getProductionRecipe('ritual-components')!
const reagents = {
  materialId: 'occult_reagents',
  materialName: 'Occult Reagents',
  quantity: 2,
  form: 'bulk',
}
const pellets = {
  materialId: 'pressed_sealant_pellets',
  materialName: 'Pressed Sealant Pellets',
  quantity: 1,
  form: 'pellet',
}

describe('canonical production materials', () => {
  const resin = production.getProductionMaterial('warding_resin')!

  it('rejects duplicate identity before startup can derive conflicting stock and labels', () => {
    expect(() =>
      defineProductionMaterials([
        ...productionMaterialCatalog,
        { ...resin, name: 'Duplicate', startingStock: 99 },
      ])
    ).toThrow('Duplicate production material ID "warding_resin"')
  })

  it.each([
    [{ materialId: ' warding_resin' }, 'Invalid production material ID'],
    [{ materialId: 'constructor' }, 'Invalid production material ID'],
    [{ materialId: 'ward_seals' }, 'already used by equipment'],
    [{ name: ' ' }, 'Missing display text'],
    [{ description: '' }, 'Missing display text'],
    [{ startingStock: 0.5 }, 'Invalid starting stock'],
    [{ startingStock: -1 }, 'Invalid starting stock'],
    [{ form: 'unregistered' }, 'Invalid form'],
    [{ fabricationUse: 'unregistered' }, 'Invalid fabrication use'],
  ] as const)('rejects malformed authored fields %j', (fields, error) => {
    expect(() =>
      defineProductionMaterials([{ ...resin, ...fields } as ProductionMaterialDefinition])
    ).toThrow(error)
  })

  it('hydrates all five legacy stocks verbatim without granting the new processed form', () => {
    const legacy = {
      electronic_parts: 1,
      medical_supplies: 3,
      occult_reagents: 5,
      warding_resin: 7,
      ballistic_supplies: 9,
    }
    const saved = stripGameTemplates(createStartingState())
    const hydrated = hydrateGame({ ...saved, inventory: legacy })
    expect(hydrated.inventory).toEqual(legacy)
    for (const id of Object.keys(legacy))
      expect(production.getProductionMaterial(id)?.form).toBe('bulk')
    expect(production.getProductionMaterial('pressed_sealant_pellets')?.form).toBe('pellet')
  })
})

describe('compatible Fabrication inputs', () => {
  it('prefers resin when both binders qualify regardless of inventory insertion order', () => {
    for (const stocks of [
      { pressed_sealant_pellets: 1, warding_resin: 1 },
      { warding_resin: 1, pressed_sealant_pellets: 1 },
    ]) {
      const state = createStartingState()
      state.inventory = { ...stocks, occult_reagents: 2 }
      const queued = queueFabrication(state, recipe.recipeId)
      expect(queued.productionQueue).toHaveLength(1)
      expect(queued.inventory).toEqual({ ...stocks, warding_resin: 0, occult_reagents: 0 })
      expect(queued.productionQueue[0]?.inputMaterials).toEqual([
        reagents,
        { materialId: 'warding_resin', materialName: 'Warding Resin', quantity: 1, form: 'bulk' },
      ])
    }
  })

  it('keeps funding, stock, queue and events intact when either input is short', () => {
    for (const stock of [
      { occult_reagents: 2, pressed_sealant_pellets: 0 },
      { occult_reagents: 1, pressed_sealant_pellets: 1 },
    ]) {
      const state = createStartingState()
      state.inventory = stock
      const before = structuredClone(state)
      expect(queueFabrication(state, recipe.recipeId)).toEqual(before)
      expect(state).toEqual(before)
    }
  })

  it.each([
    { compatibleInput: { preferredId: 'occult_reagents', use: 'ward_binder' } },
    { compatibleInput: { preferredId: 'unknown', use: 'ward_binder' } },
    { compatibleInput: { preferredId: 'warding_resin', use: 'unclassified' } },
    { inputMaterials: { warding_resin: -1 } },
    { inputMaterials: { warding_resin: 0.5 } },
    { inputMaterials: { warding_resin: 1, unregistered: 1 } },
    { inputMaterials: null },
  ])('rejects invalid authoring %j', (overrides) => {
    const malformed = { ...recipe, ...overrides } as ProductionRecipe
    expect(resolveFabricationInputs(malformed, createStartingState().inventory)).toMatchObject({
      valid: false,
      available: false,
    })
  })

  it('rejects a malformed marked receipt without substituting current recipe costs', () => {
    const state = createStartingState()
    const queued = queueFabrication(state, recipe.recipeId)
    const serialized = stripGameTemplates(queued)
    const duplicate = [reagents, reagents]
    const hydrated = hydrateGame({
      ...serialized,
      productionQueue: queued.productionQueue.map((entry) => ({
        ...entry,
        inputMaterials: duplicate,
      })),
      events: queued.events.map((event) =>
        event.type === 'production.queue_started'
          ? { ...event, payload: { ...event.payload, inputMaterials: duplicate } }
          : event
      ),
    })
    expect(hydrated.productionQueue).toHaveLength(0)
    expect(hydrated.events.some((event) => event.type === 'production.queue_started')).toBe(false)
    expect(hydrated.inventory).toEqual(queued.inventory)
  })

  it('completes unmarked legacy work without attaching reconstructed composition', () => {
    const queued = queueFabrication(createStartingState(), recipe.recipeId)
    const [entry] = queued.productionQueue
    const legacy = { ...queued, productionQueue: [{ ...entry!, inputSnapshotVersion: undefined }] }
    const completed = advanceProductionQueues(legacy).state
    expect(completed.fabricatedEquipmentLots?.[entry!.id]).toMatchObject({
      itemId: recipe.outputItemId,
    })
    expect(completed.fabricatedEquipmentLots?.[entry!.id]?.batchInputs).toBeUndefined()
  })

  it('retains distinct batch costs for two copies of the same definition through return and rematerialization', () => {
    const source = createStartingState()
    source.inventory = { occult_reagents: 4, warding_resin: 1, pressed_sealant_pellets: 1 }
    const queued = queueFabrication(queueFabrication(source, recipe.recipeId), recipe.recipeId)
    const [first, second] = queued.productionQueue
    const completed = advanceProductionQueues(queued).state
    const stock = completed.inventory[recipe.outputItemId]
    const track = (state: typeof completed, id: string) => {
      const tracked = materializeStoredOrdinaryEquipmentInstance(state, recipe.outputItemId, {
        kind: 'fabricated_lot',
        fabricationQueueId: id,
      })
      if (!tracked.ok) throw new Error(tracked.code)
      return tracked
    }
    const one = track(completed, first!.id)
    const two = track(one.state, second!.id)
    const agentId = 'a_kellan'
    const equipped = equipStoredEquipmentInstance(
      two.state,
      one.instance.instanceId,
      agentId,
      'utility2'
    )
    const hydrated = hydrateGame(stripGameTemplates(equipped))
    expect(hydrated.equipmentInstances?.[one.instance.instanceId]?.location).toEqual({
      state: 'equipped',
      agentId,
      slot: 'utility2',
    })
    expect(getEquipmentInstanceBatchInputs(hydrated, one.instance.instanceId)).toEqual(
      first!.inputMaterials
    )
    expect(getEquipmentInstanceBatchInputs(hydrated, two.instance.instanceId)).toEqual([
      reagents,
      pellets,
    ])
    expect(first!.inputMaterials?.[1]?.form).toBe('bulk')
    const returned = returnFabricatedOrdinaryEquipmentInstanceToLot(
      hydrated,
      two.instance.instanceId
    )
    if (!returned.ok) throw new Error(returned.code)
    const again = track(returned.state, second!.id)
    expect(getEquipmentInstanceBatchInputs(again.state, again.instance.instanceId)).toEqual([
      reagents,
      pellets,
    ])
    expect(again.state.inventory[recipe.outputItemId]).toBe(stock - 2)
    expect(again.state.fabricatedEquipmentLots?.[second!.id]).toMatchObject({
      quantity: 2,
      trackedInstanceUnits: 1,
    })
    const saved = stripGameTemplates(again.state)
    for (const batchInputs of [
      undefined,
      [{ ...pellets, materialId: 'unknown' }],
      [{ ...pellets, form: 'unknown' }],
      [pellets, pellets],
    ]) {
      const original = saved.fabricatedEquipmentLots![second!.id]!
      const legacy = hydrateGame({
        ...saved,
        fabricatedEquipmentLots: {
          ...saved.fabricatedEquipmentLots,
          [second!.id]: { ...original, batchInputs },
        },
      })
      expect(
        legacy.equipmentInstances?.[again.instance.instanceId]?.fabricationOrigin?.queueId
      ).toBe(second!.id)
      expect(getEquipmentInstanceBatchInputs(legacy, again.instance.instanceId)).toBeUndefined()
    }
  })

  it.each([undefined, 'unregistered', { form: 'pellet' }])(
    'keeps only the known form when a paid receipt carries %j',
    (unknownForm) => {
      const state = createStartingState()
      state.inventory = { occult_reagents: 2, pressed_sealant_pellets: 1 }
      const queued = queueFabrication(state, recipe.recipeId)
      const inputMaterials = [reagents, { ...pellets, form: unknownForm }]
      const unknownPellets = {
        materialId: pellets.materialId,
        materialName: pellets.materialName,
        quantity: pellets.quantity,
      }
      const hydrated = hydrateGame({
        ...stripGameTemplates(queued),
        productionQueue: queued.productionQueue.map((entry) => ({ ...entry, inputMaterials })),
        events: queued.events.map((event) =>
          event.type === 'production.queue_started'
            ? { ...event, payload: { ...event.payload, inputMaterials } }
            : event
        ),
      })
      expect(hydrated.productionQueue[0]?.inputMaterials).toEqual([reagents, unknownPellets])
      const started = hydrated.events.find((event) => event.type === 'production.queue_started')
      expect(started?.payload).toHaveProperty('inputMaterials', [reagents, unknownPellets])
      expect(hydrated.inventory).toEqual(queued.inventory)
    }
  )

  it('retains paid inputs across reload and completion despite recipe and catalog edits', () => {
    const state = createStartingState()
    state.inventory = { occult_reagents: 2, pressed_sealant_pellets: 1 }
    const queued = queueFabrication(state, recipe.recipeId)
    const replay = queueFabrication(hydrateGame(stripGameTemplates(state)), recipe.recipeId)
    expect(replay.inventory).toEqual(queued.inventory)
    expect(replay.productionQueue).toEqual(queued.productionQueue)
    expect(replay.events).toEqual(queued.events)
    const historicalInputs = [reagents, pellets]
    const revised = { ...recipe, inputMaterials: { occult_reagents: 3, warding_resin: 2 } }
    const lookup = vi
      .spyOn(production, 'getProductionRecipe')
      .mockImplementation((id) =>
        id === revised.recipeId
          ? revised
          : production.productionCatalog.find((candidate) => candidate.recipeId === id)
      )
    const originalMaterial = production.getProductionMaterial(pellets.materialId)!
    const materialLookup = vi
      .spyOn(production, 'getProductionMaterial')
      .mockImplementation((id) =>
        id === pellets.materialId
          ? { ...originalMaterial, name: 'Revised binder', form: 'bulk' }
          : production.productionMaterialCatalog.find((material) => material.materialId === id)
      )
    try {
      expect(production.getProductionMaterial(pellets.materialId)?.form).toBe('bulk')
      const hydrated = hydrateGame(stripGameTemplates(queued))
      expect(hydrated.productionQueue[0]?.inputMaterials).toEqual(historicalInputs)
      expect(
        hydrated.events.find((event) => event.type === 'production.queue_started')?.payload
      ).toMatchObject({ inputSnapshotVersion: 1, inputMaterials: historicalInputs })
      const completion = advanceProductionQueues(hydrated)
      const reloaded = hydrateGame(
        stripGameTemplates(appendOperationEventDrafts(completion.state, completion.eventDrafts))
      )
      expect(
        reloaded.events.find((event) => event.type === 'production.queue_completed')?.payload
      ).toMatchObject({ inputSnapshotVersion: 1, inputMaterials: historicalInputs })
      expect(reloaded.inventory.pressed_sealant_pellets).toBe(0)
      const tracked = materializeStoredOrdinaryEquipmentInstance(reloaded, recipe.outputItemId, {
        kind: 'fabricated_lot',
        fabricationQueueId: queued.productionQueue[0]!.id,
      })
      if (!tracked.ok) throw new Error(tracked.code)
      expect(getEquipmentInstanceBatchInputs(tracked.state, tracked.instance.instanceId)).toEqual(
        historicalInputs
      )
    } finally {
      materialLookup.mockRestore()
      lookup.mockRestore()
    }
  })
})
