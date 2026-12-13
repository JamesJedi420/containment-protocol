import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  collectRelativeImports,
  classifyImports,
  inventoryImportBoundaries,
  inventoryImportBoundaryViolations,
  rules,
} from './importBoundaryClassifier.ts'
import { fixtures, virtualFiles } from './importBoundaryFixtures.ts'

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
