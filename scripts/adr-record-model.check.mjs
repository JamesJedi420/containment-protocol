import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { parseAdrRecord } from './adr-record-model.mjs'

const cli = fileURLToPath(new URL('./verify-adr-records.mjs', import.meta.url))
const filename = '0001-example-decision.md'
const source = [
  '# ADR 0001: Example decision',
  '',
  '- **Status:** Accepted',
  '- **Date:** 2024-02-29',
  '- **Decision:** Use one shared record.',
  '- **Context:** The previous layout was hard to review.',
  '  This paragraph continues the context.',
  '- **Rationale:** A shared format makes changes easier to trace.',
  '- **Rejected alternatives:**',
  '  - Keep separate formats.',
  '- **Affected systems:** Contributor tooling.',
  '- **Linear owner:** SPE-2914.',
  '- **Implementation evidence:** none verified at the current revision',
  '- **Supersedes:** none',
  '- **Superseded by:** none',
  '',
  '## Notes',
  '- **Status:** This belongs to the notes.',
].join('\n')

function fixture(t, files) {
  const root = mkdtempSync(path.join(tmpdir(), 'adr-records-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(root, 'docs', 'adr', name)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, content)
  }
  return root
}

function run(cwd) {
  const { status, stdout, stderr, error, signal } = spawnSync(process.execPath, [cli], {
    cwd,
    encoding: 'utf8',
  })
  assert.ifError(error)
  assert.equal(signal, null)
  return { status, stdout, stderr }
}

test('parses a valid record with multiline fields and CRLF', () => {
  const record = parseAdrRecord(filename, source.replaceAll('\n', '\r\n'))
  assert.deepEqual(record.diagnostics, [])
  assert.equal(record.number, 1)
  assert.equal(record.slug, 'example-decision')
  assert.equal(record.title, 'ADR 0001: Example decision')
  assert.equal(record.fields.Status, 'Accepted')
  assert.match(record.fields.Context, /\nThis paragraph continues/)
  assert.equal(record.fields['Rejected alternatives'], '- Keep separate formats.')
})

test('reports blank and absent fields without borrowing fields from later sections', () => {
  const malformed = source
    .replace('- **Status:** Accepted\n', '')
    .replace('- **Decision:** Use one shared record.', '- **Decision:** ')
  assert.deepEqual(parseAdrRecord(filename, malformed).diagnostics, [
    { code: 'missing-field', message: 'Missing required field: Status' },
    { code: 'missing-field', message: 'Missing required field: Decision' },
  ])
})

test('reports inline and indented comment-only required fields as missing via the CLI', (t) => {
  const root = fixture(t, {
    '0001-inline.md': source.replace(
      '- **Decision:** Use one shared record.',
      '- **Decision:** <!-- Fill in the decision. -->'
    ),
    '0002-indented.md': source.replace(
      '- **Decision:** Use one shared record.',
      '- **Decision:**\n  <!-- Fill in\n  the decision. -->'
    ),
  })
  assert.deepEqual(run(root), {
    status: 1,
    stdout: '',
    stderr: [
      'docs/adr/0001-inline.md: [missing-field] Missing required field: Decision',
      'docs/adr/0002-indented.md: [missing-field] Missing required field: Decision',
      '',
    ].join('\n'),
  })
})

test('accepts required field text alongside inline and indented comments', () => {
  const value = 'Use one shared record. <!-- Internal note. -->'
  const annotated = source.replace(
    '- **Decision:** Use one shared record.',
    `- **Decision:** ${value}\n  <!-- Another note. -->`
  )
  const record = parseAdrRecord(filename, annotated)
  assert.deepEqual(record.diagnostics, [])
  assert.equal(record.fields.Decision, `${value}\n<!-- Another note. -->`)
})

test('ignores complete field comments while preserving literal field text and token boundaries', () => {
  const supersedes = '<!-- Review note. -->0002<!-- Follow-up. -->0003'
  const evidence = 'Status<!-- Review note. -->pending<!-- Owner note. -->'
  const annotated = source
    .replace('Supersedes:** none', 'Supersedes:** ' + supersedes)
    .replace('none verified at the current revision', evidence)
  const record = parseAdrRecord(filename, annotated)
  assert.deepEqual(record.diagnostics, [])
  assert.equal(record.fields.Supersedes, supersedes)
  assert.equal(record.fields['Implementation evidence'], evidence)
  assert.equal(record.implementationEvidence, 'Status pending')
  assert.deepEqual(record.supersessionTargets, [
    { field: 'Supersedes', id: '0002' },
    { field: 'Supersedes', id: '0003' },
  ])
})

test('continues reading fields after standalone comments without reading commented fields', () => {
  const annotated = source.replace(
    '- **Date:** 2024-02-29',
    [
      '- **Date:** 2024-02-29',
      '<!-- Reviewer note. -->',
      '<!--',
      '- **Status:** Proposed',
      '-->',
    ].join('\n')
  )
  assert.deepEqual(parseAdrRecord(filename, annotated).diagnostics, [])
  const withoutDecision = annotated.replace('- **Decision:** Use one shared record.\n', '')
  assert.deepEqual(parseAdrRecord(filename, withoutDecision).diagnostics, [
    { code: 'missing-field', message: 'Missing required field: Decision' },
  ])
})

test('continues reading fields after two standalone comments on one line', () => {
  const annotated = source.replace(
    '- **Date:** 2024-02-29',
    '- **Date:** 2024-02-29\n<!-- Reviewer note. --><!-- A second note. -->'
  )
  const record = parseAdrRecord(filename, annotated)
  assert.deepEqual(record.diagnostics, [])
  assert.equal(record.fields.Decision, 'Use one shared record.')
})

test('accepts Linear issue IDs in prose and rejects malformed owners', () => {
  const owner = (value) =>
    source.replace('- **Linear owner:** SPE-2914.', `- **Linear owner:** ${value}`)
  assert.deepEqual(
    parseAdrRecord(filename, owner('SPE-2914 owns ADRs, with SPE-46.')).diagnostics,
    []
  )
  for (const value of ['ADR team', 'SPE-abc', 'SPE-2914, SPE-1a']) {
    assert.deepEqual(parseAdrRecord(filename, owner(value)).diagnostics, [
      { code: 'invalid-linear-owner', message: 'Expected Linear issue IDs in SPE-<number> format' },
    ])
  }
})

test('rejects duplicate fields and invalid statuses', () => {
  const malformed = source.replace(
    '- **Status:** Accepted',
    '- **Status:** Accepted\n- **Status:** Proposed'
  )
  assert.deepEqual(
    parseAdrRecord(filename, malformed).diagnostics.map(({ code }) => code),
    ['duplicate-field', 'invalid-status']
  )
  for (const status of ['Superseded', 'Deprecated']) {
    assert.deepEqual(parseAdrRecord(filename, source.replace('Accepted', status)).diagnostics, [])
  }
})

test('rejects noncanonical and impossible dates without consulting the current date', () => {
  for (const date of ['2025-02-29', '2024-04-31', '2024-2-29', '2024-13-01']) {
    assert.deepEqual(
      parseAdrRecord(filename, source.replace('2024-02-29', date)).diagnostics.map(
        ({ code }) => code
      ),
      ['invalid-date'],
      date
    )
  }
  assert.deepEqual(
    parseAdrRecord(filename, source.replace('2024-02-29', '2996-02-29')).diagnostics,
    []
  )
})

test('checks records via the CLI while leaving the guide and non-Markdown files outside the corpus', (t) => {
  const root = fixture(t, {
    'README.md': '# ADR conventions',
    'notes.txt': 'Supporting notes',
    [filename]: source,
    '0003-other.md': source,
  })
  assert.deepEqual(run(root), { status: 0, stdout: 'adr-records: OK 2 records\n', stderr: '' })
})

test('reports invalid records and reused numbers in stable filename order', (t) => {
  const root = fixture(t, {
    'bad-name.md': source,
    '0001-z-copy.md': source,
    [filename]: source,
    '0002-proposed.md': source.replace('Accepted', 'Proposed').replace('2024-02-29', '2025-02-29'),
  })
  const result = run(root)
  assert.deepEqual(result, {
    status: 1,
    stdout: '',
    stderr: [
      'docs/adr/0001-z-copy.md: [duplicate-number] Record number already used by docs/adr/0001-example-decision.md',
      'docs/adr/0002-proposed.md: [invalid-status] Expected Accepted, Superseded, or Deprecated',
      'docs/adr/0002-proposed.md: [invalid-date] Expected a real calendar date in YYYY-MM-DD',
      'docs/adr/bad-name.md: [invalid-filename] Expected NNNN-kebab-case-title.md',
      '',
    ].join('\n'),
  })
  assert.deepEqual(run(root), result)
})

test('accepts existing supersession targets and repository evidence via the CLI', (t) => {
  const root = fixture(t, {
    [filename]: source
      .replace('Accepted', 'Superseded')
      .replace('Superseded by:** none', 'Superseded by:** 0002'),
    '0002-replacement.md': source
      .replace('Supersedes:** none', 'Supersedes:** `0001`')
      .replace(
        'none verified at the current revision',
        "See `docs/adr/README.md` and `https://example.test/pull/1` for `CI`. The sample import is `from '../feature'`."
      ),
    'README.md': '# ADR conventions',
  })
  assert.deepEqual(run(root), { status: 0, stdout: 'adr-records: OK 2 records\n', stderr: '' })
})

test('reports dangling supersession targets and missing repository evidence via the CLI', (t) => {
  const root = fixture(t, {
    [filename]: source
      .replace('Accepted', 'Superseded')
      .replace('Superseded by:** none', 'Superseded by:** 0002')
      .replace('none verified at the current revision', 'See `src/missing.test.ts`.'),
    '0003-dangling.md': source.replace('Supersedes:** none', 'Supersedes:** 0001, 0004'),
  })
  const result = run(root)
  assert.deepEqual(result, {
    status: 1,
    stdout: '',
    stderr: [
      'docs/adr/0001-example-decision.md: [missing-supersession-target] Superseded by references missing ADR 0002',
      'docs/adr/0001-example-decision.md: [missing-evidence-path] Repository evidence path does not exist: src/missing.test.ts',
      'docs/adr/0003-dangling.md: [missing-reciprocal-supersession] Supersedes references docs/adr/0001-example-decision.md, which does not link back in Superseded by',
      'docs/adr/0003-dangling.md: [missing-supersession-target] Supersedes references missing ADR 0004',
      '',
    ].join('\n'),
  })
  assert.deepEqual(run(root), result)
})

test('accepts Markdown links between existing ADRs via the CLI', (t) => {
  const replacement = '0002-replacement.md'
  const olderRecord = source
    .replace('Accepted', 'Superseded')
    .replace('Superseded by:** none', `Superseded by:** [Replacement](${replacement})`)
  const newerRecord = source.replace(
    'Supersedes:** none',
    `Supersedes:** [Previous decision](./${filename}), [Repository path](docs/adr/0003-other.md)`
  )
  const root = fixture(t, {
    [filename]: olderRecord,
    [replacement]: newerRecord,
    '0003-other.md': source
      .replace('Accepted', 'Superseded')
      .replace('Superseded by:** none', 'Superseded by:** 0002'),
  })
  assert.deepEqual(parseAdrRecord(filename, olderRecord).supersessionTargets, [
    { field: 'Superseded by', destination: replacement },
  ])
  assert.deepEqual(parseAdrRecord(replacement, newerRecord).supersessionTargets, [
    { field: 'Supersedes', destination: `./${filename}` },
    { field: 'Supersedes', destination: 'docs/adr/0003-other.md' },
  ])
  assert.deepEqual(run(root), { status: 0, stdout: 'adr-records: OK 3 records\n', stderr: '' })
})

test('reports missing linked ADR destinations via the CLI', (t) => {
  const root = fixture(t, {
    [filename]: source
      .replace('Accepted', 'Superseded')
      .replace('Superseded by:** none', 'Superseded by:** [0001](0002-missing.md)'),
    '0003-replacement.md': source.replace(
      'Supersedes:** none',
      'Supersedes:** `0001`, [Earlier decision](docs/adr/0004-missing.md)'
    ),
  })
  assert.deepEqual(run(root), {
    status: 1,
    stdout: '',
    stderr: [
      'docs/adr/0001-example-decision.md: [missing-supersession-target] Superseded by references missing ADR 0002-missing.md',
      'docs/adr/0003-replacement.md: [missing-reciprocal-supersession] Supersedes references docs/adr/0001-example-decision.md, which does not link back in Superseded by',
      'docs/adr/0003-replacement.md: [missing-supersession-target] Supersedes references missing ADR docs/adr/0004-missing.md',
      '',
    ].join('\n'),
  })
})

test('rejects stale link filenames even when their ADR numbers exist', (t) => {
  const replacement = '0002-replacement.md'
  const root = fixture(t, {
    [filename]: source
      .replace('Accepted', 'Superseded')
      .replace('Superseded by:** none', 'Superseded by:** [Replacement](0002-stale.md)'),
    [replacement]: source.replace(
      'Supersedes:** none',
      'Supersedes:** `0001`, [Previous decision](docs/adr/0001-stale.md)'
    ),
  })
  assert.deepEqual(run(root), {
    status: 1,
    stdout: '',
    stderr: [
      'docs/adr/0001-example-decision.md: [missing-supersession-target] Superseded by references missing ADR 0002-stale.md',
      'docs/adr/0002-replacement.md: [missing-reciprocal-supersession] Supersedes references docs/adr/0001-example-decision.md, which does not link back in Superseded by',
      'docs/adr/0002-replacement.md: [missing-supersession-target] Supersedes references missing ADR docs/adr/0001-stale.md',
      '',
    ].join('\n'),
  })
})

test('accepts exact supersession link filenames before sentence-ending periods', (t) => {
  const replacement = '0002-replacement.md'
  const olderRecord = source
    .replace('Accepted', 'Superseded')
    .replace('Superseded by:** none', `Superseded by:** See [Replacement](${replacement}).`)
  const newerRecord = source.replace(
    'Supersedes:** none',
    `Supersedes:** See [Previous decision](./${filename}). See the rationale above.`
  )
  const root = fixture(t, { [filename]: olderRecord, [replacement]: newerRecord })
  assert.deepEqual(parseAdrRecord(filename, olderRecord).supersessionTargets, [
    { field: 'Superseded by', destination: replacement },
  ])
  assert.deepEqual(parseAdrRecord(replacement, newerRecord).supersessionTargets, [
    { field: 'Supersedes', destination: `./${filename}` },
  ])
  assert.deepEqual(run(root), { status: 0, stdout: 'adr-records: OK 2 records\n', stderr: '' })
})

test('rejects missing supersession link filenames before sentence-ending periods', (t) => {
  const replacement = '0002-replacement.md'
  const root = fixture(t, {
    [filename]: source
      .replace('Accepted', 'Superseded')
      .replace('Superseded by:** none', 'Superseded by:** See [Replacement](0002-stale.md).'),
    [replacement]: source.replace(
      'Supersedes:** none',
      'Supersedes:** 0001, [Previous decision](docs/adr/0001-stale.md). See the rationale above.'
    ),
  })
  assert.deepEqual(run(root), {
    status: 1,
    stdout: '',
    stderr: [
      'docs/adr/0001-example-decision.md: [missing-supersession-target] Superseded by references missing ADR 0002-stale.md',
      'docs/adr/0002-replacement.md: [missing-reciprocal-supersession] Supersedes references docs/adr/0001-example-decision.md, which does not link back in Superseded by',
      'docs/adr/0002-replacement.md: [missing-supersession-target] Supersedes references missing ADR docs/adr/0001-stale.md',
      '',
    ].join('\n'),
  })
})

const replacement = '0002-replacement.md'
const replaced = source
  .replace('Accepted', 'Superseded')
  .replace('Superseded by:** none', 'Superseded by:** 0002')
const replaces = source.replace('Supersedes:** none', `Supersedes:** [Original](./${filename})`)

test('accepts a reciprocal pair with a numeric reference and a Markdown link', (t) => {
  const root = fixture(t, { [filename]: replaced, [replacement]: replaces })
  assert.deepEqual(run(root), { status: 0, stdout: 'adr-records: OK 2 records\n', stderr: '' })
})

test('accepts a reciprocal replacement chain independent of ADR numbering', (t) => {
  const root = fixture(t, {
    '0003-earliest.md': source
      .replace('Status:** Accepted', 'Status:** Superseded')
      .replace('Superseded by:** none', 'Superseded by:** 0001'),
    [filename]: replaced.replace('Supersedes:** none', 'Supersedes:** 0003'),
    [replacement]: replaces,
  })
  assert.deepEqual(run(root), { status: 0, stdout: 'adr-records: OK 3 records\n', stderr: '' })
})

test('rejects two records that each replace the other through reciprocal links', (t) => {
  const root = fixture(t, {
    [filename]: replaced.replace('Supersedes:** none', 'Supersedes:** 0002'),
    [replacement]: replaces
      .replace('Status:** Accepted', 'Status:** Superseded')
      .replace('Superseded by:** none', 'Superseded by:** 0001'),
  })
  assert.deepEqual(run(root), {
    status: 1,
    stdout: '',
    stderr:
      'docs/adr/0002-replacement.md: [cyclic-supersession] Superseded by closes a replacement cycle through docs/adr/0001-example-decision.md\n',
  })
})

test('rejects self-supersession even when both links agree', (t) => {
  const root = fixture(t, {
    [filename]: source
      .replace('Status:** Accepted', 'Status:** Superseded')
      .replace('Supersedes:** none', 'Supersedes:** 0001')
      .replace('Superseded by:** none', `Superseded by:** [Same ADR](./${filename})`),
  })
  assert.deepEqual(run(root), {
    status: 1,
    stdout: '',
    stderr: [
      `docs/adr/${filename}: [self-supersession] Supersedes references the same ADR`,
      `docs/adr/${filename}: [self-supersession] Superseded by references the same ADR`,
      '',
    ].join('\n'),
  })
})

test('accepts numbered prose around exact ADR references', () => {
  const value =
    'After 2 reviews on 2024-05-12, see [Earlier decision](0002-earlier.md). Then see 0003, 3.5 weeks later. It was adopted in 2024.'
  const record = parseAdrRecord(
    filename,
    source.replace('Supersedes:** none', 'Supersedes:** ' + value)
  )
  assert.deepEqual(record.diagnostics, [])
  assert.deepEqual(record.supersessionTargets, [
    { field: 'Supersedes', destination: '0002-earlier.md' },
    { field: 'Supersedes', id: '0003' },
  ])
})

test('reads every bare ID in a supersession list with terminal punctuation', () => {
  for (const [value, ids] of [
    ['0002, 0003', ['0002', '0003']],
    ['0002, 0003.', ['0002', '0003']],
    ['0002,0003;', ['0002', '0003']],
    ['0002, <!-- Earlier review. -->0003! <!-- Done. -->', ['0002', '0003']],
    ['0002<!-- Earlier review. -->0003', ['0002', '0003']],
    ['0002, 0003:', ['0002', '0003']],
    ['0002?', ['0002']],
  ]) {
    const record = parseAdrRecord(
      filename,
      source.replace('Supersedes:** none', 'Supersedes:** ' + value)
    )
    assert.deepEqual(record.diagnostics, [], value)
    assert.deepEqual(
      record.supersessionTargets,
      ids.map((id) => ({ field: 'Supersedes', id })),
      value
    )
  }
})

test('rejects malformed bare ID lengths with or without terminal punctuation', () => {
  for (const value of ['0002, 003', '0002, 003.', '0002,00003', '0002,00003;', '003?']) {
    const record = parseAdrRecord(
      filename,
      source.replace('Supersedes:** none', 'Supersedes:** ' + value)
    )
    assert.deepEqual(
      record.diagnostics.map(({ code }) => code),
      ['invalid-supersession-reference'],
      value
    )
    assert.deepEqual(record.supersessionTargets, [], value)
  }
})

test('preserves explicit none and empty supersession fields', () => {
  for (const [value, codes] of [
    ['none <!-- No previous record. -->', []],
    ['', ['missing-field']],
    ['<!-- No previous record. -->', ['missing-field']],
  ]) {
    const record = parseAdrRecord(
      filename,
      source.replace('Supersedes:** none', 'Supersedes:** ' + value)
    )
    assert.deepEqual(
      record.diagnostics.map(({ code }) => code),
      codes,
      value
    )
    assert.deepEqual(record.supersessionTargets, [], value)
  }
})

test('keeps explicit none and rejects malformed declared supersession references', (t) => {
  const none = source.replace(
    'Supersedes:** none',
    'Supersedes:** none <!-- intentionally empty -->'
  )
  assert.deepEqual(parseAdrRecord(filename, none).supersessionTargets, [])
  assert.deepEqual(parseAdrRecord(filename, none).diagnostics, [])

  for (const value of [
    'See the earlier decision.',
    '[Original](ordinary-note.md)',
    '[Original](../adr/0001-example-decision.md)',
    '[Original](0001-example-decision.md',
    '0001, [Original](ordinary-note.md)',
    '0001, 001',
    '001,0001',
    '0001, 00002',
    '0001, `001`',
    '0001, [Original](0002-Upper.md)',
    'None',
    'none, 0001',
  ]) {
    const malformed = source.replace('Supersedes:** none', 'Supersedes:** ' + value)
    const record = parseAdrRecord(filename, malformed)
    assert.deepEqual(record.supersessionTargets, [], value)
    assert.deepEqual(
      record.diagnostics.map(({ code }) => code),
      ['invalid-supersession-reference'],
      value
    )
  }

  const root = fixture(t, {
    [filename]: source.replace('Superseded by:** none', 'Superseded by:** [Replacement](notes.md)'),
  })
  assert.deepEqual(run(root), {
    status: 1,
    stdout: '',
    stderr:
      'docs/adr/0001-example-decision.md: [invalid-supersession-reference] Superseded by must contain valid ADR references or be none\n',
  })
})

test('rejects a missing reciprocal link in either direction', (t) => {
  const cases = [
    {
      files: { [filename]: replaced, [replacement]: source },
      diagnostics: [
        `docs/adr/${filename}: [missing-reciprocal-supersession] Superseded by references docs/adr/${replacement}, which does not link back in Supersedes`,
      ],
    },
    {
      files: { [filename]: source.replace('Accepted', 'Superseded'), [replacement]: replaces },
      diagnostics: [
        `docs/adr/${filename}: [missing-superseding-record] Superseded records must name a replacement in Superseded by`,
        `docs/adr/${replacement}: [missing-reciprocal-supersession] Supersedes references docs/adr/${filename}, which does not link back in Superseded by`,
      ],
    },
  ]
  for (const { files, diagnostics } of cases) {
    assert.deepEqual(run(fixture(t, files)), {
      status: 1,
      stdout: '',
      stderr: [...diagnostics, ''].join('\n'),
    })
  }
})

test('rejects a reciprocal replacement for an Accepted or Deprecated record', (t) => {
  for (const status of ['Accepted', 'Deprecated']) {
    const root = fixture(t, {
      [filename]: replaced.replace('Status:** Superseded', `Status:** ${status}`),
      [replacement]: replaces,
    })
    assert.deepEqual(run(root), {
      status: 1,
      stdout: '',
      stderr: `docs/adr/${filename}: [inconsistent-supersession-status] ${status} records cannot name a replacement in Superseded by\n`,
    })
  }
})

test('fails with a diagnostic when the ADR directory is absent', (t) => {
  assert.deepEqual(run(fixture(t, {})), {
    status: 1,
    stdout: '',
    stderr: 'docs/adr: [unreadable-directory] ENOENT\n',
  })
})
