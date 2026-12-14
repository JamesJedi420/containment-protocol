import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CaseContinuityLedgerRecord } from '../domain/caseContinuityLedgerRegistry'
import {
  createCaseContinuityLedgerRecord,
  validateCaseContinuityLedgerRegistry,
} from '../domain/caseContinuityLedgerRegistry'

function baseRecord(
  overrides: Partial<CaseContinuityLedgerRecord> = {},
): CaseContinuityLedgerRecord {
  return createCaseContinuityLedgerRecord({
    entryId: 'cont:person-alpha',
    continuityEntryKind: 'person',
    mapSketchRef: 'sketch:wing-3',
    unresolvedClueRefs: ['clue:trace-7', 'clue:photo-2'],
    label: 'Recurring contact Alpha',
    ...overrides,
  })
}

describe('caseContinuityLedgerRegistry slice 1 (SPE-2171)', () => {
  it('represents the three documented fields', () => {
    const record = baseRecord()
    expect(record.continuityEntryKind).toBe('person')
    expect(record.mapSketchRef).toBe('sketch:wing-3')
    expect(record.unresolvedClueRefs).toEqual(['clue:trace-7', 'clue:photo-2'])
  })

  it('distinguishes different continuity-entry kinds', () => {
    const person = baseRecord({ entryId: 'cont:person', continuityEntryKind: 'person' })
    const site = baseRecord({ entryId: 'cont:site', continuityEntryKind: 'site' })
    const fact = baseRecord({
      entryId: 'cont:fact',
      continuityEntryKind: 'player_seeded_fact',
      unresolvedClueRefs: [],
    })

    expect(person.continuityEntryKind).not.toBe(site.continuityEntryKind)
    expect(fact.continuityEntryKind).toBe('player_seeded_fact')
    expect(validateCaseContinuityLedgerRegistry([person, site, fact]).valid).toBe(true)
  })

  it('keeps unresolved clue references distinct from entry kind and map sketch', () => {
    const record = baseRecord({
      continuityEntryKind: 'clue',
      mapSketchRef: undefined,
      unresolvedClueRefs: ['clue:only'],
    })
    expect(record.continuityEntryKind).toBe('clue')
    expect(record.mapSketchRef).toBeUndefined()
    expect(record.unresolvedClueRefs).toEqual(['clue:only'])
  })

  it('rejects invalid continuityEntryKind', () => {
    expect(() =>
      createCaseContinuityLedgerRecord({
        entryId: 'bad',
        continuityEntryKind: 'unknown' as 'person',
        unresolvedClueRefs: [],
      }),
    ).toThrow(/continuityEntryKind is invalid/)
  })

  it('rejects empty entryId', () => {
    expect(() =>
      createCaseContinuityLedgerRecord({
        entryId: '   ',
        continuityEntryKind: 'person',
        unresolvedClueRefs: [],
      }),
    ).toThrow(/entryId is required/)
  })

  it('reports duplicate entryId', () => {
    const a = baseRecord({ entryId: 'cont:dup' })
    const b = baseRecord({ entryId: 'cont:dup', continuityEntryKind: 'site' })
    const result = validateCaseContinuityLedgerRegistry([a, b])
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.includes('duplicate entryId'))).toBe(true)
  })

  it('reports duplicate unresolved clue refs on one record', () => {
    const record = baseRecord({
      unresolvedClueRefs: ['clue:same', 'clue:same'],
    })
    const result = validateCaseContinuityLedgerRegistry([record])
    expect(result.valid).toBe(false)
    expect(result.issues.some((i) => i.includes('duplicate unresolvedClueRef'))).toBe(true)
  })

  it('accepts empty unresolved clue list', () => {
    const record = baseRecord({ unresolvedClueRefs: [] })
    expect(validateCaseContinuityLedgerRegistry([record]).valid).toBe(true)
  })

  it('byte-stable repeated validation', () => {
    const records = [baseRecord()]
    const first = JSON.stringify(validateCaseContinuityLedgerRegistry(records))
    const second = JSON.stringify(validateCaseContinuityLedgerRegistry(records))
    expect(first).toBe(second)
  })

  it('does not mutate inputs', () => {
    const raw = {
      entryId: 'cont:raw',
      continuityEntryKind: 'theme' as const,
      unresolvedClueRefs: ['clue:a'],
    }
    const before = structuredClone(raw)
    createCaseContinuityLedgerRecord(raw)
    expect(raw).toEqual(before)
  })

  it('module does not import GameState, React/UI, or live registry modules', () => {
    const source = readFileSync(resolve('src/domain/caseContinuityLedgerRegistry.ts'), 'utf8')
    expect(source).not.toMatch(/^import\b/m)
    expect(source).not.toMatch(/from ['"]react/)
    expect(source).not.toMatch(/liveRegistry/)
    expect(source).not.toMatch(/GameState/)
  })
})
