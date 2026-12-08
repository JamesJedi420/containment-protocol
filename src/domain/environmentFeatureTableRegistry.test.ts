import { describe, expect, it } from 'vitest'
import {
  selectFeature,
  validateEnvironmentFeature,
  ORDINARY_URBAN_TABLE,
  RARE_RESIDUE_TABLE,
  ENVIRONMENT_FEATURE_TABLES,
} from './environmentFeatureTableRegistry'

describe('environmentFeatureTableRegistry', () => {
  it('validates a multi-affordance ordinary feature', () => {
    const result = validateEnvironmentFeature(ORDINARY_URBAN_TABLE.features[0])
    expect(result.valid).toBe(true)
    expect(result.issues).toEqual([])
  })

  it('rejects unknown affordance', () => {
    const result = validateEnvironmentFeature({
      id: 'env-feature:bad',
      environmentClass: 'ordinary_urban',
      label: 'bad',
      affordances: ['not_a_real_affordance'],
      operationalNote: 'note',
    })
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.code === 'unknown_affordance')).toBe(true)
  })

  it('selects deterministically by seed', () => {
    const a = selectFeature(ORDINARY_URBAN_TABLE, 0)
    const b = selectFeature(ORDINARY_URBAN_TABLE, 2)
    expect(a?.selectedIndex).toBe(0)
    expect(b?.selectedIndex).toBe(0)
    expect(a?.feature.id).toBe(ORDINARY_URBAN_TABLE.features[0].id)
  })

  it('rare micro-table has fewer features than ordinary', () => {
    expect(RARE_RESIDUE_TABLE.features.length).toBeLessThan(ORDINARY_URBAN_TABLE.features.length)
    expect(RARE_RESIDUE_TABLE.isRareMicroTable).toBe(true)
  })

  it('exposes both beneficial and hazard affordances on one feature', () => {
    const feature = RARE_RESIDUE_TABLE.features[0]
    expect(feature.affordances).toContain('resource_access')
    expect(feature.affordances).toContain('contamination')
  })

  it('tables are distinct by class', () => {
    const classes = ENVIRONMENT_FEATURE_TABLES.map((t) => t.environmentClass)
    expect(new Set(classes).size).toBe(classes.length)
  })
})
