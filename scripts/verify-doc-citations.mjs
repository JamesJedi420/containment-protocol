import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const corpus = ['docs', 'architecture', 'planning']
const roots = [
  '',
  'src',
  'docs',
  'architecture',
  'planning',
  'test',
  'e2e',
  'scripts',
  '.github',
  'src/domain',
  'src/features',
  'src/components',
  'src/app',
  'src/data',
  'src/test',
]
const configPath = 'scripts/validation/citation-exemptions.json'
const repositoryDirectories = new Set(roots.filter(Boolean).map((root) => root.split('/')[0]))
const routePath = /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*\/?)?$/

function isInside(root, target) {
  const relative = path.relative(root, target)
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

function localPath(root, relative) {
  try {
    const target = realpathSync.native(path.join(root, relative))
    return isInside(root, target) ? target : null
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR' || error.code === 'ELOOP') return null
    throw error
  }
}

function loadExemptions(root) {
  const file = localPath(root, configPath)
  if (!file) throw new Error(`missing or outside the repository: ${configPath}`)
  if (!statSync(file).isFile()) throw new Error(`expected a file: ${configPath}`)

  const rows = JSON.parse(readFileSync(file, 'utf8'))
  if (!Array.isArray(rows)) throw new Error(`${configPath}: expected an array`)
  const exemptions = new Set()
  for (const [index, row] of rows.entries()) {
    if (
      !row ||
      ![row.path, row.class, row.reason].every((value) => typeof value === 'string' && value.trim())
    ) {
      throw new Error(`${configPath}: entry ${index + 1} needs a path, class and reason`)
    }
    if (exemptions.has(row.path)) throw new Error(`${configPath}: duplicate path ${row.path}`)
    exemptions.add(row.path)
  }
  return exemptions
}

function* markdownFiles(root, directory) {
  const target = localPath(root, directory)
  if (!target) throw new Error(`missing or outside the repository: ${directory}/`)

  const entries = readdirSync(target, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : Number(a.name > b.name)
  )
  for (const entry of entries) {
    const relative = `${directory}/${entry.name}`
    if (entry.isDirectory()) yield* markdownFiles(root, relative)
    else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) yield relative
  }
}

function* citations(markdown) {
  let fence = ''
  let heading = ''
  let routeTable = false
  let routeList = false
  const lines = markdown.split(/\r\n?|\n/)
  for (const [index, sourceLine] of lines.entries()) {
    // Block-quoted code fences also contain examples rather than inline citations.
    const line = sourceLine.replace(/^(?:[ \t]*> ?)+/, '')
    const marker = /^[ \t]*(`{3,}|~{3,})(.*)$/.exec(line)
    if (fence) {
      if (marker && marker[1].startsWith(fence) && !marker[2].trim()) fence = ''
      continue
    }
    if (marker && (marker[1][0] === '~' || !marker[2].includes('`'))) {
      fence = marker[1]
      routeList = false
      routeTable = false
      continue
    }
    if (/^\s*#{1,6}\s/.test(line)) heading = line.trim()
    if (!/^\s*\|/.test(line)) routeTable = false
    if (/^\s*\|\s*route\s*\|/i.test(line)) routeTable = true
    const listItem = /^\s*(?:[-+*]|\d+\.)\s/.test(line)
    if (!listItem && line.trim()) {
      routeList = /\b(?:routes?|(?:registered|browser|web) paths)\b[^:]*:\s*$/i.test(line)
    }
    // Match equal-length delimiters before classifying their contents as a path.
    for (const match of line.matchAll(/(?<![\\`])(`+)(?!`)(.*?)(?<!`)\1(?!`)/g)) {
      const before = line.slice(0, match.index)
      yield {
        citation: match[2].trim(),
        line: index + 1,
        before,
        after: line.slice(match.index + match[0].length),
        previous: lines[index - 1] ?? '',
        heading,
        inRouteTable: routeTable && /^\s*\|\s*$/.test(before),
        inRouteList: routeList && listItem,
      }
    }
  }
}

function namesFile({ before }) {
  return (
    /\b(?:files?|directories?|folders?|artifacts?|paths?|imports?|outputs?|source)\s*(?:[:=]\s*)?$/i.test(
      before
    ) || /\bgit\s+(?:checkout|restore)\b[^`]*--\s*$/i.test(before)
  )
}

function isGitRef({ citation, before, after, heading, previous }) {
  if (
    /^refs\/(?:heads|remotes|tags)\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*$/.test(citation) &&
    !citation.includes('..')
  ) {
    return true
  }
  // Extensionless shorthand needs Git context, apart from the conventional origin remote.
  if (!/^[\w-]+(?:\/[\w-]+)+$/.test(citation)) return false
  const branchWord = /\b(?:branch(?:es)?|ref|checkout|head|worktree|lane|reservation|claim)\b/i
  const prefix = before.slice(before.lastIndexOf('`') + 1)
  const branchHeading = /^#+\s+(?:git\s+)?branch\b/i.test(heading)
  if (repositoryDirectories.has(citation.split('/')[0])) {
    return (
      /\b(?:branch|ref)(?:\*\*)?\s*(?::(?:\*\*)?|\|)?\s*$/i.test(prefix) ||
      (branchHeading && !before.trim() && !after.trim())
    )
  }
  if (branchWord.test(prefix) || branchHeading) return true
  const prose = `${before} ${after}`
  return (
    citation.startsWith('origin/') ||
    (!before.trim() && branchWord.test(previous)) ||
    /^\s*(?:at|from)\s+`[0-9a-f]{7,40}`/i.test(after) ||
    (/\b(?:on|onto|uses|covers|after)\s*$/i.test(before) &&
      (branchWord.test(prose) || /`(?:main|origin\/main|[0-9a-f]{7,40})`/i.test(prose)))
  )
}

function documentsRoute({ citation, before, after, heading, inRouteTable, inRouteList }) {
  if (!routePath.test(citation) || repositoryDirectories.has(citation.split('/')[1])) return false
  return (
    inRouteTable ||
    inRouteList ||
    /^#+.*\broutes?\b/i.test(heading) ||
    /\b(?:routes?|urls?|navigate|registers?|Vite.s base)\b/i.test(`${before} ${after}`)
  )
}

function isBrowserFixture(root, { citation, before, previous }) {
  // A documented browser URL for an existing HTML fixture can resemble an absolute file path.
  if (!/^\/(?:[\w-]+\/)+[\w.-]+\.html$/i.test(citation)) return false
  if (!/\b(?:browser|tab)\b.*\b(?:open|visit|navigate to)\s*$/i.test(`${previous} ${before}`)) {
    return false
  }
  const target = localPath(root, citation.slice(1))
  return target !== null && statSync(target).isFile()
}

function isPattern(citation) {
  return (
    /^(?:[\w+.-]+:\/\/|mailto:|\/\/[\w.-]+\.[a-z]{2,}\/)/i.test(citation) ||
    /(?:^|\/)node_modules(?:\/|$)/.test(citation) ||
    /[*?]|\[[^\]]+\]|\{[^}]+\}|<[^>]+>|\$[\w{]|%\w+%|(?:^|\/)\.{3}(?:\/|$)|…/.test(citation) ||
    /(?:^|[/.\-_])(?:NNNN|YYYY|XXXX)(?=[/.\-_]|$)/.test(citation)
  )
}

function classify(citation) {
  if (citation === '' || /\s/.test(citation)) return null
  const normalized = citation.replaceAll('\\', '/')
  if (isPattern(normalized)) return 'patterns'
  if (/#|:\d+(?:-\d+)?$/.test(normalized)) return null
  if (!/^(?:[a-z]:)?[/\p{L}\p{N}_.@+~-]+$/iu.test(normalized)) return null
  if (normalized.includes('/')) return 'fullPaths'
  if (/^\.[\w-]|\.[a-z][\w-]*$|^(?:README|LICENSE|NOTICE|Dockerfile|Makefile)$/i.test(normalized)) {
    return 'basenames'
  }
  return null
}

function resolves(root, citation) {
  const normalized = citation.replaceAll('\\', '/')
  if (normalized.startsWith('/') || /^[a-z]:/i.test(normalized)) return false
  const relative = path.posix.normalize(normalized)
  if (relative === '.' || relative === '..' || relative.startsWith('../')) return false

  return roots.some((prefix) => {
    const target = localPath(root, path.posix.join(prefix, relative))
    if (!target) return false
    const metadata = statSync(target)
    // A trailing slash explicitly cites a directory. File-shaped targets require a file.
    return normalized.endsWith('/') ? metadata.isDirectory() : metadata.isFile()
  })
}

function checkCitations(root, exemptions) {
  const counts = { patterns: 0, basenames: 0, fullPaths: 0, exempt: 0, unresolved: 0 }
  const resolution = new Map()
  const resolvesOnce = (citation) => {
    if (!resolution.has(citation)) resolution.set(citation, resolves(root, citation))
    return resolution.get(citation)
  }

  const scanned = []
  const documentedRoutes = new Set()
  for (const directory of corpus) {
    for (const file of markdownFiles(root, directory)) {
      const body = readFileSync(path.join(root, file), 'utf8')
      for (const span of citations(body)) {
        const kind = classify(span.citation)
        if (!kind) continue
        const fileContext = kind === 'fullPaths' && namesFile(span)
        if (kind === 'fullPaths' && !fileContext && documentsRoute(span)) {
          documentedRoutes.add(span.citation)
        }
        scanned.push({ span, kind, file, fileContext })
      }
    }
  }

  for (const { span, kind, file, fileContext } of scanned) {
    const { citation, line } = span
    if (
      kind === 'fullPaths' &&
      !fileContext &&
      !exemptions.has(citation) &&
      (isGitRef(span) ||
        documentedRoutes.has(citation) ||
        (span.inRouteList && documentedRoutes.has(`/${citation}`)) ||
        isBrowserFixture(root, span))
    ) {
      continue
    }
    counts[kind]++
    if (kind !== 'fullPaths' || resolvesOnce(citation)) continue
    if (exemptions.has(citation)) {
      counts.exempt++
    } else {
      counts.unresolved++
      console.error(`${file}:${line} → ${citation}`)
    }
  }

  for (const citation of [...exemptions].sort()) {
    if (classify(citation) === 'fullPaths' && resolvesOnce(citation)) {
      console.warn(`${configPath}: stale exemption → ${citation}`)
    }
  }
  return counts
}

try {
  const root = realpathSync.native(fileURLToPath(new URL('../', import.meta.url)))
  const counts = checkCitations(root, loadExemptions(root))
  console.log(
    `doc-citations: ${counts.fullPaths} full-path, ${counts.basenames} basename-only, ` +
      `${counts.patterns} patterns, ${counts.exempt} exempt, ${counts.unresolved} unresolved`
  )
  process.exitCode = counts.unresolved === 0 ? 0 : 1
} catch (error) {
  console.error(`doc-citations: ${error.message}`)
  process.exitCode = 2
}
