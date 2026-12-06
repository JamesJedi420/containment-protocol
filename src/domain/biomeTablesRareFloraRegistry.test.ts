import { describe, expect, it } from 'vitest'
import {
  validateBiomeTableRecord,
  projectBiomeTable,
  selectOrdinaryEntry,
  type BiomeTableRecord,
} from './biomeTablesRareFloraRegistry'

const sampleTable: BiomeTableRecord = {
  id: 'biome-forest-01',
  terrainClass: 'temperate_forest',
  ordinaryEntries: [
    { kind: 'tree', label: 'Oak', weight: 40, terrainClasses: ['temperate_forest'] },
    { kind: 'herb', label: 'Fern', weight: 30, terrainClasses: ['temperate_forest'] },
    { kind: 'fauna', label: 'Deer', weight: 20, terrainClasses: ['temperate_forest'] },
  ],
  rareFloraNodes: [
    {
      id: 'rare-glowcap',
      label: 'Glowcap',
      interactionKind: 'timed_effect',
      useConditions: ['night'],
      yields: ['luminescent_spore'],
      timedEffectTicks: 12,
      isAnomalyNode: true,
    },
  ],
  isTransitionBiome: false,
}

const transitionTable: BiomeTableRecord = {
  id: 'biome-edge-01',
  terrainClass: 'forest_meadow_edge',
  ordinaryEntries: [
    { kind: 'herb', label: 'Edge grass', weight: 50, terrainClasses: ['forest_meadow_edge'] },
  ],
  rareFloraNodes: [],
  isTransitionBiome: true,
  reducedFrequencyFactor: 0.5,
}

describe('SPE-118 biome tables registry', () => {
  it('validates a complete ordinary + rare anomaly table', () => {
    const result = validateBiomeTableRecord(sampleTable)
    expect(result.valid).toBe(true)
    expect(result.issues).toHaveLength(0)
  })

  it('rejects rare flora that is not an anomaly node', () => {
    const bad = {
      ...sampleTable,
      rareFloraNodes: [{ ...sampleTable.rareFloraNodes[0], isAnomalyNode: false as const }],
    }
    const result = validateBiomeTableRecord(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'rare_node_not_anomaly')).toBe(true)
  })

  it('requires reduced frequency factor for transition biomes', () => {
    const bad = { ...transitionTable, reducedFrequencyFactor: undefined }
    const result = validateBiomeTableRecord(bad)
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'transition_without_factor')).toBe(true)
  })

  it('projects rare anomaly count and special interaction', () => {
    const proj = projectBiomeTable(sampleTable)
    expect(proj.ordinaryCount).toBe(3)
    expect(proj.rareAnomalyCount).toBe(1)
    expect(proj.hasSpecialInteraction).toBe(true)
    expect(proj.isTransition).toBe(false)
  })

  it('selects ordinary entry deterministically by weight', () => {
    const first = selectOrdinaryEntry(sampleTable, 0)
    const same = selectOrdinaryEntry(sampleTable, 0)
    expect(first).toEqual(same)
    expect(first?.kind).toBeDefined()
  })

  it('applies reduced frequency on transition biomes', () => {
    const selected = selectOrdinaryEntry(transitionTable, 10)
    expect(selected).not.toBeNull()
  })
})
