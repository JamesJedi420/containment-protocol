import { describe, expect, it } from 'vitest'
import { parseRunExport } from '../app/store/runTransfer'
import { loadGameSave, serializeGameSave } from '../app/store/saveSystem'
import { createStartingState } from '../data/startingState'
import { advanceWeek } from '../domain/sim/advanceWeek'
import { materializeStoredOrdinaryEquipmentInstance } from '../domain/sim/equipment'
import {
  createMaintenanceCampaignFixture,
  createSupportShortfallCampaignFixture,
  exportSupportCampaignFixture,
  MAINTENANCE_FIXTURE_ITEMS,
  SUPPORT_FIXTURE_CASE_IDS,
} from './helpers/supportCampaignFixtures'

describe('SPE-3352 supported institutional campaign fixtures', () => {
  it('imports maintenance inputs unchanged and resumes the delayed queue after reload', () => {
    const game = parseRunExport(exportSupportCampaignFixture(createMaintenanceCampaignFixture()))
    expect(game.damagedEquipmentQueue).toEqual(MAINTENANCE_FIXTURE_ITEMS)
    expect(game.agency?.maintenanceSpecialistsAvailable).toBe(2)
    for (const id of MAINTENANCE_FIXTURE_ITEMS) expect(game.inventory[id]).toBe(1)

    const first = advanceWeek(game)
    expect(first.gameOver).toBe(false)
    expect(first.damagedEquipmentQueue).toEqual(MAINTENANCE_FIXTURE_ITEMS.slice(2))
    const report = first.reports.find((entry) => entry.week === game.week)!
    const note = report.notes.find((entry) => entry.type === 'system.equipment_recovered')!
    expect(note.content).toBe(
      'Equipment maintenance recovered 2 item(s); 3 item(s) remain delayed.'
    )
    expect(note.metadata).toMatchObject({
      recoveredCount: 2,
      delayedCount: 3,
      maintenanceCapacity: 2,
    })

    function expectRejectedStock(
      state: typeof first,
      item: 'signal_jammers' | 'emf_sensors',
      code: 'damaged_stock_ambiguity' | 'inventory_unavailable'
    ) {
      const inventory = { ...state.inventory }
      const instances = structuredClone(state.equipmentInstances ?? {})
      const result = materializeStoredOrdinaryEquipmentInstance(state, item)
      expect(result).toMatchObject({ ok: false, code })
      expect(result.state.inventory).toEqual(inventory)
      expect(result.state.equipmentInstances ?? {}).toEqual(instances)
      expect(state.inventory).toEqual(inventory)
      expect(state.equipmentInstances ?? {}).toEqual(instances)
      return result.state
    }

    expect(first.inventory.signal_jammers).toBe(1)
    expectRejectedStock(first, 'signal_jammers', 'damaged_stock_ambiguity')

    const loaded = loadGameSave(serializeGameSave(first))
    expect(loaded.damagedEquipmentQueue).toEqual(first.damagedEquipmentQueue)
    expect(loaded.agency?.maintenanceSpecialistsAvailable).toBe(2)
    expect(
      loaded.reports
        .find((entry) => entry.week === report.week)
        ?.notes.find((entry) => entry.type === 'system.equipment_recovered')?.content
    ).toBe(note.content)
    expect(loaded.inventory.signal_jammers).toBe(1)
    expectRejectedStock(loaded, 'signal_jammers', 'damaged_stock_ambiguity')

    const second = advanceWeek(loaded)
    expect(second.gameOver).toBe(false)
    expect(second.damagedEquipmentQueue).toEqual(MAINTENANCE_FIXTURE_ITEMS.slice(4))
    const jammerStock = second.inventory.signal_jammers
    expect(jammerStock).toBe(1)
    const recovered = materializeStoredOrdinaryEquipmentInstance(second, 'signal_jammers')
    if (!recovered.ok) throw new Error(`Expected recovered jammer to materialize: ${recovered.code}`)
    expect(recovered.state.inventory.signal_jammers).toBe(jammerStock - 1)
    const jammers = Object.values(recovered.state.equipmentInstances ?? {}).filter(
      (instance) => instance.definitionId === 'signal_jammers'
    )
    expect(jammers).toEqual([recovered.instance])
    expect(recovered.instance).toMatchObject({
      condition: 'operational',
      location: { state: 'stored' },
    })

    expect(recovered.state.inventory.emf_sensors).toBe(1)
    expect(recovered.state.damagedEquipmentQueue).toContain('emf_sensors')
    const afterSensor = expectRejectedStock(recovered.state, 'emf_sensors', 'damaged_stock_ambiguity')
    expectRejectedStock(afterSensor, 'signal_jammers', 'inventory_unavailable')
  })

  it('imports ordinary support inputs and preserves the actual causal result in report history', () => {
    const fixture = createSupportShortfallCampaignFixture()
    const game = parseRunExport(exportSupportCampaignFixture(fixture))
    expect(game.config).toEqual(createStartingState().config)
    expect(game.agency?.supportAvailable).toBe(1)
    for (const id of SUPPORT_FIXTURE_CASE_IDS) {
      expect(game.cases[id]).toMatchObject({
        difficulty: fixture.cases[id].difficulty,
        weights: fixture.cases[id].weights,
        assignedTeamIds: fixture.cases[id].assignedTeamIds,
        status: 'in_progress',
        weeksRemaining: 1,
      })
    }

    const first = advanceWeek(game)
    expect(first.gameOver).toBe(false)
    expect(first.agency?.supportAvailable).toBe(0)
    const shortfallIds = SUPPORT_FIXTURE_CASE_IDS.filter((id) => first.cases[id].supportShortfall)
    expect(shortfallIds).toHaveLength(1)
    const report = first.reports.find((entry) => entry.week === game.week)!
    expect(report.notes.filter((entry) => entry.type === 'support.shortfall')).toHaveLength(1)
    const result = report.caseSnapshots?.[shortfallIds[0]].missionResult
    expect(result?.explanationNotes).toContain('Support shortfall: degraded to partial.')
    expect(result?.outcome).toBe('partial')

    const loaded = loadGameSave(serializeGameSave(first))
    expect(loaded.agency?.supportAvailable).toBe(0)
    const loadedReport = loaded.reports.find((entry) => entry.week === report.week)!
    expect(loadedReport.partialCases).toContain(shortfallIds[0])
    expect(loadedReport.notes.find((entry) => entry.type === 'support.shortfall')?.content).toBe(
      report.notes.find((entry) => entry.type === 'support.shortfall')?.content
    )
    expect(loadedReport.caseSnapshots?.[shortfallIds[0]].missionResult?.outcome).toBe(
      result?.outcome
    )
    expect(loadedReport.caseSnapshots?.[shortfallIds[0]].missionResult?.explanationNotes).toEqual(
      result?.explanationNotes
    )
    // The live shortfall flag is week-local and hydration deliberately clears it.
    // Historical explanation and outcome, rather than that flag, are the contract.
    expect(loaded.cases[shortfallIds[0]].supportShortfall).toBeUndefined()
    expect(advanceWeek(loaded).week).toBe(first.week + 1)
  })
})
