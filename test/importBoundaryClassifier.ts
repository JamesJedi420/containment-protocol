import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const { dirname, basename, join } = path.posix
export const rules = {
  'domain-feature-import': 'block',
  'domain-store-import': 'diagnostic',
  'store-feature-import': 'block',
  'projection-sibling-import': 'block',
  'projection-ui-import': 'block',
  'sibling-feature-deep-import': 'block',
  'shared-feature-back-import': 'block',
  'stable-interface-allowed': 'allow',
  'same-feature-import': 'allow',
  'shared-target-allowed': 'allow',
  'dynamic-import-unresolved': 'diagnostic',
  'ui-domain-import': 'diagnostic',
  'layer-import-allowed': 'allow',
  'test-import': 'excluded',
  'out-of-scope': 'ignore',
} as const

/**
 * Decision D2 override list: same-feature `.ts` helpers that are not UI, despite having no
 * projection suffix. They are classified as projections, so they may not import UI either.
 * Add a file only by name and with a reason.
 */
export const approvedProjectionHelpers: ReadonlyMap<string, string> = new Map([
  [
    'src/features/operations/departmentWorkshopExplanationAdapter.ts',
    'Builds operational explanations from domain workshop state.',
  ],
  [
    'src/features/operations/historicalRouteReplayExplanationAdapter.ts',
    'Projects replay explanations from domain records behind the visibility gate.',
  ],
  [
    'src/features/operations/historicalRouteReplayMapChromeAdapter.ts',
    'Projects map anchors and edges from domain route data.',
  ],
  [
    'src/features/operations/historicalRouteReplayVisibilityFromKnowledge.ts',
    'Decides what replay detail the player may know; fails closed.',
  ],
  ['src/features/operations/mirrorFormatting.ts', 'Formats persisted enum tokens as labels.'],
])

function kind(file: string, role: 'source' | 'target' = 'source') {
  if (role === 'source' && (/\.test\.tsx?$/.test(file) || file.startsWith('src/test/')))
    return 'test'
  if (file.startsWith('src/domain/')) return 'domain'
  if (file.startsWith('src/app/store/')) return 'store'
  if (file.startsWith('src/features/shared/') || /^src\/features\/[^/]+\.ts$/.test(file))
    return 'shared'
  if (/^src\/features\/[^/]+\//.test(file)) {
    if (approvedProjectionHelpers.has(file)) return 'projection'
    return /(?:View|Selectors|Projection)\.ts$/.test(basename(file)) ? 'projection' : 'feature-ui'
  }
  if (/^src\/(?:components|styles)\//.test(file)) return 'ui'
  return 'other'
}
type Kind = ReturnType<typeof kind>
type Rule = keyof typeof rules
const feature = (file: string) => file.split('/')[2]
const isFeature = (k: Kind) => k === 'projection' || k === 'feature-ui'

function ruleFor(
  file: string,
  source: Kind,
  target: Kind,
  targetPath: string,
  resolved: string | null
): Rule {
  const surface = targetPath.startsWith('src/features/') || target === 'ui'
  if (source === 'domain' && surface) return 'domain-feature-import'
  if (source === 'domain' && target === 'store') return 'domain-store-import'
  if (source === 'store' && surface) return 'store-feature-import'
  if (source === 'shared' && isFeature(target)) return 'shared-feature-back-import'
  if (isFeature(source) && target === 'shared') return 'shared-target-allowed'
  if (isFeature(source) && isFeature(target)) {
    if (feature(file) !== feature(targetPath)) {
      if (source === 'projection') return 'projection-sibling-import'
      if (resolved && /(?:View|Projection)\.ts$/.test(basename(resolved)))
        return 'stable-interface-allowed'
      return 'sibling-feature-deep-import'
    }
    if (source === 'projection' && target === 'feature-ui') return 'projection-ui-import'
    return 'same-feature-import'
  }
  if (source === 'projection' && target === 'ui') return 'projection-ui-import'
  if (source === 'feature-ui' && target === 'domain') return 'ui-domain-import'
  return 'layer-import-allowed'
}

export interface Finding {
  file: string
  line: number
  specifier: string
  ruleId: Rule
  sourceKind: Kind
  targetKind: Kind
  resolvedTarget: string | null
  mode: (typeof rules)[Rule]
}

interface ImportSite {
  line: number
  specifier: string
  dynamic: boolean
}
function collectImportSites(source: string, file: string): ImportSite[] {
  const ast = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  )
  const sites: ImportSite[] = []
  function record(node: ts.Node, specifier: string, dynamic = false) {
    sites.push({
      line: ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1,
      specifier,
      dynamic,
    })
  }
  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier))
        record(node, node.moduleSpecifier.text)
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const arg = node.arguments[0]
      if (arg && ts.isStringLiteralLike(arg)) record(node, arg.text)
      else record(node, arg?.getText(ast) ?? '', true)
    } else if (ts.isImportTypeNode(node)) {
      const argument = node.argument
      if (ts.isLiteralTypeNode(argument) && ts.isStringLiteral(argument.literal))
        record(node, argument.literal.text)
      else record(node, argument.getText(ast), true)
    }
    ts.forEachChild(node, visit)
  }
  visit(ast)
  return sites
}

function relative(specifier: string) {
  return specifier.startsWith('./') || specifier.startsWith('../')
}

export function collectRelativeImports(source: string, fileName = 'source.tsx') {
  return collectImportSites(source, fileName)
    .filter((s) => !s.dynamic && relative(s.specifier))
    .map(({ line, specifier }) => ({ line, specifier }))
}

export interface ImportResolution {
  fileExists?: (target: string) => boolean
}

export function resolveModuleTarget(
  file: string,
  specifier: string,
  fileExists?: ImportResolution['fileExists']
) {
  const target = join(dirname(file), specifier)
  const candidates = [
    target,
    target + '.ts',
    target + '.tsx',
    join(target, 'index.ts'),
    join(target, 'index.tsx'),
  ]
  return { target, resolvedTarget: fileExists ? (candidates.find(fileExists) ?? null) : null }
}

export function classifyImport(
  file: string,
  specifier: string,
  resolution: ImportResolution = {},
  line = 1,
  dynamic = false
): Finding {
  const sourceKind = kind(file)
  let ruleId: Rule = 'out-of-scope'
  let resolvedTarget: string | null = null
  let targetKind: Kind = 'other'
  if (sourceKind === 'test') ruleId = 'test-import'
  else if (sourceKind !== 'other' && sourceKind !== 'ui') {
    if (dynamic) ruleId = 'dynamic-import-unresolved'
    else if (relative(specifier)) {
      const result = resolveModuleTarget(file, specifier, resolution.fileExists)
      resolvedTarget = result.resolvedTarget
      const target = resolvedTarget ?? result.target
      targetKind =
        !resolvedTarget && /^src\/features\/[^/]+$/.test(target)
          ? 'feature-ui'
          : kind(target, 'target')
      ruleId = ruleFor(file, sourceKind, targetKind, target, resolvedTarget)
    }
  }
  return {
    file,
    line,
    specifier,
    ruleId,
    sourceKind,
    targetKind,
    resolvedTarget,
    mode: rules[ruleId],
  }
}

export function classifyImports(
  file: string,
  source: string,
  fileExists: (candidate: string) => boolean
) {
  return collectImportSites(source, file).map((s) =>
    classifyImport(file, s.specifier, { fileExists }, s.line, s.dynamic)
  )
}

export function inventoryImportBoundaries(root: string) {
  const findings: Finding[] = []
  const existsCache = new Map<string, boolean>()
  function exists(file: string) {
    if (!existsCache.has(file))
      existsCache.set(
        file,
        statSync(path.join(root, file), { throwIfNoEntry: false })?.isFile() === true
      )
    return existsCache.get(file) === true
  }
  function walk(dir: string) {
    for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const file = join(dir, entry.name)
      if (entry.isDirectory()) walk(file)
      else if (entry.isFile() && /\.tsx?$/.test(file))
        findings.push(...classifyImports(file, readFileSync(path.join(root, file), 'utf8'), exists))
    }
  }
  walk('src')
  const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
  findings.sort(
    (a, b) => compare(a.file, b.file) || a.line - b.line || compare(a.specifier, b.specifier)
  )
  return findings
}

export function inventoryImportBoundaryViolations(root: string) {
  return inventoryImportBoundaries(root).filter((f) => f.mode === 'block')
}
