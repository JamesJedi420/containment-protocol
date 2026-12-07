#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { parseAdrRecord } from './adr-record-model.mjs'

const directory = 'docs/adr'

function listRecords() {
  try {
    return readdirSync(directory)
      .filter((name) => name !== 'README.md' && /\.md$/i.test(name))
      .sort()
  } catch (error) {
    console.error(`${directory}: [unreadable-directory] ${error.code}`)
    process.exitCode = 1
    return []
  }
}

function readRecord(filename) {
  const recordPath = `${directory}/${filename}`
  let source
  try {
    source = readFileSync(recordPath, 'utf8')
  } catch (error) {
    return {
      recordPath,
      number: null,
      fields: {},
      supersessionTargets: [],
      implementationEvidence: '',
      diagnostics: [{ code: 'unreadable-record', message: error.code }],
    }
  }
  return { recordPath, ...parseAdrRecord(filename, source) }
}

function repositoryEvidencePaths(evidence) {
  const paths = new Set()
  for (const [, citation] of evidence.matchAll(/`+([^`\n]+)`+/g)) {
    if (!/^(?:[\w.-]+\/)*[\w.-]+\/?$/.test(citation)) continue
    const isPath = citation.includes('/') || path.extname(citation) || citation.startsWith('.')
    if (!isPath) continue
    const relative = path.relative(process.cwd(), citation)
    if (relative !== '..' && !relative.startsWith(`..${path.sep}`)) paths.add(citation)
  }
  return paths
}

const names = listRecords()
const records = names.map(readRecord)
const numberedRecords = records.filter(({ number }) => number !== null)
const recordsByNumber = Map.groupBy(numberedRecords, ({ number }) => number)
const recordsByPath = new Map(numberedRecords.map((record) => [record.recordPath, record]))

function resolveSupersessionTarget({ id, destination }) {
  return destination
    ? recordsByPath.get(`${directory}/${path.posix.basename(destination)}`)
    : recordsByNumber.get(Number(id))?.[0]
}

for (const record of records) {
  const { recordPath, number, fields, supersessionTargets, implementationEvidence, diagnostics } =
    record
  const matchingRecords = recordsByNumber.get(number)
  if (matchingRecords && matchingRecords[0] !== record) {
    diagnostics.push({
      code: 'duplicate-number',
      message: `Record number already used by ${matchingRecords[0].recordPath}`,
    })
  }

  const hasReplacement = supersessionTargets.some(({ field }) => field === 'Superseded by')
  if (fields.Status === 'Superseded' && !hasReplacement) {
    diagnostics.push({
      code: 'missing-superseding-record',
      message: 'Superseded records must name a replacement in Superseded by',
    })
  }
  if (hasReplacement && (fields.Status === 'Accepted' || fields.Status === 'Deprecated')) {
    diagnostics.push({
      code: 'inconsistent-supersession-status',
      message: `${fields.Status} records cannot name a replacement in Superseded by`,
    })
  }

  for (const link of supersessionTargets) {
    const { field, id, destination } = link
    const target = resolveSupersessionTarget(link)
    if (!target) {
      diagnostics.push({
        code: 'missing-supersession-target',
        message: `${field} references missing ADR ${destination ?? id}`,
      })
      continue
    }
    if (target === record) {
      diagnostics.push({
        code: 'self-supersession',
        message: `${field} references the same ADR`,
      })
      continue
    }
    // Ambiguous numeric references are already covered by the duplicate-number diagnostic.
    if (matchingRecords?.length !== 1 || recordsByNumber.get(target.number).length !== 1) continue
    const reverseField = field === 'Supersedes' ? 'Superseded by' : 'Supersedes'
    if (
      !target.supersessionTargets.some(
        (reverse) => reverse.field === reverseField && resolveSupersessionTarget(reverse) === record
      )
    ) {
      diagnostics.push({
        code: 'missing-reciprocal-supersession',
        message: `${field} references ${target.recordPath}, which does not link back in ${reverseField}`,
      })
    }
  }

  for (const citation of repositoryEvidencePaths(implementationEvidence)) {
    if (!existsSync(citation)) {
      diagnostics.push({
        code: 'missing-evidence-path',
        message: `Repository evidence path does not exist: ${citation}`,
      })
    }
  }

  for (const { code, message } of diagnostics) {
    console.error(`${recordPath}: [${code}] ${message}`)
    process.exitCode = 1
  }
}

if (!process.exitCode) {
  console.log(`adr-records: OK ${names.length} records`)
}
