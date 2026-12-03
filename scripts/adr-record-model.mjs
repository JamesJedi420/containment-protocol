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

  const fields = readFields(title ? lines.slice(titleIndex + 1) : [], diagnostics)
  const missingFields = requiredFields.filter(
    (name) => !fields[name].replace(/<!--[\s\S]*?-->/g, '').trim()
  )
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

  return {
    number: filenameMatch ? Number(filenameMatch[1]) : null,
    slug: filenameMatch?.[2] ?? null,
    title,
    fields,
    diagnostics,
  }
}
