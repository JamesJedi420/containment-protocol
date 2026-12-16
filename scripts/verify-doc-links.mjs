#!/usr/bin/env node
/**
 * SPE-3757: Documentation link and line-anchor verification.
 * Checks line-anchored path:line citations, Markdown link targets, and anchors
 * over docs/, architecture/, planning/, root *.md, and .cursor/rules/*.mdc.
 * Reports only; never rewrites. Dependency-free.
 *
 * Usage: node scripts/verify-doc-links.mjs
 */
import fs from 'node:fs'
import path from 'node:path'

const root = fs.realpathSync.native(process.cwd())
const errors = []
const warnings = []
const exemptions = []
const documents = new Map()
const headingsByFile = new Map()

const citationRoots = ['', 'src', 'src/domain', 'src/domain/sim', 'test']
const templateDocument = 'docs/harvest-fold-in-linear-comments.md'
const citationPattern = /`([^`\r\n]+\.(?:ts|tsx|md|mjs|js|json)):(\d+)(?:-(\d+))?`/g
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
  for (const d of ['docs', 'architecture', 'planning']) {
    files.push(...walk(path.join(root, d)))
  }
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (entry.name.endsWith('.md') && !entry.isDirectory()) {
      files.push(path.join(root, entry.name))
    }
  }
  const rules = path.join(root, '.cursor', 'rules')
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

function checkLineCitations(line, location) {
  for (const [match, cited, first, last] of line.matchAll(citationPattern)) {
    if (isPattern(cited)) continue
    const start = Number(first)
    const end = Number(last ?? first)
    const resolved = citationRoots
      .map((dir) => path.resolve(root, dir, cited))
      .find((candidate) => !isOutsideRepo(candidate) && fs.existsSync(candidate))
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

main()
