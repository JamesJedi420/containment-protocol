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
const recordNumbers = new Set(records.map(({ number }) => number))
const recordPaths = new Set(
  records.filter(({ number }) => number !== null).map(({ recordPath }) => recordPath)
)
const recordsByNumber = new Map()
for (const record of records) {
  const { recordPath, number, supersessionTargets, implementationEvidence, diagnostics } = record
  if (number !== null) {
    const firstPath = recordsByNumber.get(number)
    if (firstPath) {
      diagnostics.push({
        code: 'duplicate-number',
        message: `Record number already used by ${firstPath}`,
      })
    } else {
      recordsByNumber.set(number, recordPath)
    }
  }

  for (const { field, id, destination } of supersessionTargets) {
    const exists = destination
      ? recordPaths.has(`${directory}/${path.posix.basename(destination)}`)
      : recordNumbers.has(Number(id))
    if (!exists) {
      diagnostics.push({
        code: 'missing-supersession-target',
        message: `${field} references missing ADR ${destination ?? id}`,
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
