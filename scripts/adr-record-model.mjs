const requiredFields = [
  'Status',
  'Date',
  'Decision',
  'Context',
  'Rationale',
  'Rejected alternatives',
  'Affected systems',
  'Linear owner',
  'Implementation evidence',
  'Supersedes',
  'Superseded by',
]

const filenamePattern = /^(\d{4})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/
const fieldPattern = /^- \*\*([^*:]+)(?::\*\*|\*\*:)[ \t]*(.*)$/
const standaloneComments = /^ ?(?:<!--(?:(?!-->)[\s\S])*-->[ \t]*)+$/gm
const supersessionFields = ['Supersedes', 'Superseded by']
const supersessionReference =
  /(?:^|[\s,])(?:\[[^\]\n]+\]\(((?:\.\/|docs\/adr\/)?([^/\s()]+))\)\.?|(\d{4}|`\d{4}`))(?=[\s,]|$)/g
const terminalListPunctuation = /((?:^|,)\s*\d+)[.!?;:]$/
const malformedSupersessionRemainder =
  /[\[\]\x60]|(?:^|[\s,])\S+\.md\b|(?:^|,)\s*\d+\s*(?=,|$)|(?:^|,)\s*none(?:\s*(?:[,.;]|$))/i
const statuses = new Set(['Accepted', 'Superseded', 'Deprecated'])

function readFields(lines, diagnostics) {
  const fields = new Map()
  let currentField

  for (const line of lines) {
    const field = fieldPattern.exec(line)
    if (field) {
      const [, name, value] = field
      if (fields.has(name) && requiredFields.includes(name)) {
        diagnostics.push({ code: 'duplicate-field', message: `Duplicate field: ${name}` })
      }
      currentField = [value.trim()]
      fields.set(name, currentField)
    } else if (!line.trim()) {
      continue
    } else if (currentField && /^(?: {2,}|\t)/.test(line)) {
      currentField.push(line.trim())
    } else {
      break
    }
  }

  return Object.fromEntries(
    requiredFields.map((name) => [name, (fields.get(name) ?? []).filter(Boolean).join('\n')])
  )
}

function isCalendarDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const parsed = new Date(`${date}T00:00:00Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
}

function withoutComments(value) {
  let text = ''
  let cursor = 0
  let start = value.indexOf('<!--')
  while (start !== -1) {
    const end = value.indexOf('-->', start + 4)
    if (end === -1) break
    // Complete comments separate tokens. Scan the original field only.
    text += value.slice(cursor, start) + ' '
    cursor = end + 3
    start = value.indexOf('<!--', cursor)
  }
  return (text + value.slice(cursor)).trim()
}

function readSupersessionTargets(fields, diagnostics) {
  const targets = []
  for (const field of supersessionFields) {
    const value = withoutComments(fields[field])
    if (!value || value === 'none') continue

    const fieldTargets = []
    // Give reference extraction and malformed-item checks the same final list boundary.
    const declaration = value.replace(terminalListPunctuation, '$1')
    const remainder = declaration.replace(
      supersessionReference,
      (match, destination, filename, number) => {
        if (number) {
          fieldTargets.push({ field, id: number.replaceAll('`', '') })
        } else if (filenamePattern.test(filename)) {
          fieldTargets.push({ field, destination })
        } else {
          return match
        }
        return match.startsWith(',') ? ',' : ' '
      }
    )
    // Prose may accompany references; bare numbers occupying a list item are declarations.
    if (!fieldTargets.length || malformedSupersessionRemainder.test(remainder)) {
      diagnostics.push({
        code: 'invalid-supersession-reference',
        message: `${field} must contain valid ADR references or be none`,
      })
    } else {
      targets.push(...fieldTargets)
    }
  }
  return targets
}

export function parseAdrRecord(filename, source) {
  const diagnostics = []
  const filenameMatch = filenamePattern.exec(filename)
  if (!filenameMatch) {
    diagnostics.push({ code: 'invalid-filename', message: 'Expected NNNN-kebab-case-title.md' })
  }

  const lines = source.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/)
  const titleIndex = lines.findIndex((line) => line.trim())
  const title = /^#\s+(.+)$/.exec(lines[titleIndex] ?? '')?.[1].trim() ?? ''
  if (!title) {
    diagnostics.push({ code: 'missing-title', message: 'Expected a level-one ADR title' })
  }

  const fieldLines = title ? lines.slice(titleIndex + 1) : []
  const visibleLines = fieldLines.join('\n').replace(standaloneComments, '').split('\n')
  const fields = readFields(visibleLines, diagnostics)
  const missingFields = requiredFields.filter((name) => !withoutComments(fields[name]))
  for (const name of missingFields) {
    diagnostics.push({ code: 'missing-field', message: `Missing required field: ${name}` })
  }

  if (!missingFields.includes('Status') && !statuses.has(fields.Status)) {
    diagnostics.push({
      code: 'invalid-status',
      message: 'Expected Accepted, Superseded, or Deprecated',
    })
  }
  if (!missingFields.includes('Date') && !isCalendarDate(fields.Date)) {
    diagnostics.push({
      code: 'invalid-date',
      message: 'Expected a real calendar date in YYYY-MM-DD',
    })
  }
  const owner = withoutComments(fields['Linear owner'])
  if (owner) {
    const ids = owner.match(/\bSPE-[\w-]*/gi) ?? []
    if (!ids.length || ids.some((id) => !/^SPE-\d+$/.test(id))) {
      diagnostics.push({
        code: 'invalid-linear-owner',
        message: 'Expected Linear issue IDs in SPE-<number> format',
      })
    }
  }

  return {
    number: filenameMatch ? Number(filenameMatch[1]) : null,
    slug: filenameMatch?.[2] ?? null,
    title,
    fields,
    supersessionTargets: readSupersessionTargets(fields, diagnostics),
    implementationEvidence: withoutComments(fields['Implementation evidence']),
    diagnostics,
  }
}
