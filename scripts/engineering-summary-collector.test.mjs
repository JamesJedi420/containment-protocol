import assert from 'node:assert/strict'
import test from 'node:test'
import { collectGitHubSummary } from './engineering-summary-collector.mjs'

const sha = 'a'.repeat(40)
const repo = 'JamesJedi420/containment-protocol'
const time = '2026-11-15T01:00:00.000Z'
const config = () => ({
  headSha: sha,
  window: { start: '2026-11-14T00:00:00.000Z', end: '2026-11-15T00:00:00.000Z' },
  workstream: 'CP-core',
  maxAgeSeconds: 300,
  perPage: 2,
  maxPages: 2,
  maxRecords: 4,
  prLastSuccess: null,
  checkLastSuccess: null,
})
const pr = () => ({
  id: 123,
  number: 1,
  html_url: `https://github.com/${repo}/pull/1`,
  state: 'closed',
  merged_at: '2026-11-14T12:00:00Z',
  updated_at: '2026-11-14T12:01:00Z',
  base: { ref: 'main', repo: { id: 1200651972, full_name: repo } },
  title: 'private secret',
})
const check = () => ({
  id: 456,
  head_sha: sha,
  url: `https://api.github.com/repos/${repo}/check-runs/456`,
  status: 'completed',
  conclusion: 'failure',
  started_at: '2026-11-14T12:00:00Z',
  completed_at: '2026-11-14T12:01:00Z',
  app: null,
  check_suite: null,
  output: { text: 'private secret' },
})
const ok = (data, link = null) => ({ status: 200, link, data })
const capture = (transport, input = config()) => collectGitHubSummary(input, transport, () => time)
const transport = async (path) =>
  path.includes('/pulls?') ? ok([pr()]) : ok({ total_count: 1, check_runs: [check()] })

test('live-shaped responses pass both adapters and render separately with unknown mappings and partial coverage', async () => {
  const result = await capture(transport)
  for (const kind of ['pr', 'checks']) {
    assert.equal(result[kind].source.status, 'partial')
    assert.equal(result[kind].source.coverage.complete, false)
    assert.equal(result[kind].source.records[0].workstream, null)
    assert.match(result[kind].html, /Manual snapshot, not live monitoring/)
    assert.match(result[kind].html, /Qualified count<\/dt><dd>unknown/)
    assert.match(result[kind].markdown, /GitHub/i)
    assert.match(result[kind].markdown, /unknown/i)
  }
  assert.equal(result.pr.source.records[0].id, 'PR-1')
  assert.equal(result.checks.source.records[0].id, 'CHECK-456')
  assert.equal(JSON.stringify(result).includes('private secret'), false)
  assert.deepEqual(await capture(transport), result)
})

test('failure preserves real last success and never becomes zero', async () => {
  const value = config()
  value.prLastSuccess = {
    checkedAt: '2026-11-14T00:00:00Z',
    revision: sha,
    sourceRef: `https://github.com/${repo}/commit/${sha}`,
  }
  const result = await capture(
    async (path) => (path.includes('/pulls?') ? { error: 'http-403' } : { error: 'http-429' }),
    value
  )
  assert.equal(result.pr.source.status, 'unavailable')
  assert.equal(result.pr.source.records, null)
  assert.equal(result.pr.source.currentError.code, 'http-403')
  assert.equal(result.pr.source.lastSuccess.revision, sha)
  assert.equal(result.checks.source.currentError.code, 'http-429')
})

test('one unavailable GitHub capture leaves the other partial report intact', async (t) => {
  const baseline = await capture(transport)
  for (const [unavailable, available] of [
    ['pr', 'checks'],
    ['checks', 'pr'],
  ]) {
    await t.test(unavailable + ' unavailable', async () => {
      const result = await capture(async (path) => {
        const source = path.includes('/pulls?') ? 'pr' : 'checks'
        return source === unavailable ? { error: 'http-429' } : transport(path)
      })
      assert.equal(result[unavailable].source.status, 'unavailable')
      assert.equal(result[unavailable].source.records, null)
      assert.equal(result[unavailable].source.currentError.code, 'http-429')
      assert.deepEqual(result[available], baseline[available])
      assert.equal(result[available].source.status, 'partial')
    })
  }
})

test('a GitHub continuation timeout leaves earlier rows unavailable and preserves the other capture', async (t) => {
  const previousSuccess = (revision) => ({
    checkedAt: '2026-11-14T00:00:00.000Z',
    revision,
    sourceRef: `https://github.com/${repo}/commit/${revision}`,
  })
  const value = {
    ...config(),
    perPage: 1,
    prLastSuccess: previousSuccess('b'.repeat(40)),
    checkLastSuccess: previousSuccess('c'.repeat(40)),
  }
  const baseline = await capture(transport, value)
  for (const { unavailable, available, query, pageOne, lastSuccess } of [
    {
      unavailable: 'pr',
      available: 'checks',
      lastSuccess: value.prLastSuccess,
      query: 'pulls?state=closed&base=main&sort=updated&direction=desc&per_page=1',
      pageOne: [pr()],
    },
    {
      unavailable: 'checks',
      available: 'pr',
      lastSuccess: value.checkLastSuccess,
      query: `commits/${sha}/check-runs?filter=latest&per_page=1`,
      pageOne: { total_count: 2, check_runs: [check()] },
    },
  ]) {
    await t.test(unavailable + ' continuation', async () => {
      const prefix = `repos/${repo}/${query}&page=`
      const first = prefix + '1'
      const second = prefix + '2'
      const paths = []
      const result = await capture(async (path) => {
        if (!path.startsWith(prefix)) return transport(path)
        paths.push(path)
        if (path === first) return ok(pageOne, `<https://api.github.com/${second}>; rel="next"`)
        if (path === second) return { error: 'timeout' }
        assert.fail(`unexpected capture page: ${path}`)
      }, value)

      assert.deepEqual(paths, [first, second])
      assert.equal(result[unavailable].source.status, 'unavailable')
      assert.equal(result[unavailable].source.records, null)
      assert.equal(result[unavailable].source.revision, null)
      assert.deepEqual(result[unavailable].source.currentError, { code: 'timeout' })
      assert.deepEqual(result[unavailable].source.lastSuccess, lastSuccess)
      assert.match(result[unavailable].html, /Qualified count<\/dt><dd>unknown/)
      assert.deepEqual(result[available], baseline[available])
    })
  }
})

test('bounded pagination stops without claiming success', async () => {
  const value = config()
  value.maxPages = 1
  const next = `https://api.github.com/repos/${repo}/pulls?state=closed&base=main&sort=updated&direction=desc&per_page=2&page=2`
  const result = await capture(
    async (path) =>
      path.includes('/pulls?')
        ? ok([pr()], `<${next}>; rel="next"`)
        : ok({ total_count: 0, check_runs: [] }),
    value
  )
  assert.equal(result.pr.source.status, 'partial')
  assert.equal(result.pr.source.currentError.code, 'incomplete-coverage')
  assert.equal(result.pr.source.records[0].id, 'PR-1')
  assert.equal(result.pr.provenance.mergedPrPaginationComplete, false)
  assert.equal(result.checks.source.status, 'partial')
})

test('an oversized provider page is unavailable rather than treated as a valid bounded capture', async () => {
  const value = config()
  value.maxRecords = 2
  const result = await capture(
    async (path) =>
      path.includes('/pulls?') ? ok([pr(), pr(), pr()]) : ok({ total_count: 0, check_runs: [] }),
    value
  )
  assert.equal(result.pr.source.status, 'unavailable')
  assert.equal(result.pr.source.currentError.code, 'partial-response')
  assert.equal(result.pr.source.records, null)
})

test('record budget stops before a further request and preserves the valid prior page', async () => {
  const value = config()
  value.maxRecords = 2
  const next = `https://api.github.com/repos/${repo}/pulls?state=closed&base=main&sort=updated&direction=desc&per_page=2&page=2`
  const paths = []
  const result = await capture(async (path) => {
    paths.push(path)
    return path.includes('/pulls?')
      ? ok([pr()], `<${next}>; rel="next"`)
      : ok({ total_count: 0, check_runs: [] })
  }, value)
  assert.equal(paths.length, 2)
  assert.equal(result.pr.source.status, 'partial')
  assert.equal(result.pr.source.records[0].id, 'PR-1')
  assert.equal(result.pr.provenance.mergedPrPaginationComplete, false)
})

test('sequential pages are checked and retained without mixing source revisions', async () => {
  const next = `https://api.github.com/repositories/1200651972/pulls?state=closed&base=main&sort=updated&direction=desc&per_page=2&page=2`
  const paths = []
  const result = await capture(async (path) => {
    paths.push(path)
    if (!path.includes('/pulls?')) return ok({ total_count: 0, check_runs: [] })
    return path.endsWith('page=1') ? ok([pr()], `<${next}>; rel="next"`) : ok([])
  })
  assert.equal(paths.length, 3)
  assert.equal(result.pr.provenance.mergedPrPaginationComplete, true)
  assert.equal(result.pr.source.status, 'partial')
  assert.notEqual(result.pr.source.revision, result.checks.source.revision)
})

test('check capture separates bounded pages, the complete provider subset, and full CI coverage', async () => {
  const first = `repos/${repo}/commits/${sha}/check-runs?filter=latest&per_page=1&page=1`
  const second = first.slice(0, -1) + '2'
  const earlierId = {
    ...check(),
    id: 455,
    url: `https://api.github.com/repos/${repo}/check-runs/455`,
  }
  async function collect(maxPages) {
    const paths = []
    const result = await capture(
      async (path) => {
        if (path.includes('/pulls?')) return transport(path)
        paths.push(path)
        if (path === first) {
          return ok(
            { total_count: 2, check_runs: [check()] },
            `<https://api.github.com/${second}>; rel="next"`
          )
        }
        if (path === second) return ok({ total_count: 2, check_runs: [earlierId] })
        assert.fail(`unexpected check capture page: ${path}`)
      },
      { ...config(), perPage: 1, maxPages }
    )
    const baseline = await capture(transport, { ...config(), perPage: 1, maxPages })
    assert.deepEqual(result.pr, baseline.pr)
    assert.equal(result.checks.source.status, 'partial')
    assert.equal(result.checks.source.currentError.code, 'incomplete-coverage')
    assert.equal(result.checks.source.coverage.complete, false)
    assert.equal(result.checks.provenance.allCiCoverage, false)
    return { ...result.checks, paths }
  }

  const bounded = await collect(1)
  assert.deepEqual(bounded.paths, [first])
  assert.equal(bounded.provenance.returnedSubsetPaginationComplete, false)
  assert.deepEqual(
    bounded.source.records.map(({ id }) => id),
    ['CHECK-456']
  )

  const returned = await collect(2)
  assert.deepEqual(returned.paths, [first, second])
  assert.equal(returned.provenance.returnedSubsetPaginationComplete, true)
  assert.deepEqual(
    returned.source.records.map(({ id }) => id),
    ['CHECK-455', 'CHECK-456']
  )
})

test('fresh wrappers do not refresh older observations', async () => {
  const value = config()
  value.maxAgeSeconds = 0
  let ticks = 0
  const result = await collectGitHubSummary(value, transport, () => {
    const result = new Date(Date.parse(time) + ticks * 1000).toISOString()
    ticks++
    return result
  })
  assert.match(result.pr.markdown, /stale/i)
  assert.match(result.checks.markdown, /stale/i)
})

test('foreign links are rejected before any second request and identity conflicts fail closed', async () => {
  let calls = 0
  await assert.rejects(
    capture(async () => {
      calls++
      return ok([pr()], '<https://evil.example/x?page=2>; rel="next"')
    }),
    /invalid/
  )
  assert.equal(calls, 1)
  await assert.rejects(
    capture(async (path) =>
      path.includes('/pulls?')
        ? ok([pr()])
        : ok({ total_count: 1, check_runs: [{ ...check(), head_sha: 'b'.repeat(40) }] })
    ),
    /invalid/
  )
})

test('bad metadata is rejected before transport and thrown transport details are suppressed', async () => {
  const value = config()
  value.headSha = 'main'
  let calls = 0
  await assert.rejects(
    capture(async () => {
      calls++
      throw Error('secret')
    }, value),
    /invalid/
  )
  assert.equal(calls, 0)
  const result = await capture(async () => {
    throw Error('secret')
  })
  assert.equal(result.pr.source.currentError.code, 'network')
  assert.equal(JSON.stringify(result).includes('secret'), false)
})
