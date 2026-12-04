import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { verifyCompendiumSharedFields } from './verify-compendium-shared-fields.mjs'

const glossary = readFileSync(new URL('../docs/glossary.md', import.meta.url), 'utf8')
const examples = readFileSync(
  new URL('../architecture/anomaly-compendium-governed-taxonomy.md', import.meta.url),
  'utf8'
)

test('the actual authoring examples reuse the shared glossary on LF and CRLF', () => {
  assert.deepEqual(verifyCompendiumSharedFields(glossary, examples), [])
  assert.deepEqual(
    verifyCompendiumSharedFields(
      glossary.replace(/\r?\n/g, '\r\n'),
      examples.replace(/\r?\n/g, '\r\n')
    ),
    []
  )
})

test('worked examples preserve the documented hardness ordering and same-tier reuse', () => {
  const tableRows = examples
    .split(/\r?\n/)
    .filter((line) => line.startsWith('|'))
    .map((line) =>
      line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim())
    )
  const durabilityColumn = tableRows.find(([name]) => name === 'Example')?.indexOf('Durability')
  assert.ok(durabilityColumn > 0, 'the example table must have a Durability column')

  const hardnessTier = (name) => {
    const row = tableRows.find(([example]) => example === name)
    const tier = row?.[durabilityColumn]?.match(/^Hardness tier (\d+)$/)?.[1]
    assert.ok(tier, name + ' must have an explicit hardness tier')
    return Number(tier)
  }

  const moth = hardnessTier('Gloamglass Moth')
  const wader = hardnessTier('Archive Wader')
  const stag = hardnessTier('Beacon Stag')

  assert.equal(moth, 3)
  assert.equal(wader, 6)
  assert.ok(moth < wader)
  assert.equal(wader, stag)
})

test('worked examples follow the field label defined by the glossary', () => {
  const governedLabel = /\| Encounter band(?= +\|)/
  const fixtureLabel = '| Encounter band fixture'
  const revisedGlossary = glossary.replace(governedLabel, fixtureLabel)
  const revisedExamples = examples.replace(governedLabel, fixtureLabel)
  assert.notEqual(revisedGlossary, glossary, 'the glossary fixture must change the governed label')
  assert.notEqual(revisedExamples, examples, 'the example fixture must change its column label')

  assert.deepEqual(verifyCompendiumSharedFields(revisedGlossary, examples), [
    'Authoring example columns must match the shared-fields glossary in order.',
  ])
  assert.deepEqual(verifyCompendiumSharedFields(revisedGlossary, revisedExamples), [])
})

test('display labels drift when a shared column is renamed', () => {
  assert.deepEqual(
    verifyCompendiumSharedFields(glossary, examples.replace('| Encounter band |', '| Situation |')),
    ['Authoring example columns must match the shared-fields glossary in order.']
  )
})

test('examples cannot silently omit governed values', () => {
  assert.deepEqual(
    verifyCompendiumSharedFields(glossary, examples.replace('| Fluttering', '|          ')),
    ['Example row 1 must name the example and supply every shared field.']
  )
})

test('repeated example identity is flagged deterministically', () => {
  assert.deepEqual(
    verifyCompendiumSharedFields(
      glossary,
      examples.replace('| Archive Wader', '| Gloamglass Moth')
    ),
    ['Duplicate worked example: Gloamglass Moth']
  )
})

test('missing or duplicate canonical sections fail closed', () => {
  const expected = ['The shared-fields glossary needs a unique, nonempty Field and Meaning table.']
  assert.deepEqual(verifyCompendiumSharedFields('', examples), expected)
  assert.deepEqual(
    verifyCompendiumSharedFields(glossary + '\n### Shared compendium fields\n', examples),
    expected
  )
})
