import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { CaseContinuityLedgerRecord } from '../domain/caseContinuityLedgerRegistry'
import {
  createCaseContinuityLedgerRecord,
  validateCaseContinuityLedgerRegistry,
} from '../domain/caseContinuityLedgerRegistry'

function baseRecord(
  overrides: Partial<CaseContinuityLedgerRecord> = {}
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
      })
    ).toThrow(/continuityEntryKind is invalid/)
  })

  it('rejects empty entryId', () => {
    expect(() =>
      createCaseContinuityLedgerRecord({
        entryId: '   ',
        continuityEntryKind: 'person',
        unresolvedClueRefs: [],
      })
    ).toThrow(/entryId is required/)
  })

  it('rejects a missing list instead of treating it as explicitly empty', () => {
    expect(() =>
      // @ts-expect-error A runtime caller omitted the required clue list.
      createCaseContinuityLedgerRecord({ entryId: 'cont:a', continuityEntryKind: 'clue' })
    ).toThrow(/unresolvedClueRefs is required/)
  })

  it('rejects a blank reference even alongside a valid clue', () => {
    expect(() => baseRecord({ unresolvedClueRefs: ['clue:a', '  '] })).toThrow(
      /unresolvedClueRef is required/
    )
  })

  it('rejects a missing clue in a sparse list instead of freezing an invalid record', () => {
    const unresolvedClueRefs = new Array<string>(1)
    expect(() => baseRecord({ unresolvedClueRefs })).toThrow(
      /^case continuity unresolvedClueRef is required$/
    )
  })

  it('trims valid references without changing their order', () => {
    const record = baseRecord({ unresolvedClueRefs: [' clue:b ', 'clue:a'] })
    expect(record.unresolvedClueRefs).toEqual(['clue:b', 'clue:a'])
  })

  it('reports duplicate entryId', () => {
    const a = baseRecord({ entryId: 'cont:dup' })
    const b = baseRecord({ entryId: 'cont:dup', continuityEntryKind: 'site' })
    const result = validateCaseContinuityLedgerRegistry([a, b])
    expect(result.valid).toBe(false)
    expect(result.issues).toEqual(['duplicate entryId: cont:dup'])
  })

  it('reports missing and non-array clue lists and continues validating later records', () => {
    const result = validateCaseContinuityLedgerRegistry([
      // @ts-expect-error A raw record omitted the required list.
      { entryId: 'cont:a', continuityEntryKind: 'clue' },
      // @ts-expect-error An iterable string is not a list of references.
      { entryId: 'cont:b', continuityEntryKind: 'clue', unresolvedClueRefs: 'clue:a' },
      { entryId: 'cont:c', continuityEntryKind: 'clue', unresolvedClueRefs: [' '] },
    ])
    expect(result).toEqual({
      valid: false,
      issues: [
        'cont:a: unresolvedClueRefs is required',
        'cont:b: unresolvedClueRefs is required',
        'cont:c: empty unresolvedClueRef',
      ],
    })
  })

  it('reports absent IDs and non-string clues without coercing them into identities', () => {
    const result = validateCaseContinuityLedgerRegistry([
      // @ts-expect-error A raw record omitted its required ID.
      { continuityEntryKind: 'clue', unresolvedClueRefs: [] },
      // @ts-expect-error A raw reference is not a string.
      { entryId: 'cont:a', continuityEntryKind: 'clue', unresolvedClueRefs: [null] },
    ])
    expect(result).toEqual({
      valid: false,
      issues: ['missing entryId', 'cont:a: empty unresolvedClueRef'],
    })
  })

  it('reports each missing ID without treating blanks as duplicates or skipping clues', () => {
    const record = baseRecord()
    const result = validateCaseContinuityLedgerRegistry([
      { ...record, entryId: '' },
      { ...record, entryId: '  ', unresolvedClueRefs: ['clue:a', ' clue:a '] },
    ])
    expect(result.valid).toBe(false)
    expect(result.issues).toEqual([
      'missing entryId',
      'missing entryId',
      'record without entryId: duplicate unresolvedClueRef clue:a',
    ])
  })

  it('reports blank clues individually without counting them as duplicate references', () => {
    const record = { ...baseRecord(), entryId: 'cont:a', unresolvedClueRefs: ['', '  '] }
    expect(validateCaseContinuityLedgerRegistry([record])).toEqual({
      valid: false,
      issues: ['cont:a: empty unresolvedClueRef', 'cont:a: empty unresolvedClueRef'],
    })
  })

  it('reports duplicate unresolved clue refs on one record', () => {
    const record = baseRecord({
      unresolvedClueRefs: ['clue:same', 'clue:same'],
    })
    const result = validateCaseContinuityLedgerRegistry([record])
    expect(result.valid).toBe(false)
    expect(result.issues).toEqual(['cont:person-alpha: duplicate unresolvedClueRef clue:same'])
  })

  it('detects duplicate entry IDs before records pass through the constructor', () => {
    const record = baseRecord({ entryId: 'cont:a' })
    const padded = { ...record, entryId: ' cont:a ' }
    expect(validateCaseContinuityLedgerRegistry([record, padded])).toEqual({
      valid: false,
      issues: ['duplicate entryId: cont:a'],
    })
  })

  it('detects duplicate trimmed clue references within a raw record', () => {
    const record = {
      ...baseRecord({ entryId: 'cont:a' }),
      unresolvedClueRefs: ['clue:a', ' clue:a '],
    }
    expect(validateCaseContinuityLedgerRegistry([record])).toEqual({
      valid: false,
      issues: ['cont:a: duplicate unresolvedClueRef clue:a'],
    })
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
    const source = readFileSync(
      resolve(import.meta.dirname, '../domain/caseContinuityLedgerRegistry.ts'),
      'utf8'
    )
    expect(source).not.toMatch(/^\s*import\b/m)
    expect(source).not.toMatch(/\bfrom\s*['"]/)
    expect(source).not.toMatch(/liveRegistry/)
    expect(source).not.toMatch(/GameState/)
  })
})
