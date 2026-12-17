#!/usr/bin/env node
/**
 * SPE-3757: Documentation link and line-anchor verification.
 * Checks line-anchored path:line citations, Markdown link targets, and anchors
 * over docs/, architecture/, planning/, root *.md, and .cursor/rules/*.mdc.
 * Reports only; never rewrites. Dependency-free.
 *
 * Usage: node scripts/verify-doc-links.mjs [--incoming-from <base> | --named-symbols]
 * Incoming references compare committed snapshots. Named symbols use a line
 * citation followed by an explicit marker, e.g. `src/example.ts:12` <!-- doc-symbol: example -->.
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSafe } from './validation/spawn-safe.mjs'

const root = fs.realpathSync.native(process.cwd())
const errors = []
const warnings = []
const exemptions = []
const documents = new Map()
const headingsByFile = new Map()

const citationRoots = ['', 'src', 'src/domain', 'src/domain/sim', 'test']
const documentDirectories = ['docs', 'architecture', 'planning']
const rulesDirectory = '.cursor/rules'
const templateDocument = 'docs/harvest-fold-in-linear-comments.md'
const citationPattern = /`([^`\r\n]+\.(?:ts|tsx|md|mjs|js|json)):(\d+)(?:-(\d+))?`/g
const namedCitationPattern = new RegExp(
  citationPattern.source + String.raw`[ \t]+<!-- doc-symbol: ([A-Za-z_$][\w$]*) -->`,
  'g'
)
const atxHeadingStart = /^ {0,3}#{1,6}(?:[ \t]|$)/
const linkOpeningPattern = /\([ \t]*(?:\n[ \t]*)?/y
const angledDestinationPattern = /<([^<>\n]+)>/y
const linkClosingPattern =
  /(?:(?:[ \t]*\n[ \t]*|[ \t]+)(?:"[^"\n]*"|'[^'\n]*'|\([^)\n]*\)))?[ \t]*(?:\n[ \t]*)?\)/y

function compareOrdinal(left, right) {
  return left < right ? -1 : left > right ? 1 : 0
}

function repoPath(file) {
  return path.relative(root, file).split(path.sep).join('/')
}

function isOutsideRepo(file) {
  const relative = repoPath(file)
  return relative === '..' || relative.startsWith('../') || path.isAbsolute(relative)
}

function repoRealPath(file) {
  const resolved = fs.realpathSync.native(file)
  return isOutsideRepo(resolved) ? null : resolved
}

function readRepoDirectory(dir) {
  if (!fs.existsSync(dir)) return []
  try {
    const resolved = repoRealPath(dir)
    if (resolved) return fs.readdirSync(resolved, { withFileTypes: true })
    errors.push(`${repoPath(dir)}: directory outside repository`)
  } catch (error) {
    errors.push(`${repoPath(dir)}: directory unreadable (${error.code})`)
  }
  return []
}

function isPattern(value) {
  return value.includes('*')
}

function walk(dir, acc = []) {
  for (const entry of readRepoDirectory(dir)) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, acc)
    else if (/\.(md|mdc)$/i.test(entry.name)) acc.push(full)
  }
  return acc
}

function collectFiles() {
  const files = []
  for (const d of documentDirectories) {
    files.push(...walk(path.join(root, d)))
  }
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (entry.name.endsWith('.md') && !entry.isDirectory()) {
      files.push(path.join(root, entry.name))
    }
  }
  const rules = path.join(root, rulesDirectory)
  for (const entry of readRepoDirectory(rules)) {
    if (entry.name.endsWith('.mdc') && !entry.isDirectory()) {
      files.push(path.join(rules, entry.name))
    }
  }
  return [...new Set(files)].toSorted(compareOrdinal)
}

function readDocument(file, location) {
  if (documents.has(file)) return documents.get(file)
  try {
    const resolved = repoRealPath(file)
    if (!resolved) {
      errors.push(`${location}: ${repoPath(file)} outside repository`)
      return null
    }
    const lines = fs.readFileSync(resolved, 'utf8').split(/\r\n|\n|\r/)
    if (lines.at(-1) === '') lines.pop()
    documents.set(file, lines)
    return lines
  } catch (error) {
    errors.push(`${location}: ${repoPath(file)} unreadable (${error.code})`)
    return null
  }
}

function slugify(text) {
  const lower = text.toLowerCase()
  const visibleParts = []
  let cursor = 0
  while (cursor < lower.length) {
    const opening = lower.indexOf('<', cursor)
    if (opening === -1) break
    const closing = lower.indexOf('>', opening + 1)
    if (closing === -1) break
    visibleParts.push(lower.slice(cursor, opening))
    cursor = closing + 1
  }
  visibleParts.push(lower.slice(cursor))
  return visibleParts
    .join('')
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '')
    .replaceAll(' ', '-')
}

function* proseLines(lines) {
  let fence
  for (const [index, line] of lines.entries()) {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
    if (fence) {
      if (marker && marker[1].startsWith(fence) && !marker[2].trim()) fence = undefined
    } else if (marker) {
      fence = marker[1]
    } else {
      yield [index, line]
    }
  }
}

function extractHeadings(lines) {
  const headings = new Set()
  const suffixes = new Map()
  for (const [index, line] of proseLines(lines)) {
    const atx = line.match(/^ {0,3}#{1,6}[ \t]+(.+)$/)
    const heading =
      atx?.[1].replace(/[ \t]+#+[ \t]*$/, '') ??
      (/^ {0,3}(?:=+|-+)[ \t]*$/.test(lines[index + 1] ?? '') ? line : '')
    if (!heading.trim()) continue
    const label = heading.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    const base = slugify(label.trim())
    let slug = base
    let suffix = suffixes.get(base) ?? 0
    while (headings.has(slug)) slug = `${base}-${++suffix}`
    suffixes.set(base, suffix)
    headings.add(slug)
  }
  return headings
}

function lineCitationCandidates(cited) {
  return citationRoots
    .map((dir) => path.resolve(root, dir, cited))
    .filter((candidate) => !isOutsideRepo(candidate))
}

function checkLineCitations(line, location) {
  for (const [match, cited, first, last] of line.matchAll(citationPattern)) {
    if (isPattern(cited)) continue
    const start = Number(first)
    const end = Number(last ?? first)
    const resolved = lineCitationCandidates(cited).find((candidate) => fs.existsSync(candidate))
    if (!resolved && !/[\\/]/.test(cited)) continue
    if (!resolved) {
      errors.push(`${location} -> ${match} unresolved`)
      continue
    }
    const lines = readDocument(resolved, location)
    if (lines && (start < 1 || start > end || end > lines.length)) {
      errors.push(`${location} -> ${match} out of range (file has ${lines.length} lines)`)
    }
  }
}

function decodeTarget(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function singleLineDiagnostic(message) {
  return message.replaceAll('\r', '\\r').replaceAll('\n', '\\n')
}

function checkAnchor(resolved, anchor, location) {
  if (!headingsByFile.has(resolved)) {
    const lines = readDocument(resolved, location)
    if (!lines) return
    headingsByFile.set(resolved, extractHeadings(lines))
  }
  if (!headingsByFile.get(resolved).has(decodeTarget(anchor))) {
    warnings.push(`${location}: anchor #${anchor} in ${repoPath(resolved)} not found`)
  }
}

function bareDestinationEnd(prose, start) {
  let depth = 0
  let end = start
  for (; end < prose.length; end++) {
    const character = prose[end]
    if (character === '\n' || (depth === 0 && /\s/.test(character))) break
    if (character === '\\' && end + 1 < prose.length && prose[end + 1] !== '\n') {
      end++
    } else if (character === '(') {
      depth++
    } else if (character === ')') {
      if (depth === 0) break
      depth--
    }
  }
  return depth === 0 ? end : start
}

function inlineDestination(prose, opening) {
  linkOpeningPattern.lastIndex = opening
  if (!linkOpeningPattern.test(prose)) return null
  const start = linkOpeningPattern.lastIndex
  angledDestinationPattern.lastIndex = start
  const angled = angledDestinationPattern.exec(prose)
  const end = angled ? angledDestinationPattern.lastIndex : bareDestinationEnd(prose, start)
  if (end === start) return null
  linkClosingPattern.lastIndex = end
  if (!linkClosingPattern.test(prose)) return null
  return { target: angled?.[1] ?? prose.slice(start, end), end: linkClosingPattern.lastIndex }
}

function* inlineLinks(lines) {
  const prose = lines.map((line) => line.replace(/(`+).*?\1/g, ' ')).join('\n')
  const labels = []
  let lineNumber = 1
  let imageMarker = -2
  for (let index = 0; index < prose.length; index++) {
    const character = prose[index]
    if (character === '\n') {
      const previous = lines[lineNumber - 1]
      const next = lines[lineNumber] ?? ''
      if (!previous.trim() || atxHeadingStart.test(previous) || atxHeadingStart.test(next)) {
        labels.length = 0
      }
      lineNumber++
    } else if (character === '\\' && prose[index + 1] !== '\n') {
      index++
    } else if (character === '!') {
      imageMarker = index
    } else if (character === '[') {
      labels.push({ lineNumber, image: imageMarker === index - 1 })
    } else if (character === ']' && labels.length > 0) {
      const label = labels.pop()
      if (prose[index + 1] !== '(') continue
      const destination = inlineDestination(prose, index + 1)
      if (!destination) continue
      yield { target: destination.target.replace(/\\([()])/g, '$1'), lineNumber: label.lineNumber }
      lineNumber += prose.slice(index + 1, destination.end).split('\n').length - 1
      index = destination.end - 1
      // Images can be link labels, but a completed link cannot be nested in another link.
      if (!label.image) labels.length = 0
    }
  }
}

function checkLinks(file, lines, rel) {
  for (const { target, lineNumber } of inlineLinks(lines)) {
    const location = `${rel}:${lineNumber}`
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(target) || isPattern(target)) continue
    if (target === 'url' && repoPath(file) === templateDocument) {
      exemptions.push(`${location}: link (url) exempt template placeholder`)
      continue
    }
    const [destination, anchor] = target.split('#', 2)
    const pathPart = decodeTarget(destination.split('?', 1)[0])
    const resolved = path.resolve(path.dirname(file), pathPart)
    if (isOutsideRepo(resolved) || !fs.existsSync(resolved)) {
      errors.push(
        `${location}: link (${target}) resolved to ${repoPath(resolved)} (intended ${pathPart}) missing`
      )
      continue
    }
    if (anchor && resolved.endsWith('.md')) checkAnchor(resolved, anchor, location)
  }
}

function git(args, input) {
  const result = spawnSafe('git', args, {
    cwd: root,
    env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' },
    input,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'pipe'],
  })
  if (result.error || result.status !== 0) throw new Error('Git snapshot command failed')
  return result.stdout
}

function snapshot(ref) {
  const commit = git(['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`])
    .toString()
    .trim()
  const files = new Map()
  for (const entry of git(['ls-tree', '-rtz', '--full-tree', commit]).toString().split('\0')) {
    const tab = entry.indexOf('\t')
    if (tab === -1) continue
    const [mode, type, object] = entry.slice(0, tab).split(' ')
    const regularFile = type === 'blob' && (mode === '100644' || mode === '100755')
    files.set(entry.slice(tab + 1), regularFile ? object : null)
  }
  return files
}

function documentPath(file) {
  const directory = path.posix.dirname(file)
  if (directory === '.') return file.endsWith('.md')
  if (directory === rulesDirectory) return file.endsWith('.mdc')
  return documentDirectories.includes(file.split('/')[0]) && /\.(md|mdc)$/i.test(file)
}

function blobLines(objects) {
  if (!objects.size) return new Map()
  const output = git(['cat-file', '--batch'], [...objects, ''].join('\n'))
  const contents = new Map()
  let offset = 0
  for (const object of objects) {
    const lineEnd = output.indexOf(10, offset)
    const [actual, type, size] = output.toString('utf8', offset, lineEnd).split(' ')
    const end = lineEnd + 1 + Number(size)
    if (actual !== object || type !== 'blob' || output[end] !== 10) {
      throw new Error('Git did not return the expected document blob')
    }
    const lines = output.toString('utf8', lineEnd + 1, end).split(/\r\n|\n|\r/)
    if (lines.at(-1) === '') lines.pop()
    contents.set(object, lines)
    offset = end + 1
  }
  return contents
}

function exactMoves(before, after) {
  const removed = new Map()
  const added = new Map()
  for (const [name, object] of before) {
    if (object && !after.has(name)) removed.set(object, removed.has(object) ? null : name)
  }
  for (const [name, object] of after) {
    if (object) added.set(object, added.has(object) || before.has(name) ? null : name)
  }
  const moves = new Map()
  for (const [object, name] of removed) {
    const replacement = added.get(object)
    if (name && replacement) moves.set(name, replacement)
  }
  return moves
}

function incomingTarget(source, target) {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(target) || isPattern(target)) return null
  const [destination, fragment] = target.split('#', 2)
  const pathname = decodeTarget(destination.split('?', 1)[0])
  const file = pathname
    ? path.posix.normalize(path.posix.join(path.posix.dirname(source), pathname))
    : source
  if (file === '..' || file.startsWith('../') || pathname.startsWith('/')) return null
  return { file, fragment: fragment && file.endsWith('.md') ? decodeTarget(fragment) : undefined }
}

function removedCitations(source, lines, before, after, moves, content) {
  const messages = []
  for (const [index, line] of lines.entries()) {
    for (const [, cited, first, last] of line.matchAll(citationPattern)) {
      if (isPattern(cited)) continue
      const name = cited.replaceAll('\\', '/')
      if (path.posix.isAbsolute(name) || path.win32.isAbsolute(name)) continue
      const candidates = citationRoots.map((directory) => path.posix.join(directory, name))
      const file = candidates.find((candidate) => before.has(candidate))
      if (!file || candidates.some((candidate) => after.has(candidate))) continue
      const object = before.get(file)
      if (!object) continue
      if (!content.has(object)) content.set(object, blobLines(new Set([object])).get(object))
      const start = Number(first)
      const end = Number(last ?? first)
      if (start < 1 || start > end || end > content.get(object).length) continue
      const range = last ? `${first}-${last}` : first
      const moved = moves.get(file)
      const replacement = moved ? `; exact replacement ${moved}:${range}` : ''
      messages.push(
        `${source}:${index + 1}: previous citation ${file}:${range} file removed${replacement}`
      )
    }
  }
  return messages
}

function incomingReport(base) {
  const before = snapshot(base)
  const after = snapshot('HEAD')
  if (
    before.size === after.size &&
    [...before].every(([file, object]) => after.get(file) === object)
  ) {
    console.log('Incoming references: 0 warning(s)')
    return
  }
  const moves = exactMoves(before, after)
  const candidates = [...after.keys()].filter(
    (file) => before.get(file) && after.get(file) && documentPath(file)
  )
  const objects = new Set()
  for (const file of candidates) {
    objects.add(before.get(file))
    objects.add(after.get(file))
  }
  for (const [file, object] of before) {
    if (object && file.endsWith('.md') && after.get(file) !== object) {
      objects.add(object)
      if (after.get(file)) objects.add(after.get(file))
    }
  }
  const content = blobLines(objects)
  const headings = new Map()
  const hasHeading = (object, fragment) => {
    if (!headings.has(object)) headings.set(object, extractHeadings(content.get(object)))
    return headings.get(object).has(fragment)
  }
  const messages = []
  for (const source of candidates) {
    const current = content.get(after.get(source))
    const unchanged = before.get(source) === after.get(source)
    const original = unchanged ? null : content.get(before.get(source))
    const originalLinks = original ? [...inlineLinks(original)] : []
    if (unchanged)
      messages.push(...removedCitations(source, current, before, after, moves, content))
    for (const { target, lineNumber } of inlineLinks(current)) {
      if (target === 'url' && source === templateDocument) continue
      const link = incomingTarget(source, target)
      const previous = link && before.get(link.file)
      if (!previous) continue
      if (!unchanged) {
        // Same-file heading changes necessarily edit the document. Require a
        // unique identical authored link line in both revisions.
        if (link.file !== source || !link.fragment) continue
        const line = current[lineNumber - 1]
        const hasOne = (lines) =>
          lines.indexOf(line) !== -1 && lines.indexOf(line) === lines.lastIndexOf(line)
        if (!hasOne(current) || !hasOne(original)) continue
        if (
          !originalLinks.some(
            (old) => old.target === target && original[old.lineNumber - 1] === line
          )
        ) {
          continue
        }
      }
      const next = after.get(link.file)
      // A symlink or other non-regular entry is present but cannot prove the
      // destination's contents from a regular-file blob.
      if (after.has(link.file) && !next) continue
      if (next === previous || (next && !link.fragment)) continue
      if (
        link.fragment &&
        (!hasHeading(previous, link.fragment) || (next && hasHeading(next, link.fragment)))
      ) {
        continue
      }
      const oldTarget = link.fragment ? `${link.file}#${link.fragment}` : link.file
      const moved = moves.get(link.file)
      const replacement =
        moved && (!link.fragment || moved.endsWith('.md'))
          ? `; exact replacement ${moved}${link.fragment ? `#${link.fragment}` : ''}`
          : ''
      messages.push(
        `${source}:${lineNumber}: previous target ${oldTarget} ${next ? 'heading removed' : 'file removed'}${replacement}`
      )
    }
  }
  for (const message of messages.toSorted(compareOrdinal)) {
    console.log('WARNING: ' + singleLineDiagnostic(message))
  }
  console.log(`Incoming references: ${messages.length} warning(s)`)
}

function topLevelDeclarations(ts, file, lines) {
  const source = ts.createSourceFile(file, lines.join('\n'), ts.ScriptTarget.Latest, true)
  if (source.parseDiagnostics.length) return null
  const declarations = new Map()
  function record(name, supported) {
    if (!name) return
    if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) {
      for (const element of name.elements) {
        if (ts.isBindingElement(element)) record(element.name, false)
      }
      return
    }
    if (!ts.isIdentifier(name)) return
    const line = supported
      ? source.getLineAndCharacterOfPosition(name.getStart(source)).line + 1
      : null
    const entries = declarations.get(name.text) ?? []
    entries.push(line)
    declarations.set(name.text, entries)
  }
  for (const statement of source.statements) {
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        record(declaration.name, true)
      }
      continue
    }
    record(
      statement.name,
      ts.isFunctionDeclaration(statement) ||
        ts.isClassDeclaration(statement) ||
        ts.isInterfaceDeclaration(statement) ||
        ts.isTypeAliasDeclaration(statement) ||
        ts.isEnumDeclaration(statement)
    )
  }
  return declarations
}

function namedCitationTargets(cited, location) {
  const targets = []
  for (const candidate of new Set(lineCitationCandidates(cited))) {
    try {
      fs.statSync(candidate)
      targets.push(candidate)
    } catch (error) {
      // An absent path or a non-directory ancestor rules out this candidate.
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') continue
      errors.push(`${location}: ${repoPath(candidate)} lookup failed (${error.code})`)
      return null
    }
  }
  return targets
}

function namedSymbolWarning(ts, cache, cited, first, last, symbol, location) {
  const targets = namedCitationTargets(cited, location)
  if (!targets) return
  const [target, competingTarget] = targets
  if (!target) return `symbol ${symbol}: citation target ${cited} is missing`
  if (competingTarget) return `symbol ${symbol}: citation target ${cited} is ambiguous`
  const rel = repoPath(target)
  if (!/\.(?:ts|tsx|js|mjs)$/.test(rel))
    return `symbol ${symbol}: unsupported citation target ${rel}`
  const lines = readDocument(target, location)
  if (!lines) return
  if (!cache.has(target)) cache.set(target, topLevelDeclarations(ts, rel, lines))
  const declarations = cache.get(target)
  if (!declarations) return `symbol ${symbol}: cannot resolve declarations in ${rel}`
  const matches = declarations.get(symbol) ?? []
  if (matches.length > 1) return `symbol ${symbol}: ambiguous declaration in ${rel}`
  if (!matches[0]) return `symbol ${symbol}: no supported top-level declaration in ${rel}`
  const [line] = matches
  const start = Number(first)
  const end = Number(last ?? first)
  if (start >= 1 && line >= start && line <= end && end <= lines.length) return
  const range = last ? `${first}-${last}` : first
  return `symbol ${symbol}: stale citation ${rel}:${range}; declaration at ${rel}:${line}`
}

function namedSymbolReport(ts) {
  const cache = new Map()
  const messages = []
  for (const file of collectFiles()) {
    const rel = repoPath(file)
    const lines = readDocument(file, rel)
    if (!lines) continue
    for (const [index, line] of lines.entries()) {
      const location = `${rel}:${index + 1}`
      for (const [, cited, first, last, symbol] of line.matchAll(namedCitationPattern)) {
        if (isPattern(cited)) continue
        const message = namedSymbolWarning(ts, cache, cited, first, last, symbol, location)
        if (message) messages.push(`${location}: ${message}`)
      }
    }
  }
  for (const diagnostic of messages.toSorted(compareOrdinal)) {
    console.log('WARNING: ' + singleLineDiagnostic(diagnostic))
  }
  for (const error of errors.toSorted(compareOrdinal)) {
    console.error('ERROR: ' + singleLineDiagnostic(error))
  }
  if (errors.length) process.exitCode = 1
  console.log(`Named symbol references: ${messages.length} warning(s)`)
}

function main() {
  const files = collectFiles()
  for (const file of files) {
    const rel = repoPath(file)
    const lines = readDocument(file, rel)
    if (!lines) continue
    // Authored templates in fenced blocks still carry citations and links.
    for (const [index, line] of lines.entries()) {
      const location = `${rel}:${index + 1}`
      checkLineCitations(line, location)
    }
    checkLinks(file, lines, rel)
  }
  for (const exemption of exemptions.toSorted(compareOrdinal)) {
    console.log(singleLineDiagnostic(exemption))
  }
  if (warnings.length) {
    console.log('WARNINGS:')
    for (const warning of warnings.toSorted(compareOrdinal)) {
      console.log('  ' + singleLineDiagnostic(warning))
    }
  }
  if (errors.length) {
    console.error('ERRORS:')
    for (const error of errors.toSorted(compareOrdinal)) {
      console.error('  ' + singleLineDiagnostic(error))
    }
    process.exitCode = 1
  } else {
    console.log(`OK ${files.length} files scanned`)
  }
}

const args = process.argv.slice(2)
if (args.length === 0) {
  main()
} else if (args.length === 1 && args[0] === '--named-symbols') {
  try {
    const { default: ts } = await import('typescript')
    namedSymbolReport(ts)
  } catch {
    console.error('Unable to check named symbols with the repository TypeScript parser')
    process.exitCode = 1
  }
} else if (args.length === 2 && args[0] === '--incoming-from') {
  try {
    incomingReport(args[1])
  } catch {
    console.error('Unable to compare incoming references in the supplied Git base and HEAD')
    process.exitCode = 1
  }
} else {
  console.error(
    'Usage: node scripts/verify-doc-links.mjs [--incoming-from <base> | --named-symbols]'
  )
  process.exitCode = 1
}
