import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  compareMakeOrAcquire,
  buildPathOptions,
  type ComparisonConstraints,
} from '../domain/makeOrAcquireComparisonRegistry'

function baseConstraints(
  overrides: Partial<ComparisonConstraints> = {}
): ComparisonConstraints {
  return {
    availableStaffHours: 10,
    availableMaterials: 5,
    supplierLeadWeeks: 2,
    maxAcceptableCost: 100,
    requiredGrade: 'standard',
    ...overrides,
  }
}

describe('makeOrAcquireComparisonRegistry slice 1 (SPE-3808)', () => {
  it('builds both path options deterministically', () => {
    const { workshop, supplier } = buildPathOptions(baseConstraints(), 'gear:field_plate')
    expect(workshop.path).toBe('workshop_make')
    expect(workshop.delayedReceipt).toBe(false)
    expect(supplier.path).toBe('supplier_acquire')
    expect(supplier.delayedReceipt).toBe(true)
    expect(workshop.resultingGrade).toBe('standard')
  })

  it('prefers workshop when both viable and workshop is lower cost', () => {
    const result = compareMakeOrAcquire(baseConstraints(), 'gear:field_plate')
    expect(result.preferredPath).toBe('workshop_make')
    expect(result.valid).toBe(true)
    expect(result.reason).toContain('workshop')
  })

  it('prefers supplier when staff hours insufficient for workshop', () => {
    const result = compareMakeOrAcquire(
      baseConstraints({ availableStaffHours: 4 }),
      'gear:field_plate'
    )
    expect(result.preferredPath).toBe('supplier_acquire')
    expect(result.workshopOption.staffHoursRequired).toBeGreaterThan(4)
  })

  it('returns neither when both exceed max cost', () => {
    const result = compareMakeOrAcquire(
      baseConstraints({ maxAcceptableCost: 30 }),
      'gear:field_plate'
    )
    expect(result.preferredPath).toBeNull()
    expect(result.valid).toBe(false)
    expect(result.reason).toContain('neither')
  })

  it('reverses preference when constraint changes (staff shortage)', () => {
    const withStaff = compareMakeOrAcquire(baseConstraints(), 'out')
    const withoutStaff = compareMakeOrAcquire(
      baseConstraints({ availableStaffHours: 0 }),
      'out'
    )
    expect(withStaff.preferredPath).toBe('workshop_make')
    expect(withoutStaff.preferredPath).toBe('supplier_acquire')
  })

  it('rejects invalid constraints', () => {
    expect(() =>
      compareMakeOrAcquire(baseConstraints({ availableStaffHours: -1 }), 'out')
    ).toThrow(/availableStaffHours/)
    expect(() => compareMakeOrAcquire(baseConstraints(), '   ')).toThrow(/outputId/)
  })

  it('does not mutate inputs', () => {
    const constraints = baseConstraints()
    const before = structuredClone(constraints)
    compareMakeOrAcquire(constraints, 'gear:field_plate')
    expect(constraints).toEqual(before)
  })

  it('module does not import GameState, React/UI, or live modules', () => {
    const source = readFileSync(
      resolve(import.meta.dirname, '../domain/makeOrAcquireComparisonRegistry.ts'),
      'utf8'
    )
    expect(source).not.toMatch(/^\s*import\b/m)
    expect(source).not.toMatch(/\bfrom\s*['"]/)
    expect(source).not.toMatch(/GameState/)
  })
})
