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
