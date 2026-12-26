import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const checker = fileURLToPath(new URL('./verify-external-theme-contracts.mjs', import.meta.url))

function runFixture(t, coverageRows) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'external-theme-contracts-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))

  mkdirSync(path.join(cwd, 'docs'))
  writeFileSync(
    path.join(cwd, 'docs/linear-external-documentation-follow-ups.md'),
    '## Follow-up prompts\n\n* **SPE-186**\n* **SPE-187**\n* **SPE-188**\n* **SPE-190**\n'
  )
  mkdirSync(path.join(cwd, 'architecture'))
  writeFileSync(
    path.join(cwd, 'architecture/external-design-theme-contracts.md'),
    coverageRows.map((row) => '**SPE coverage:** ' + row).join('\n')
  )

  const result = spawnSync(process.execPath, [checker], { cwd, encoding: 'utf8' })
  assert.ifError(result.error)
  assert.equal(result.signal, null)
  return result
}

test('accepts disjoint coverage with individual IDs and supported range forms', (t) => {
  for (const range of ['186-188', '186–188', '188−186']) {
    const { status, stdout, stderr } = runFixture(t, [range, '190'])
    assert.equal(status, 0, stderr)
    assert.match(stdout, /OK 4 SPE ids mirrored/)
  }
})

for (const [name, rows, diagnostic] of [
  [
    'same-row repetition',
    ['186, 186, 187, 188, 190'],
    /SPE-186 appears 2 times: id 186 in theme 1; id 186 in theme 1/,
  ],
  [
    'overlapping ranges',
    ['186–187, 187–188, 190'],
    /SPE-187 appears 2 times: range 186-187 in theme 1; range 187-188 in theme 1/,
  ],
  [
    'cross-theme repetition',
    ['186–188', '188, 190'],
    /SPE-188 appears 2 times: range 186-188 in theme 1; id 188 in theme 2/,
  ],
  ['a missing ID', ['186–188'], /in mirror but not in any .*: 190/],
  ['an extra ID', ['186–190'], /but not in mirror follow-ups: 189/],
]) {
  test('rejects ' + name, (t) => {
    const { status, stderr } = runFixture(t, rows)
    assert.equal(status, 1)
    assert.match(stderr, diagnostic)
  })
}
