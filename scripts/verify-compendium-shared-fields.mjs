import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const glossaryFile = new URL('../docs/glossary.md', import.meta.url)
const examplesFile = new URL(
  '../architecture/anomaly-compendium-governed-taxonomy.md',
  import.meta.url
)

// These two sections each own one simple Markdown table. Restrict the reader to
// those sections so other tables and prose cannot change the authoring check.
function rowsUnder(markdown, heading) {
  const lines = markdown.split(/\r?\n/)
  const matching = lines.flatMap((line, index) => (line.trim() === heading ? [index] : []))
  if (matching.length !== 1) return []
  const rows = []
  for (const line of lines.slice(matching[0] + 1)) {
    if (/^#{1,6}\s/.test(line)) break
    if (line.trim().startsWith('|')) {
      rows.push(
        line
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((cell) => cell.trim())
      )
    }
  }
  return rows
}

const same = (left, right) =>
  left?.length === right.length && left.every((value, index) => value === right[index])

const validDivider = (divider, count) =>
  divider?.length === count && divider.every((cell) => /^:?-{3,}:?$/.test(cell))

export function verifyCompendiumSharedFields(glossary, examples) {
  const [fieldHeader, fieldDivider, ...definitions] = rowsUnder(
    glossary,
    '### Shared compendium fields'
  )
  const fields = definitions.map(([field]) => field)
  if (
    !same(fieldHeader, ['Field', 'Meaning']) ||
    !validDivider(fieldDivider, 2) ||
    fields.length === 0 ||
    definitions.some((row) => row.length !== 2 || row.some((cell) => !cell)) ||
    new Set(fields).size !== fields.length
  ) {
    return ['The shared-fields glossary needs a unique, nonempty Field and Meaning table.']
  }

  const [header, divider, ...records] = rowsUnder(examples, '## Shared field authoring review')
  const expected = ['Example', ...fields]
  if (!same(header, expected) || !validDivider(divider, expected.length)) {
    return ['Authoring example columns must match the shared-fields glossary in order.']
  }
  if (records.length < 2) return ['The authoring review needs at least two worked examples.']

  const issues = []
  const seen = new Set()
  for (const [index, row] of records.entries()) {
    const [name] = row
    if (row.length !== expected.length || row.some((cell) => !cell)) {
      issues.push(
        'Example row ' + (index + 1) + ' must name the example and supply every shared field.'
      )
    }
    if (name && seen.has(name)) issues.push('Duplicate worked example: ' + name)
    if (name) seen.add(name)
  }
  return issues
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const issues = verifyCompendiumSharedFields(
      readFileSync(glossaryFile, 'utf8'),
      readFileSync(examplesFile, 'utf8')
    )
    for (const issue of issues) console.error(issue)
    if (issues.length) process.exitCode = 1
    else console.log('Compendium worked examples use the governed shared fields.')
  } catch (error) {
    console.error('Could not read the compendium authoring sources:', error.message)
    process.exitCode = 1
  }
}
