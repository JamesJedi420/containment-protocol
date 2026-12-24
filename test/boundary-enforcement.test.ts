import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  approvedProjectionHelpers,
  collectRelativeImports,
  classifyImports,
  inventoryImportBoundaries,
  inventoryImportBoundaryViolations,
  rules,
  type Finding,
} from './importBoundaryClassifier.ts'
import { fixtures, virtualFiles } from './importBoundaryFixtures.ts'

// Directions with no recorded baseline rows. Add a rule only once its baseline is reconciled.
const enforcedRules: readonly Finding['ruleId'][] = [
  'domain-feature-import',
  'store-feature-import',
  'shared-feature-back-import',
]

function describeEnforcedViolations(findings: readonly Finding[]) {
  return findings
    .filter((f) => enforcedRules.includes(f.ruleId))
    .map((f) => `${f.file}:${f.line} imports '${f.specifier}' (${f.ruleId})`)
}

describe('Dependency boundary enforcement', () => {
  for (const [index, fixture] of fixtures.entries()) {
    it(`classifies fixture ${index + 1} from ${fixture.file}`, () => {
      const findings = classifyImports(fixture.file, fixture.source, (path) =>
        virtualFiles.has(path)
      )
      expect(
        findings.map((f) => [f.line, f.specifier, f.ruleId, f.mode, f.resolvedTarget])
      ).toEqual(fixture.expected)
    })
  }

  it('uses the real resolved WidgetView target for the sibling UI exception', () => {
    const base = 'src/features/b/WidgetView'
    for (const [specifier, target, allowed] of [
      ['../b/WidgetView', base + '.ts', true],
      ['../b/WidgetView', base + '.tsx', false],
      ['../b/WidgetView', base + '/index.ts', false],
      ['../b/WidgetView', null, false],
      ['../b/WidgetView.ts', base + '.ts', true],
      ['../b/WidgetView.tsx', base + '.tsx', false],
      ['../b/WidgetView/index', base + '/index.ts', false],
    ] as const) {
      const [finding] = classifyImports(
        'src/features/a/A.tsx',
        `import '${specifier}'`,
        (candidate) => candidate === target
      )
      expect(finding).toMatchObject({
        line: 1,
        specifier,
        resolvedTarget: target,
        ruleId: allowed ? 'stable-interface-allowed' : 'sibling-feature-deep-import',
        mode: allowed ? 'allow' : 'block',
      })
    }
  })

  it('collects only relative syntax in source order', () => {
    expect(
      collectRelativeImports(
        "import 'z'; const s = 'from \"../inert\"';\nexport * from '../a'; void import(`./b`)"
      )
    ).toEqual([
      { line: 2, specifier: '../a' },
      { line: 2, specifier: './b' },
    ])
  })

  it.each([
    ['src/domain/a.ts', '../features/b/WidgetView', 'domain-feature-import'],
    ['src/domain/a.ts', '../components/Widget', 'domain-feature-import'],
    ['src/app/store/a.ts', '../../features/b/WidgetView', 'store-feature-import'],
    ['src/features/shared/a.ts', '../b/WidgetView', 'shared-feature-back-import'],
  ])('reports an enforced violation from %s to %s', (file, specifier, ruleId) => {
    const findings = classifyImports(file, `\nimport type { W } from '${specifier}'`, () => false)
    expect(describeEnforcedViolations(findings)).toEqual([
      `${file}:2 imports '${specifier}' (${ruleId})`,
    ])
  })

  it('does not enforce recorded baseline directions', () => {
    const findings = classifyImports(
      'src/features/a/aView.ts',
      "import '../b/WidgetView'",
      () => false
    )
    expect(findings).toMatchObject([{ ruleId: 'projection-sibling-import', mode: 'block' }])
    expect(describeEnforcedViolations(findings)).toEqual([])
  })

  it('lets a projection import only the named same-feature helpers', () => {
    const rulesFor = (file: string, specifier: string) =>
      classifyImports(
        file,
        `import '${specifier}'`,
        (candidate) => candidate.endsWith('.ts') && !candidate.endsWith('index.ts')
      ).map((f) => f.ruleId)

    for (const [helper, reason] of approvedProjectionHelpers) {
      expect(reason).not.toBe('')
      expect(existsSync(path.resolve(__dirname, '..', helper))).toBe(true)
      const specifier = `./${path.posix.basename(helper, '.ts')}`
      expect(rulesFor('src/features/operations/aView.ts', specifier)).toEqual([
        'same-feature-import',
      ])
      // The approval does not reach other features or let a helper import UI.
      expect(rulesFor('src/features/a/aView.ts', `../operations/${specifier.slice(2)}`)).toEqual([
        'projection-sibling-import',
      ])
      expect(rulesFor('src/features/a/A.tsx', `../operations/${specifier.slice(2)}`)).toEqual([
        'sibling-feature-deep-import',
      ])
      expect(rulesFor(helper, './Panel')).toEqual(['projection-ui-import'])
    }
    expect(rulesFor('src/features/operations/aView.ts', './otherAdapter')).toEqual([
      'projection-ui-import',
    ])
  })

  it('has no production import from domain, store or shared code into feature or UI code', () => {
    const findings = inventoryImportBoundaries(path.resolve(__dirname, '..'))
    expect(findings.length).toBeGreaterThan(0)
    expect(describeEnforcedViolations(findings)).toEqual([])
  }, 120_000)

  it('inventories every finding deterministically and retains every blocking finding', () => {
    const root = path.resolve(__dirname, '..')
    const first = inventoryImportBoundaries(root)
    expect(first.length).toBeGreaterThan(0)
    expect(inventoryImportBoundaries(root)).toEqual(first)
    const blocking = first.filter((f) => f.mode === 'block')
    expect(inventoryImportBoundaryViolations(root)).toEqual(blocking)
    const byRule: Partial<Record<keyof typeof rules, number>> = {}
    for (const finding of first) {
      if (!Object.hasOwn(rules, finding.ruleId))
        throw new Error(`Unknown rule in ${finding.file}:${finding.line}`)
      byRule[finding.ruleId] = (byRule[finding.ruleId] ?? 0) + 1
    }
    console.info('Import boundary inventory', {
      blocking: blocking.length,
      diagnostic: first.filter((f) => f.mode === 'diagnostic').length,
      testImports: first.filter((f) => f.mode === 'excluded').length,
      unresolved: first.filter(
        (f) =>
          f.ruleId === 'dynamic-import-unresolved' ||
          (f.resolvedTarget === null &&
            /^\.{1,2}\//.test(f.specifier) &&
            f.mode !== 'excluded' &&
            f.mode !== 'ignore')
      ).length,
      byRule,
    })
  }, 120_000)
})
