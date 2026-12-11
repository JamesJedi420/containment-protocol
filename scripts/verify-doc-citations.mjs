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
const slashSeparatedNames = /^[\w-]+(?:\/[\w-]+)+$/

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

function listContentIndent(listIndentsByQuote, quoteDepth, indent, line) {
  listIndentsByQuote.length = Math.min(listIndentsByQuote.length, quoteDepth + 1)
  const listIndents = (listIndentsByQuote[quoteDepth] ??= [])
  if (line.trim()) {
    while (listIndents.length && indent < listIndents.at(-1)) {
      listIndents.pop()
    }
  }
  const parentIndent = listIndents.at(-1) ?? 0
  const item = /^( {0,3})([-+*]|\d{1,9}[.)])( +|$)/.exec(line.slice(parentIndent))
  if (!item) return parentIndent
  const padding = item[3].length
  const itemIndent =
    parentIndent + item[1].length + item[2].length + (padding > 0 && padding <= 4 ? padding : 1)
  listIndents.push(itemIndent)
  return itemIndent
}

function fenceContainsLine(fence, quoteDepth, indent, line) {
  return (
    quoteDepth > fence.quoteDepth ||
    (quoteDepth === fence.quoteDepth && (!line.trim() || indent >= fence.listIndent))
  )
}

function readFenceLine(state, line, quoteDepth) {
  const indent = /^ */.exec(line)[0].length
  const { fence } = state
  if (fence && fenceContainsLine(fence, quoteDepth, indent, line)) {
    // A deeper quote marker is literal text inside this fence.
    const closing = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line.slice(fence.listIndent))
    if (quoteDepth === fence.quoteDepth && closing?.[1].startsWith(fence.marker)) {
      state.fence = null
    }
    return 'inside'
  }

  state.fence = null
  const listIndent = listContentIndent(state.listIndentsByQuote, quoteDepth, indent, line)
  const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line.slice(listIndent))
  if (!marker || (marker[1][0] !== '~' && marker[2].includes('`'))) return null

  state.fence = { marker: marker[1], quoteDepth, listIndent }
  return 'opening'
}

function updateCitationContext(context, line) {
  if (/^\s*#{1,6}\s/.test(line)) context.heading = line.trim()
  if (!/^\s*\|/.test(line)) context.table = ''
  if (/^\s*\|\s*route\s*\|/i.test(line)) context.table = 'route'
  if (/^\s*\|\s*fixture\s*\|\s*expected\b/i.test(line)) context.table = 'fixture'
  const listItem = /^\s*(?:[-+*]|\d+\.)\s/.test(line)
  if (!listItem && line.trim()) {
    context.routeList = /\b(?:routes?|(?:registered|browser|web) paths)\b[^:]*:\s*$/i.test(line)
  }
  return context.routeList && listItem
}

function* citations(markdown) {
  const fenceState = { fence: null, listIndentsByQuote: [] }
  const context = { heading: '', table: '', routeList: false }
  const lines = markdown.split(/\r\n?|\n/)
  for (const [index, sourceLine] of lines.entries()) {
    const quotePrefix = /^(?:[ \t]*> ?)+/.exec(sourceLine)?.[0] ?? ''
    const quoteDepth = (quotePrefix.match(/>/g) ?? []).length
    const line = sourceLine.slice(quotePrefix.length)
    const fenceLine = readFenceLine(fenceState, line, quoteDepth)
    if (fenceLine === 'opening') {
      context.routeList = false
      context.table = ''
    }
    if (fenceLine) continue

    const inRouteList = updateCitationContext(context, line)
    // Match equal-length delimiters before classifying their contents as a path.
    for (const match of line.matchAll(/(?<![\\`])(`+)(?!`)(.*?)(?<!`)\1(?!`)/g)) {
      const before = line.slice(0, match.index)
      yield {
        citation: match[2].trim(),
        line: index + 1,
        before,
        after: line.slice(match.index + match[0].length),
        earlier: lines[index - 2] ?? '',
        previous: lines[index - 1] ?? '',
        next: lines[index + 1] ?? '',
        following: lines[index + 2] ?? '',
        heading: context.heading,
        table: /^\s*\|\s*$/.test(before) ? context.table : '',
        inRouteList,
      }
    }
  }
}

function namesFile({ before }) {
  return (
    /\b(?:files?|directories?|folders?|artifacts?|paths?|source)\s*(?:[:=]\s*)?$/i.test(before) ||
    /\bgit\s+(?:checkout|restore)\b[^`]*--\s*$/i.test(before)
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
  if (!slashSeparatedNames.test(citation)) return false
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

function documentsRoute({ citation, before, after, heading, table, inRouteList }) {
  if (!routePath.test(citation) || repositoryDirectories.has(citation.split('/')[1])) return false
  return (
    table === 'route' ||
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

function isModuleSpecifier({ citation, before, after, previous }) {
  if (citation === './' || citation === '../') return true
  if (!/^(?:\.\.?\/)*[\w-]+(?:\/[\w-]+)*$/.test(citation)) return false
  // Relative and short-form imports describe module specifiers, sometimes from another file.
  const prose = `${previous} ${before} ${after}`
  return (
    /\bimports?(?:\s+from)?\s*$/i.test(before) ||
    /\bimports?\s+(?:[\w\s]+\s+from\b|[^.;]*`[,\s]|`)/i.test(prose) ||
    /:\d+`\s*→\s*$/.test(before)
  )
}

function isHostPath({ citation, before, after, previous }) {
  if (!/^(?:[a-z]:[\\/]|\/tmp\/)/i.test(citation)) return false
  const prose = `${previous} ${before} ${after}`
  return (
    /\.log$/i.test(citation) ||
    /\b(?:host|local|worktree|checkout|evidence|scratch|installed|screenshots|starter|retained)\b/i.test(
      prose
    )
  )
}

function isOutputPath({ citation, before, after }) {
  const prose = `${before} ${after}`
  if (repositoryDirectories.has(citation.split('/')[0])) return false
  // Build and browser-run products are workspace outputs, identified by their standard roots.
  return (
    /^(?:\.tmp|dist|test-results|playwright-report)\//.test(citation) ||
    /^(?:\s+artifact)?\s*\(session-local capture\b/i.test(after) ||
    (citation.endsWith('/') &&
      /\b(?:build output|screenshots and traces|outcome JSON|generated browser outputs)\b/i.test(
        prose
      ))
  )
}

function isOtherNonFileReference(span) {
  const { citation, table, before, after, earlier, previous, next, following } = span
  const prose = `${before} ${after}`
  const nearby = `${previous} ${prose} ${next}`
  return (
    /^@[\w.-]+\/[\w-]+(?:@\d[\w.+-]*)?$/.test(citation) ||
    /^\d*\/\d+$/.test(citation) ||
    /^(?:Ctrl|Cmd|Shift|Alt|Option|Meta)(?:\/(?:Ctrl|Cmd|Shift|Alt|Option|Meta))+$/.test(
      citation
    ) ||
    (/^owner\/(?:name|repo)$/.test(citation) &&
      /\b(?:GitHub|repository|fullName)\b/i.test(prose)) ||
    (slashSeparatedNames.test(citation) &&
      !repositoryDirectories.has(citation.split('/')[0]) &&
      (table === 'fixture' || /\b(?:official|upstream)\b.*\brepositor(?:y|ies)\b/i.test(nearby))) ||
    (/^\/[a-z][a-z-]*$/.test(citation) && /\b(?:skill|load|MCP|slash command)\b/i.test(prose)) ||
    (/^\/(?:[\w-]+\/)+$/.test(citation) &&
      /\b(?:group rule captures|matched by the rule)\b/i.test(nearby)) ||
    (/\bupstream sources\b[^.]*:\s*$/i.test(earlier) && /\b[0-9]+(?:-[0-9]+)?`/.test(previous)) ||
    (/^[\w-]+\/(?:lib|src)\//.test(citation) &&
      !repositoryDirectories.has(citation.split('/')[0]) &&
      /\binstalled-package line anchors\b/i.test(`${next} ${following}`)) ||
    (/\bagainst\s*$/i.test(before) &&
      /\bpartial matching\b/i.test(after) &&
      before.includes('*')) ||
    isModuleSpecifier(span) ||
    isOutputPath(span)
  )
}

function isNonFileReference(root, span, documentedRoutes, fileContext) {
  if (isHostPath(span)) return true
  if (fileContext) return false
  const { citation } = span
  return (
    isGitRef(span) ||
    documentedRoutes.has(citation) ||
    (span.inRouteList && documentedRoutes.has(`/${citation}`)) ||
    isBrowserFixture(root, span) ||
    isOtherNonFileReference(span)
  )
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
  if (normalized.includes('#') || /:\d+(?:-\d+)?$/.test(normalized)) return null
  if (!/^(?:[a-z]:)?[/\p{L}\p{N}_.@+~-]+$/iu.test(normalized)) return null
  if (normalized.includes('/')) return 'fullPaths'
  if (/^\.[\w-]|\.[a-z][\w-]*$|^(?:README|LICENSE|NOTICE|Dockerfile|Makefile)$/i.test(normalized)) {
    return 'basenames'
  }
  return null
}

function isRootRelative(relative) {
  return relative !== '.' && relative !== '..' && !relative.startsWith('../')
}

function isRelativeSpelling(citation) {
  return !citation.startsWith('/') && !/^[a-z]:/i.test(citation)
}

function matchesTarget(root, candidate, spelling) {
  const target = localPath(root, candidate)
  if (!target) return false
  const metadata = statSync(target)
  if (spelling.endsWith('/')) return metadata.isDirectory()
  return metadata.isFile() || (!path.posix.extname(spelling) && metadata.isDirectory())
}

function resolves(root, citation) {
  const spelling = citation.replaceAll('\\', '/')
  if (!isRelativeSpelling(spelling)) return false
  const relative = path.posix.normalize(spelling)
  if (!isRootRelative(relative)) return false
  return roots.some((prefix) => matchesTarget(root, path.posix.join(prefix, relative), spelling))
}

function resolvesFromDocument(root, citation, file) {
  const spelling = citation.replaceAll('\\', '/')
  if (!isRelativeSpelling(spelling)) return false
  const candidate = path.posix.join(path.posix.dirname(file), spelling)
  if (!isRootRelative(candidate)) return false
  return matchesTarget(root, candidate, spelling)
}

function scanCitations(root) {
  const scanned = []
  const documentedRoutes = new Set()
  const documents = corpus.flatMap((directory) => [...markdownFiles(root, directory)])
  for (const file of documents) {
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
  return { scanned, documentedRoutes }
}

function tallyCitations(root, exemptions, resolvesOnce, { scanned, documentedRoutes }) {
  const counts = { patterns: 0, basenames: 0, fullPaths: 0, exempt: 0, unresolved: 0 }
  const resolvedExemptions = new Set()
  for (const { span, kind, file, fileContext } of scanned) {
    if (kind !== 'fullPaths') {
      counts[kind]++
      continue
    }
    const { citation, line } = span
    const exempt = exemptions.has(citation)
    if (!exempt && isNonFileReference(root, span, documentedRoutes, fileContext)) continue

    counts.fullPaths++
    if (resolvesOnce(citation) || resolvesFromDocument(root, citation, file)) {
      if (exempt) resolvedExemptions.add(citation)
      continue
    }
    if (exempt) {
      counts.exempt++
      continue
    }
    counts.unresolved++
    console.error(`${file}:${line} → ${citation}`)
  }
  return { counts, resolvedExemptions }
}

function checkCitations(root, exemptions) {
  const resolution = new Map()
  const resolvesOnce = (citation) => {
    if (!resolution.has(citation)) resolution.set(citation, resolves(root, citation))
    return resolution.get(citation)
  }
  const { counts, resolvedExemptions } = tallyCitations(
    root,
    exemptions,
    resolvesOnce,
    scanCitations(root)
  )

  for (const citation of [...exemptions].sort((a, b) => (a < b ? -1 : Number(a > b)))) {
    if (
      resolvedExemptions.has(citation) ||
      (classify(citation) === 'fullPaths' && resolvesOnce(citation))
    ) {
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
