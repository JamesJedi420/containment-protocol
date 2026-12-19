import type { Finding } from './importBoundaryClassifier.ts'

type Expected = [
  line: number,
  specifier: string,
  rule: Finding['ruleId'],
  mode: Finding['mode'],
  resolved: string | null,
]
interface Fixture {
  file: string
  source: string
  expected: Expected[]
}

const ui = 'src/features/a/Panel.tsx'
const projection = 'src/features/a/listSelectors.ts'
const view = 'src/features/b/cardsView.ts'
const component = 'src/features/b/Row.tsx'
const local = 'src/features/a/Local.tsx'
const shared = 'src/features/shared/operationsRouteDrillDown.ts'
const rootModule = 'src/features/base.ts'
const domain = 'src/domain/state.ts'
const store = 'src/app/store/model.ts'
const selectors = 'src/features/b/readSelectors.ts'
const nested = 'src/features/b/folder/index.ts'
const siblingIndex = 'src/features/b/index.ts'
const declaration = 'src/features/b/shapesView.d.ts'
const siblingTest = 'src/features/b/Row.test.ts'
const localTest = 'src/features/a/Panel.test.ts'
export const virtualFiles = new Set([
  ui,
  projection,
  view,
  component,
  local,
  shared,
  rootModule,
  domain,
  store,
  selectors,
  nested,
  siblingIndex,
  declaration,
  siblingTest,
  localTest,
])

export const fixtures: Fixture[] = [
  {
    file: ui,
    source: [
      "import type { Value } from '../b/Row'",
      "export { row } from '../b/cardsView'",
      'void import(`../b/folder`)',
      "import '../missing'",
      "import '../base'",
      "import '../b'",
      "import '../shared/operationsRouteDrillDown'",
      "import './Local'",
      "import '../b/readSelectors'",
      "import '../../domain/state'",
      "import 'react'",
      'void import(name)',
      "void import('../b/Row.tsx')",
      "import '../b/shapesView.d.ts'",
    ].join('\n'),
    expected: [
      [1, '../b/Row', 'sibling-feature-deep-import', 'block', component],
      [2, '../b/cardsView', 'stable-interface-allowed', 'allow', view],
      [3, '../b/folder', 'sibling-feature-deep-import', 'block', nested],
      [4, '../missing', 'sibling-feature-deep-import', 'block', null],
      [5, '../base', 'shared-target-allowed', 'allow', rootModule],
      [6, '../b', 'sibling-feature-deep-import', 'block', siblingIndex],
      [7, '../shared/operationsRouteDrillDown', 'shared-target-allowed', 'allow', shared],
      [8, './Local', 'same-feature-import', 'allow', local],
      [9, '../b/readSelectors', 'sibling-feature-deep-import', 'block', selectors],
      [10, '../../domain/state', 'ui-domain-import', 'diagnostic', domain],
      [11, 'react', 'out-of-scope', 'ignore', null],
      [12, 'name', 'dynamic-import-unresolved', 'diagnostic', null],
      [13, '../b/Row.tsx', 'sibling-feature-deep-import', 'block', component],
      [14, '../b/shapesView.d.ts', 'sibling-feature-deep-import', 'block', declaration],
    ],
  },
  {
    file: projection,
    source:
      "import '../b/cardsView'\nimport './Local'\nimport '../shared/operationsRouteDrillDown'",
    expected: [
      [1, '../b/cardsView', 'projection-sibling-import', 'block', view],
      [2, './Local', 'projection-ui-import', 'block', local],
      [3, '../shared/operationsRouteDrillDown', 'shared-target-allowed', 'allow', shared],
    ],
  },
  {
    file: domain,
    source: "import '../features/b/Row'\nimport '../app/store/model'\nimport './state'",
    expected: [
      [1, '../features/b/Row', 'domain-feature-import', 'block', component],
      [2, '../app/store/model', 'domain-store-import', 'diagnostic', store],
      [3, './state', 'layer-import-allowed', 'allow', domain],
    ],
  },
  {
    file: store,
    source: "import '../../features/b/Row'\nimport '../../domain/state'",
    expected: [
      [1, '../../features/b/Row', 'store-feature-import', 'block', component],
      [2, '../../domain/state', 'layer-import-allowed', 'allow', domain],
    ],
  },
  {
    file: shared,
    source: "import '../a/Panel'\nimport '../base'",
    expected: [
      [1, '../a/Panel', 'shared-feature-back-import', 'block', ui],
      [2, '../base', 'layer-import-allowed', 'allow', rootModule],
    ],
  },
  {
    file: 'src/test/example.ts',
    source: "import '../features/b/Row'",
    expected: [[1, '../features/b/Row', 'test-import', 'excluded', null]],
  },
  {
    file: ui,
    source: [
      "// import '../b/Row'",
      'const str = "import(\'../b/Row\')"',
      "const jsx = <span>import('../b/Row')</span>",
      'const regex = /import[(]example[)]/',
      "const template = `import('../b/Row') ${`import('../b/Row')`}`",
      "const active = `inside ${import('../b/Row')}`; void import('../b/Row')",
    ].join('\n'),
    expected: [
      [6, '../b/Row', 'sibling-feature-deep-import', 'block', component],
      [6, '../b/Row', 'sibling-feature-deep-import', 'block', component],
    ],
  },
  {
    file: ui,
    source: [
      "import '../b/Row.test'",
      "type RowValue = import('../b/Row').Value",
      "type CardsModule = typeof import('../b/cardsView')",
      'type DynamicModule = import(mod)',
    ].join('\n'),
    expected: [
      [1, '../b/Row.test', 'sibling-feature-deep-import', 'block', siblingTest],
      [2, '../b/Row', 'sibling-feature-deep-import', 'block', component],
      [3, '../b/cardsView', 'stable-interface-allowed', 'allow', view],
      [4, 'mod', 'dynamic-import-unresolved', 'diagnostic', null],
    ],
  },
  {
    file: 'src/features/a/Panel.test.tsx',
    source: "import '../b/Row.test'",
    expected: [[1, '../b/Row.test', 'test-import', 'excluded', null]],
  },
  {
    file: shared,
    source: "import '../b/Row.test'",
    expected: [[1, '../b/Row.test', 'shared-feature-back-import', 'block', siblingTest]],
  },
  {
    file: projection,
    source: "import './Panel.test'",
    expected: [[1, './Panel.test', 'projection-ui-import', 'block', localTest]],
  },
]
