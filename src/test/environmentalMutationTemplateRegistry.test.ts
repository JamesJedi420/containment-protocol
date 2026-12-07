import { describe, expect, it } from 'vitest'
import {
  applyRegionalMutationOverlay,
  createEnvironmentalMutationTemplate,
  createMutationEffect,
  validateEnvironmentalMutationRegistry,
  type EnvironmentalMutationTemplate,
} from '../domain/environmentalMutationTemplateRegistry'

describe('SPE-546 environmental mutation template registry', () => {
  const wolfBaseline = createEnvironmentalMutationTemplate({
    templateId: 'shadow-wolf-overlay',
    label: 'Shadow Wolf Overlay',
    scale: 'medium',
    effects: [
      createMutationEffect({ kind: 'attack', label: 'shadow bite', magnitude: 2 }),
      createMutationEffect({ kind: 'sense', label: 'darkvision', magnitude: 1 }),
      createMutationEffect({ kind: 'ecology', label: 'nocturnal pack', magnitude: 1 }),
    ],
    createsDependency: false,
    majorBehaviorDrift: true,
  })

  const valleyTemplates: EnvironmentalMutationTemplate[] = [
    wolfBaseline,
    createEnvironmentalMutationTemplate({
      templateId: 'thorn-deer-overlay',
      label: 'Thorn Deer Overlay',
      scale: 'medium',
      effects: [
        createMutationEffect({ kind: 'resistance', label: 'thorn hide', magnitude: 1 }),
        createMutationEffect({ kind: 'behavior', label: 'aggressive graze', magnitude: 2, dependency: 'thorn-plants' }),
      ],
      createsDependency: true,
      majorBehaviorDrift: true,
    }),
    createEnvironmentalMutationTemplate({
      templateId: 'swarm-vermin-overlay',
      label: 'Swarm Vermin Overlay',
      scale: 'swarm',
      effects: [
        createMutationEffect({ kind: 'attack', label: 'swarm bite', magnitude: 1 }),
        createMutationEffect({ kind: 'movement', label: 'rapid scurry', magnitude: 1 }),
      ],
      createsDependency: false,
      majorBehaviorDrift: false,
    }),
  ]

  it('creates a reusable overlay that changes combat and ecology', () => {
    expect(wolfBaseline.effects.some((e) => e.kind === 'attack')).toBe(true)
    expect(wolfBaseline.effects.some((e) => e.kind === 'ecology')).toBe(true)
    expect(wolfBaseline.majorBehaviorDrift).toBe(true)
  })

  it('applies several related packages across multiple species in a region', () => {
    const applied = applyRegionalMutationOverlay(
      {
        regionId: 'anomalous-valley',
        templateIds: ['shadow-wolf-overlay', 'thorn-deer-overlay'],
        speciesBaselines: ['wolf', 'deer'],
      },
      valleyTemplates,
    )
    expect(applied.appliedTemplates).toHaveLength(2)
    expect(applied.speciesBaselines).toEqual(['wolf', 'deer'])
    expect(applied.hasMajorDrift).toBe(true)
  })

  it('detects dependency and major behavior drift', () => {
    const applied = applyRegionalMutationOverlay(
      {
        regionId: 'thorn-woods',
        templateIds: ['thorn-deer-overlay'],
        speciesBaselines: ['deer'],
      },
      valleyTemplates,
    )
    expect(applied.hasDependency).toBe(true)
    expect(applied.hasMajorDrift).toBe(true)
  })

  it('validates registry uniqueness', () => {
    const errors = validateEnvironmentalMutationRegistry(valleyTemplates)
    expect(errors).toEqual([])
    const dup = [...valleyTemplates, valleyTemplates[0]!]
    expect(validateEnvironmentalMutationRegistry(dup).length).toBeGreaterThan(0)
  })

  it('fails closed on unknown template or empty application', () => {
    expect(() =>
      applyRegionalMutationOverlay(
        {
          regionId: 'bad',
          templateIds: ['missing'],
          speciesBaselines: ['wolf'],
        },
        valleyTemplates,
      ),
    ).toThrow(/unknown mutation template/)
    expect(() =>
      applyRegionalMutationOverlay(
        {
          regionId: 'empty',
          templateIds: [],
          speciesBaselines: ['wolf'],
        },
        valleyTemplates,
      ),
    ).toThrow(/at least one template/)
  })
})
