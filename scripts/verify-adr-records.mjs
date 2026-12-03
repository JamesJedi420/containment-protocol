#!/usr/bin/env node
import { readdirSync, readFileSync } from 'node:fs'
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

function readRecord(path) {
  try {
    return readFileSync(path, 'utf8')
  } catch (error) {
    console.error(`${path}: [unreadable-record] ${error.code}`)
    process.exitCode = 1
    return null
  }
}

const names = listRecords()
const recordsByNumber = new Map()
for (const name of names) {
  const path = `${directory}/${name}`
  const source = readRecord(path)
  if (source === null) continue

  const { number, diagnostics } = parseAdrRecord(name, source)
  if (number !== null) {
    const firstPath = recordsByNumber.get(number)
    if (firstPath) {
      diagnostics.push({
        code: 'duplicate-number',
        message: `Record number already used by ${firstPath}`,
      })
    } else {
      recordsByNumber.set(number, path)
    }
  }

  for (const { code, message } of diagnostics) {
    console.error(`${path}: [${code}] ${message}`)
    process.exitCode = 1
  }
}

if (!process.exitCode) {
  console.log(`adr-records: OK ${names.length} records`)
}
