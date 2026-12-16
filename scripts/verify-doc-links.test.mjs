import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { spawnSafe } from './validation/spawn-safe.mjs'

const script = fileURLToPath(new URL('./verify-doc-links.mjs', import.meta.url))

function fixture(t, files) {
  const cwd = fs.mkdtempSync(path.join(tmpdir(), 'doc-links-'))
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }))
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(cwd, name)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, content)
  }
  return cwd
}

function run(cwd, ...args) {
  return runNode(cwd, [script, ...args])
}

function runNode(cwd, args) {
  const result = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' })
  assert.ifError(result.error)
  assert.equal(result.signal, null)
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}

test('named symbols report exact stale local citations and ignore unmarked prose', (t) => {
  const cwd = fixture(t, {
    'README.md': [
      '`src/calendar.ts:3` <!-- doc-symbol: weekStart -->',
      '`src/calendar.ts:1` <!-- doc-symbol: weekStart -->',
      '`src/calendar.ts:2-4` <!-- doc-symbol: weekStart -->',
      'The weekStart symbol is at `src/calendar.ts:1`.',
    ].join('\n'),
    'src/calendar.ts': '// Calendar helpers\n\nexport function weekStart() {}\n// End\n',
  })
  const expected = {
    status: 0,
    stdout: [
      'WARNING: README.md:2: symbol weekStart: stale citation src/calendar.ts:1; declaration at src/calendar.ts:3',
      'Named symbol references: 1 warning(s)',
      '',
    ].join('\n'),
    stderr: '',
  }
  assert.deepEqual(run(cwd, '--named-symbols'), expected)
  assert.deepEqual(run(cwd, '--named-symbols'), expected)
  assert.deepEqual(run(cwd), { status: 0, stdout: 'OK 1 files scanned\n', stderr: '' })
})

test('named symbols never suggest a location for missing, ambiguous, or unsupported declarations', (t) => {
  const cwd = fixture(t, {
    'README.md': [
      '`src/calendar.ts:1` <!-- doc-symbol: WeekStart -->',
      '`src/calendar.ts:1` <!-- doc-symbol: label -->',
      '`src/calendar.ts:1` <!-- doc-symbol: internal -->',
      '`src/config.json:1` <!-- doc-symbol: label -->',
      '`src/absent.ts:1` <!-- doc-symbol: label -->',
      '`src/incomplete.ts:1` <!-- doc-symbol: label -->',
      '`example.ts:1` <!-- doc-symbol: label -->',
      '`src/calendar.ts:1` <!-- doc-symbol: offset -->',
    ].join('\n'),
    'src/calendar.ts': [
      'export const weekStart = 0',
      'export function label(value: number): string',
      'export function label(value: number) { return String(value) }',
      'export function wrapper() { const internal = 1; return internal }',
      'var { offset } = { offset: 2 }',
      'var offset = 0',
    ].join('\n'),
    'src/config.json': '{"label":"calendar"}',
    'src/incomplete.ts': 'export function label(',
    'example.ts': '\nconst label = "root"\n',
    'src/example.ts': '\nconst label = "source"\n',
  })
  assert.deepEqual(run(cwd, '--named-symbols'), {
    status: 0,
    stdout: [
      'WARNING: README.md:1: symbol WeekStart: no supported top-level declaration in src/calendar.ts',
      'WARNING: README.md:2: symbol label: ambiguous declaration in src/calendar.ts',
      'WARNING: README.md:3: symbol internal: no supported top-level declaration in src/calendar.ts',
      'WARNING: README.md:4: symbol label: unsupported citation target src/config.json',
      'WARNING: README.md:5: symbol label: citation target src/absent.ts is missing',
      'WARNING: README.md:6: symbol label: cannot resolve declarations in src/incomplete.ts',
      'WARNING: README.md:7: symbol label: citation target example.ts is ambiguous',
      'WARNING: README.md:8: symbol offset: ambiguous declaration in src/calendar.ts',
      'Named symbol references: 8 warning(s)',
      '',
    ].join('\n'),
    stderr: '',
  })
})

test('named symbols distinguish incomplete reads from advisory findings', (t) => {
  const cwd = fixture(t, {
    'README.md': [
      '`src/folder.ts:1` <!-- doc-symbol: label -->',
      '`src/absent.ts:1` <!-- doc-symbol: label -->',
    ].join('\n'),
    'src/folder.ts/entry.ts': 'const label = "calendar"\n',
  })
  const result = run(cwd, '--named-symbols')
  assert.equal(result.status, 1)
  assert.equal(
    result.stdout,
    'WARNING: README.md:2: symbol label: citation target src/absent.ts is missing\nNamed symbol references: 1 warning(s)\n'
  )
  assert.match(result.stderr, /^ERROR: README\.md:1: src\/folder\.ts unreadable \([A-Z]+\)\n$/)
})

test('named symbols withhold advice when a candidate lookup is indeterminate', (t) => {
  const cwd = fixture(t, {
    'README.md': [
      '`locked.ts:1` <!-- doc-symbol: label -->',
      '`example.ts:1` <!-- doc-symbol: label -->',
      '`absent.ts:1` <!-- doc-symbol: label -->',
    ].join('\n'),
    'example.ts': '// Example\nexport const label = "calendar"\n',
    'inject-fs.mjs': [
      "import fs from 'node:fs'",
      "import path from 'node:path'",
      'const root = fs.realpathSync.native(process.cwd())',
      "const failures = new Map([[path.join(root, 'locked.ts'), 'EACCES'], [path.join(root, 'src/example.ts'), 'EIO']])",
      'const existsSync = fs.existsSync',
      'const statSync = fs.statSync',
      'fs.existsSync = (file) => !failures.has(file) && existsSync(file)',
      'fs.statSync = (file, ...args) => {',
      '  const code = failures.get(file)',
      "  if (code) throw Object.assign(new Error('Fixture lookup failure'), { code })",
      '  return statSync(file, ...args)',
      '}',
    ].join('\n'),
  })
  const preload = pathToFileURL(path.join(cwd, 'inject-fs.mjs')).href
  assert.deepEqual(runNode(cwd, ['--import', preload, script, '--named-symbols']), {
    status: 1,
    stdout:
      'WARNING: README.md:3: symbol label: citation target absent.ts is missing\nNamed symbol references: 1 warning(s)\n',
    stderr: [
      'ERROR: README.md:1: locked.ts lookup failed (EACCES)',
      'ERROR: README.md:2: src/example.ts lookup failed (EIO)',
      '',
    ].join('\n'),
  })
})

function gitFixture(cwd, ...args) {
  const result = spawnSafe(
    'git',
    [
      '-c',
      'core.autocrlf=false',
      '-c',
      'commit.gpgsign=false',
      '-c',
      'user.name=Fixture',
      '-c',
      'user.email=fixture@example.invalid',
      ...args,
    ],
    { cwd, encoding: 'utf8' }
  )
  assert.ifError(result.error)
  assert.equal(result.status, 0, result.stderr)
  return result.stdout.trim()
}

function snapshotFixture(cwd, label) {
  gitFixture(cwd, 'add', '--all')
  gitFixture(cwd, 'commit', '-m', label)
  return gitFixture(cwd, 'rev-parse', 'HEAD')
}

test('reports unchanged incoming references to a uniquely moved file and removed headings', (t) => {
  const cwd = fixture(t, {
    'docs/nested/refs.md': [
      '[moved](../old.md#details)',
      '[renamed heading](../guide.md#old-heading)',
      '[existing broken link](../never-existed.md)',
      '`docs/old.md:1`',
      '[ambiguous heading](../guide.md#obsolete)',
    ].join('\n'),
    'docs/old.md': '# Details\n',
    'docs/guide.md': [
      '# Old heading',
      '',
      '[see here](#old-heading)',
      '[explicit same-file link](./guide.md#old-heading)',
      '[wrapper](../README.md',
      '  "[title text](#old-heading)")',
      '',
      '## Obsolete',
    ].join('\n'),
  })
  gitFixture(cwd, 'init', '-q')
  const base = snapshotFixture(cwd, 'before')
  fs.renameSync(path.join(cwd, 'docs/old.md'), path.join(cwd, 'docs/moved.md'))
  fs.writeFileSync(
    path.join(cwd, 'docs/guide.md'),
    [
      '# New heading',
      '',
      '[see here](#old-heading)',
      '[explicit same-file link](./guide.md#old-heading)',
      'Ordinary text',
      '  "[title text](#old-heading)")',
      '',
      '## Similar',
      '',
      '## Similar',
    ].join('\n')
  )
  snapshotFixture(cwd, 'after')
  const expected = {
    status: 0,
    stdout: [
      'WARNING: docs/guide.md:3: previous target docs/guide.md#old-heading heading removed',
      'WARNING: docs/guide.md:4: previous target docs/guide.md#old-heading heading removed',
      'WARNING: docs/nested/refs.md:1: previous target docs/old.md#details file removed; exact replacement docs/moved.md#details',
      'WARNING: docs/nested/refs.md:2: previous target docs/guide.md#old-heading heading removed',
      'WARNING: docs/nested/refs.md:4: previous citation docs/old.md:1 file removed; exact replacement docs/moved.md:1',
      'WARNING: docs/nested/refs.md:5: previous target docs/guide.md#obsolete heading removed',
      'Incoming references: 6 warning(s)',
      '',
    ].join('\n'),
    stderr: '',
  }
  assert.deepEqual(run(cwd, '--incoming-from', base), expected)
  fs.writeFileSync(path.join(cwd, 'docs/nested/refs.md'), 'Uncommitted notes.\n')
  assert.deepEqual(run(cwd, '--incoming-from', base), expected)
})

test('warns without suggesting an ambiguous move and is quiet when commits match', (t) => {
  const cwd = fixture(t, {
    'README.md': '[old](docs/old.md)\n',
    'docs/old.md': '# Same contents\n',
    'docs/guide.md': '[old](old.md)\n',
  })
  gitFixture(cwd, 'init', '-q')
  const base = snapshotFixture(cwd, 'before')
  fs.renameSync(path.join(cwd, 'docs/old.md'), path.join(cwd, 'docs/first.md'))
  fs.copyFileSync(path.join(cwd, 'docs/first.md'), path.join(cwd, 'docs/second.md'))
  fs.writeFileSync(path.join(cwd, 'docs/guide.md'), '[fixed](first.md)\n')
  snapshotFixture(cwd, 'after')
  assert.deepEqual(run(cwd, '--incoming-from', base), {
    status: 0,
    stdout:
      'WARNING: README.md:1: previous target docs/old.md file removed\nIncoming references: 1 warning(s)\n',
    stderr: '',
  })
  assert.deepEqual(run(cwd, '--incoming-from', 'HEAD'), {
    status: 0,
    stdout: 'Incoming references: 0 warning(s)\n',
    stderr: '',
  })
})

test('does not report a tracked alias as a removed file', (t) => {
  const cwd = fixture(t, {
    'README.md': [
      '[guide](docs/guide.md#details)',
      '`docs/guide.md:1`',
      '[retired](docs/retired.md)',
    ].join('\n'),
    'docs/guide.md': '# Details\n',
    'docs/retired.md': '# Retired\n',
  })
  gitFixture(cwd, 'init', '-q')
  const base = snapshotFixture(cwd, 'before')
  fs.renameSync(path.join(cwd, 'docs/guide.md'), path.join(cwd, 'docs/reference.md'))
  fs.unlinkSync(path.join(cwd, 'docs/retired.md'))
  gitFixture(cwd, 'add', '--all')
  // Use an ordinary in-tree symlink entry in Git. Creating filesystem symlinks
  // can require privileges on Windows, and the report reads committed trees.
  fs.writeFileSync(path.join(cwd, '.git/fixture-link'), 'reference.md')
  const target = gitFixture(cwd, 'hash-object', '-w', '.git/fixture-link')
  gitFixture(cwd, 'update-index', '--add', '--cacheinfo', '120000', target, 'docs/guide.md')
  gitFixture(cwd, 'commit', '-m', 'Keep the guide path as an alias')
  assert.deepEqual(run(cwd, '--incoming-from', base), {
    status: 0,
    stdout:
      'WARNING: README.md:3: previous target docs/retired.md file removed\nIncoming references: 1 warning(s)\n',
    stderr: '',
  })
})

test('fails citation bounds, inverted ranges and missing paths at their source lines', (t) => {
  const cwd = fixture(t, {
    'docs/source.md': [
      '`docs/x.md:40` and `docs/x.md:1-40`',
      '`docs/x.md:9999`',
      '`docs/x.md:41`',
      '`docs/x.md:8-6`',
      '`docs/x.md:0`',
      '`docs/missing.ts:1`',
    ].join('\n'),
    'docs/x.md': 'text\r\n'.repeat(40),
  })
  const result = run(cwd)
  assert.equal(result.status, 1)
  assert.equal(
    result.stderr.trimEnd(),
    [
      'ERRORS:',
      '  docs/source.md:2 -> `docs/x.md:9999` out of range (file has 40 lines)',
      '  docs/source.md:3 -> `docs/x.md:41` out of range (file has 40 lines)',
      '  docs/source.md:4 -> `docs/x.md:8-6` out of range (file has 40 lines)',
      '  docs/source.md:5 -> `docs/x.md:0` out of range (file has 40 lines)',
      '  docs/source.md:6 -> `docs/missing.ts:1` unresolved',
    ].join('\n')
  )
  assert.deepEqual(run(cwd), result)
})

test('resolves links from each source directory and reports both paths for a root-style link', (t) => {
  const cwd = fixture(t, {
    'planning/nested/slice.md': '[good](../target.md)\n[bad](planning/target.md)\n',
    'planning/target.md': '# Target\n',
  })
  const result = run(cwd)
  assert.equal(result.status, 1)
  assert.equal(
    result.stderr.trimEnd(),
    'ERRORS:\n  planning/nested/slice.md:2: link (planning/target.md) resolved to planning/nested/planning/target.md (intended planning/target.md) missing'
  )
})

const inlineLinkCases = [
  {
    name: 'resolves relative destinations with balanced brackets in link labels',
    source: [
      '[Owner [more [details]]](./target.md#notes)',
      '[Owner [details]](./missing.md)',
      '\\[escaped label](./ignored.md)',
    ].join('\n'),
    errors: [
      '  docs/source.md:2: link (./missing.md) resolved to docs/missing.md (intended ./missing.md) missing',
    ],
  },
  {
    name: 'resolves wrapped inline destinations and reports the opening line',
    source: [
      '[existing](',
      '  ./target.md#notes',
      '  "with a title")',
      '[stale heading](',
      '  ./target.md#old-heading',
      '  "with a title")',
      '[broken](',
      '  <./missing file.md>)',
      '[not a link](',
      '',
      '  ./ignored.md)',
    ].join('\r\n'),
    stdout: 'WARNINGS:\n  docs/source.md:4: anchor #old-heading in docs/target.md not found\n',
    errors: [
      '  docs/source.md:7: link (./missing file.md) resolved to docs/missing file.md (intended ./missing file.md) missing',
    ],
  },
  {
    name: 'checks balanced nested parentheses and escaped parentheses in destinations',
    source: [
      '[existing](./guide(v2(draft)).md#notes "with a title")',
      '[broken](./guide(v3(draft)).md)',
      '[escaped](./guide\\(v2\\(draft\\)\\).md#notes)',
    ].join('\n'),
    extraFiles: { 'docs/guide(v2(draft)).md': '# Notes\n' },
    errors: [
      '  docs/source.md:2: link (./guide(v3(draft)).md) resolved to docs/guide(v3(draft)).md (intended ./guide(v3(draft)).md) missing',
    ],
  },
  {
    name: 'checks wrapped link labels without crossing a paragraph boundary',
    source: [
      '[existing',
      'heading](./target.md#notes)',
      '[stale',
      'heading](./target.md#old-heading)',
      '[broken',
      'guide](./missing.md)',
      '[not a link',
      '  ',
      'across paragraphs](./ignored.md)',
      '[not a heading link',
      '## New heading](./ignored.md)',
      '[broken',
      '`inline code`',
      'guide](./missing-code.md)',
      '## [not a body link',
      'New paragraph](./ignored.md)',
    ].join('\n'),
    stdout: 'WARNINGS:\n  docs/source.md:3: anchor #old-heading in docs/target.md not found\n',
    errors: [
      '  docs/source.md:12: link (./missing-code.md) resolved to docs/missing-code.md (intended ./missing-code.md) missing',
      '  docs/source.md:5: link (./missing.md) resolved to docs/missing.md (intended ./missing.md) missing',
    ],
  },
  {
    name: 'checks both destinations when an image is used as the link label',
    source: [
      '[![badge](./badge.svg)](./target.md#notes)',
      '[![badge](',
      '  ./badge.svg)](./missing.md)',
      '[![missing badge](./missing.svg)](./target.md#notes)',
      '[outer \\![inner](./target.md)](./ignored.md)',
    ].join('\n'),
    extraFiles: { 'docs/badge.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>\n' },
    errors: [
      '  docs/source.md:2: link (./missing.md) resolved to docs/missing.md (intended ./missing.md) missing',
      '  docs/source.md:4: link (./missing.svg) resolved to docs/missing.svg (intended ./missing.svg) missing',
    ],
  },
]

for (const { name, source, extraFiles, stdout = '', errors } of inlineLinkCases) {
  test(name, (t) => {
    const cwd = fixture(t, {
      'docs/source.md': source,
      'docs/target.md': '# Notes\n',
      ...extraFiles,
    })
    assert.deepEqual(run(cwd), {
      status: 1,
      stdout,
      stderr: ['ERRORS:', ...errors, ''].join('\n'),
    })
  })
}

test('uses heading slugs and keeps missing cross-file fragments warning-only', (t) => {
  const cwd = fixture(t, {
    'AGENTS.md': [
      '[repeat](<docs/target file.md#notes-1> "with a title")',
      '[collision](docs/target%20file.md#notes-2)',
      '[unicode](docs/target%20file.md#caf%C3%A9--notes)',
      '[setext](docs/target%20file.md#overview)',
      '[renamed](docs/target%20file.md#old-heading)',
    ].join('\n'),
    'docs/target file.md': [
      '## Notes-1',
      '## Notes',
      '## Notes',
      '## Café & Notes ###',
      '',
      'Overview',
      '========',
      '',
      '```md',
      '## Old Heading',
      '```',
    ].join('\n'),
  })
  assert.deepEqual(run(cwd), {
    status: 0,
    stdout:
      'WARNINGS:\n  AGENTS.md:5: anchor #old-heading in docs/target file.md not found\nOK 2 files scanned\n',
    stderr: '',
  })
})

test('inline formatting does not change the visible heading slug', (t) => {
  const cwd = fixture(t, {
    'README.md': [
      '[overview](./docs/target.md#overview)',
      '[quick start](./docs/target.md#quick-start-guide)',
      '[duplicate](./docs/target.md#overview-1)',
    ].join('\n'),
    'docs/target.md': [
      '# <em>Overview</em>',
      '## Quick <strong>Start</strong> Guide',
      '## Overview',
    ].join('\n'),
  })
  assert.deepEqual(run(cwd), { status: 0, stdout: 'OK 2 files scanned\n', stderr: '' })
})

test('reports only the explicit template exemption and skips glob, external and same-page targets', (t) => {
  const cwd = fixture(t, {
    '.cursor/rules/example.mdc': [
      '`src/**/*.ts:9999` and `**/*.mdc`',
      '[glob](src/**/*.ts) and [rules](**/*.mdc)',
      '[web](https://example.com/nope) and [mail](mailto:nobody@example.com)',
      '[protocol](ftp://example.com/file) and [network](//example.com/file)',
      '[same page](#nonexistent)',
    ].join('\n'),
    'docs/harvest-fold-in-linear-comments.md': '```md\n[SPE-####](url)\n```\n',
  })
  assert.deepEqual(run(cwd), {
    status: 0,
    stdout:
      'docs/harvest-fold-in-linear-comments.md:2: link (url) exempt template placeholder\nOK 2 files scanned\n',
    stderr: '',
  })
})

test('scans both required root documents and architecture', (t) => {
  const cwd = fixture(t, {
    'AGENTS.md': '[missing](url)\n',
    'README.md': '[missing](docs/missing.md)\n',
    'architecture/decision.md': '[missing](../docs/missing.md)\n',
  })
  const result = run(cwd)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /AGENTS\.md:1:.*\(intended url\) missing/)
  assert.match(result.stderr, /README\.md:1:.*\(intended docs\/missing\.md\) missing/)
  assert.match(
    result.stderr,
    /architecture\/decision\.md:1:.*\(intended \.\.\/docs\/missing\.md\) missing/
  )
})

test('scans rule files and ignores directories with a .mdc suffix', (t) => {
  const cwd = fixture(t, {
    '.cursor/rules/actual.mdc': '[broken](./missing.md)\n',
    '.cursor/rules/directory.mdc/nested.mdc': '[out of scope](./not-scanned.md)\n',
  })
  assert.deepEqual(run(cwd), {
    status: 1,
    stdout: '',
    stderr:
      'ERRORS:\n  .cursor/rules/actual.mdc:1: link (./missing.md) resolved to .cursor/rules/missing.md (intended ./missing.md) missing\n',
  })
})

test('reports unreadable citation and anchor targets', (t) => {
  const cwd = fixture(t, {
    'README.md': '`docs/directory.md:1`\n[heading](docs/directory.md#heading)\n',
    'docs/directory.md/child.md': '# Child\n',
  })
  const result = run(cwd)
  assert.equal(result.status, 1)
  assert.match(result.stderr, /README\.md:1: docs\/directory\.md unreadable/)
  assert.match(result.stderr, /README\.md:2: docs\/directory\.md unreadable/)
})

test('keeps ordinary nested citation and URL-encoded anchor targets readable', (t) => {
  const cwd = fixture(t, {
    'README.md': [
      '`docs/reference/guide.md:1`',
      '[guide](docs/reference/guide.md#quick-start)',
      '[quick notes](docs/reference/quick%20notes.md#contents)',
    ].join('\n'),
    'docs/reference/guide.md': '# Quick start\n',
    'docs/reference/quick notes.md': '# Contents\n',
  })
  assert.deepEqual(run(cwd), { status: 0, stdout: 'OK 3 files scanned\n', stderr: '' })
})
